package workforce

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/utility/ocr"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

type documentsService struct{}

func init() {
	service.RegisterDocuments(&documentsService{})
}

func (s *documentsService) List(ctx context.Context, req *v1.DocumentListReq) (*v1.DocumentListRes, error) {
	var items []v1.DocumentItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		rows, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "employee_documents"), "employee_id").
			Where("employee_id", req.ID).
			OrderDesc("uploaded_at").
			All()
		if err != nil {
			return fmt.Errorf("list documents: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.DocumentItem{
				ID:         row["id"].String(),
				DocType:    row["doc_type"].String(),
				DocLabel:   row["doc_label"].String(),
				DocNo:      row["doc_no"].String(),
				FileHash:   row["file_hash"].String(),
				MimeType:   row["mime_type"].String(),
				IssuedDate: row["issued_date"].String(),
				ExpiryDate: row["expiry_date"].String(),
				IsVerified: row["is_verified"].Bool(),
				VerifiedAt: row["verified_at"].String(),
				UploadedAt: row["uploaded_at"].String(),
				IsCurrent:  row["is_current"].Bool(),
			})
		}
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionDocumentAccess, "document list viewed")
	})
	if err != nil {
		return nil, err
	}
	return &v1.DocumentListRes{Data: items}, nil
}

func (s *documentsService) Upload(ctx context.Context, req *v1.DocumentUploadReq) (*v1.DocumentUploadRes, error) {
	// EnsureNotTerminated must run inside a tenant-scoped dbkit.Transaction, not before one: outside
	// a transaction, dbkit.Model's query never gets app.current_tenant set (only
	// dbkit.Transaction/TransactionAsRole issue that SET LOCAL), so RLS makes the employee row
	// invisible regardless of who's asking — the check would silently no-op instead of enforcing
	// anything. Deferred to just inside the transaction below rather than a separate one so the S3
	// upload above (which doesn't need this check) isn't blocked on it.
	//
	// Read the file into memory once so the same bytes feed both storage.Upload and (if ever needed
	// here) an OCR pass without re-opening/consuming the multipart part twice — a *ghttp.UploadFile
	// part can only be read once.
	file, err := req.File.Open()
	if err != nil {
		return nil, apierr.Validation("could not open uploaded file: " + err.Error())
	}
	content, err := io.ReadAll(file)
	file.Close()
	if err != nil {
		return nil, apierr.Internal("read uploaded file: " + err.Error())
	}

	objectKey := fmt.Sprintf("tenants/%s/employees/%s/documents/%s-%s",
		reqctx.TenantID(ctx), req.ID, uuid.NewString(), req.File.Filename)
	uploadResult, err := storage.Upload(ctx, objectKey, bytes.NewReader(content), int64(len(content)), req.File.Header.Get("Content-Type"))
	if err != nil {
		return nil, apierr.Internal("upload failed: " + err.Error())
	}

	var docID string
	err = dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}

		// A new upload of the same doc_type supersedes the previous current one, rather than the
		// two coexisting as both "current" — mirrors how tbl_employee_contract handles renewal.
		if _, err := dbkit.Model(ctx, "employee_documents").
			Where("employee_id", req.ID).
			Where("doc_type", req.DocType).
			Where("is_current", true).
			Data(g.Map{"is_current": false}).
			Update(); err != nil {
			return fmt.Errorf("supersede previous document: %w", err)
		}

		id := uuid.NewString()
		if _, err := dbkit.Model(ctx, "employee_documents").Data(g.Map{
			"id":          id,
			"employee_id": req.ID,
			"doc_type":    req.DocType,
			"doc_label":   req.DocLabel,
			"doc_no":      nullableString(req.DocNo),
			"file_url":    uploadResult.Key,
			"file_hash":   uploadResult.FileHash,
			"mime_type":   req.File.Header.Get("Content-Type"),
			"issued_date": nullableString(req.IssuedDate),
			"expiry_date": nullableString(req.ExpiryDate),
			"is_current":  true,
			"uploaded_by": reqctx.UserID(ctx),
			"tenant_id":   reqctx.TenantID(ctx),
		}).Insert(); err != nil {
			return fmt.Errorf("insert document: %w", err)
		}
		docID = id

		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionDocUpload, req.DocType+" uploaded")
	})
	if err != nil {
		return nil, err
	}

	return &v1.DocumentUploadRes{ID: docID, DocNo: req.DocNo, FileHash: uploadResult.FileHash}, nil
}

// Detect runs OCR field detection on an uploaded file without storing it — the frontend calls this
// to prefill doc_no/issued_date/expiry_date as editable suggestions, then the uploader confirms via
// Upload. Detection is best-effort and never authoritative (see ocr package doc).
func (s *documentsService) Detect(ctx context.Context, req *v1.DocumentDetectReq) (*v1.DocumentDetectRes, error) {
	file, err := req.File.Open()
	if err != nil {
		return nil, apierr.Validation("could not open uploaded file: " + err.Error())
	}
	content, err := io.ReadAll(file)
	file.Close()
	if err != nil {
		return nil, apierr.Internal("read uploaded file: " + err.Error())
	}
	mime := req.File.Header.Get("Content-Type")

	// Non-ID doc types (bank-proof, education, medical, …) have no document number to detect — skip
	// the subprocess entirely and return an empty detection so the frontend just shows blank fields.
	if req.DocType != "" && !ocr.SupportedDocTypes()[req.DocType] {
		return &v1.DocumentDetectRes{}, s.auditDetect(ctx, req.ID, req.DocType+" (unsupported type, skipped)")
	}

	ocrText, err := ocr.OCRFile(ctx, req.File.Filename, content, mime)
	if err != nil {
		// Missing binary / unsupported mime / no poppler for PDF → graceful empty detection, not a
		// 500: the uploader types the fields manually. Tesseract is an optional runtime enhancement.
		// Real subprocess failures (non-zero exit, timeout) still surface as 500 below.
		if errors.Is(err, ocr.ErrTesseractNotFound) || errors.Is(err, ocr.ErrPDFToppmNotFound) || errors.Is(err, ocr.ErrUnsupportedMime) {
			g.Log().Warningf(ctx, "documents: OCR detect unavailable for %s: %v", req.DocType, err)
			return &v1.DocumentDetectRes{}, s.auditDetect(ctx, req.ID, req.DocType+" (ocr unavailable)")
		}
		return nil, apierr.Internal("OCR detect failed: " + err.Error())
	}

	det := ocr.Detect(req.DocType, ocrText)
	res := &v1.DocumentDetectRes{
		DocNo:                det.DocNo,
		IssuedDate:           det.IssuedDate,
		ExpiryDate:           det.ExpiryDate,
		DocNoConfidence:      det.DocNoConf,
		IssuedDateConfidence: det.IssuedDateConf,
		ExpiryDateConfidence: det.ExpiryDateConf,
	}
	return res, s.auditDetect(ctx, req.ID, req.DocType+" detected")
}

// auditDetect logs the OCR-detect access in a short tenant-scoped transaction. The transaction wraps
// ONLY the audit write (and employee-visibility check) — it runs after the OCR subprocess has
// completed so the DB txn isn't held open across the ~seconds-long Tesseract run.
func (s *documentsService) auditDetect(ctx context.Context, employeeID, detail string) error {
	return dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, employeeID); err != nil {
			return apierr.NotFound(err.Error())
		}
		return audit.LogRecordAction(ctx, employeeID, consts.AuditActionDocumentAccess, "document OCR detection: "+detail)
	})
}

func (s *documentsService) Verify(ctx context.Context, req *v1.DocumentVerifyReq) (*v1.DocumentVerifyRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "employee_documents").Where("id", req.DocID).Where("employee_id", req.ID).One()
		if err != nil {
			return err
		}
		if row.IsEmpty() {
			return apierr.NotFound("document not found")
		}
		_, err = dbkit.Model(ctx, "employee_documents").Where("id", req.DocID).Data(g.Map{
			"is_verified": true,
			"verified_by": reqctx.UserID(ctx),
			"verified_at": nowSQL(),
		}).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.DocumentVerifyRes{ID: req.DocID}, nil
}

func (s *documentsService) Download(ctx context.Context, req *v1.DocumentDownloadReq) (*v1.DocumentDownloadRes, error) {
	var objectKey string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		value, err := dbkit.Model(ctx, "employee_documents").Where("id", req.DocID).Where("employee_id", req.ID).Value("file_url")
		if err != nil {
			return err
		}
		if value.IsEmpty() {
			return apierr.NotFound("document not found")
		}
		objectKey = value.String()
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionDocumentAccess, "document downloaded: "+req.DocID)
	})
	if err != nil {
		return nil, err
	}

	url, err := storage.PresignedDownloadURL(ctx, objectKey)
	if err != nil {
		return nil, apierr.Internal("presign failed: " + err.Error())
	}
	return &v1.DocumentDownloadRes{URL: url, ExpiresIn: 30}, nil
}
