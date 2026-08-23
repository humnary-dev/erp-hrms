package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

type disciplinaryService struct{}

func init() {
	service.RegisterDisciplinary(&disciplinaryService{})
}

func (s *disciplinaryService) List(ctx context.Context, req *v1.DisciplinaryListReq) (*v1.DisciplinaryListRes, error) {
	var (
		items     []v1.DisciplinaryListItem
		escalated bool
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		rows, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "employee_disciplinary_records"), "employee_id").
			Where("employee_id", req.ID).
			OrderDesc("incident_date").
			All()
		if err != nil {
			return fmt.Errorf("disciplinary list: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.DisciplinaryListItem{
				ID:               row["id"].String(),
				RecordType:       row["record_type"].String(),
				Severity:         row["severity"].String(),
				ReferenceNo:      row["reference_no"].String(),
				IncidentDate:     row["incident_date"].String(),
				ViolationSummary: row["violation_summary"].String(),
				Status:           row["status"].String(),
			})
		}
		flagged, err := checkEscalation(ctx, req.ID)
		if err != nil {
			return err
		}
		escalated = flagged
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionDisciplinaryAccess, "disciplinary record list viewed")
	})
	if err != nil {
		return nil, err
	}
	return &v1.DisciplinaryListRes{Data: items, EscalationFlagged: escalated}, nil
}

func (s *disciplinaryService) Create(ctx context.Context, req *v1.DisciplinaryCreateReq) (*v1.DisciplinaryCreateRes, error) {
	var result DisciplinaryRecordResult
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		r, err := CreateDisciplinaryRecord(ctx, DisciplinaryRecordInput{
			EmployeeID:       req.ID,
			DepartmentID:     req.DepartmentID,
			RecordType:       req.RecordType,
			Severity:         defaultString(req.Severity, "LOW"),
			IncidentDate:     parseDateOrNow(req.IncidentDate),
			ViolationSummary: req.ViolationSummary,
			Description:      req.Description,
			IssuedBy:         reqctx.UserID(ctx),
		})
		if err != nil {
			return apierr.Validation(err.Error())
		}
		result = r
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.DisciplinaryCreateRes{
		ID: result.RecordID, ReferenceNo: result.ReferenceNo, EscalationFlagged: result.EscalationFlagged,
	}, nil
}

func (s *disciplinaryService) Get(ctx context.Context, req *v1.DisciplinaryGetReq) (*v1.DisciplinaryGetRes, error) {
	var detail v1.DisciplinaryDetail
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "employee_disciplinary_records").Where("id", req.RecordID).Where("employee_id", req.ID).One()
		if err != nil {
			return fmt.Errorf("disciplinary detail: %w", err)
		}
		if row.IsEmpty() {
			return apierr.NotFound("disciplinary record not found")
		}

		scanRows, err := dbkit.Model(ctx, "employee_documents").
			Where("disciplinary_record_id", req.RecordID).
			Where("doc_type", "DISCIPLINARY_SCAN").
			All()
		if err != nil {
			return fmt.Errorf("load scans: %w", err)
		}
		scans := make([]v1.DisciplinaryScanItem, 0, len(scanRows))
		for _, s := range scanRows {
			scans = append(scans, v1.DisciplinaryScanItem{
				DocID:      s["id"].String(),
				DocLabel:   s["doc_label"].String(),
				UploadedAt: s["uploaded_at"].String(),
			})
		}

		detail = v1.DisciplinaryDetail{
			DisciplinaryListItem: v1.DisciplinaryListItem{
				ID:               row["id"].String(),
				RecordType:       row["record_type"].String(),
				Severity:         row["severity"].String(),
				ReferenceNo:      row["reference_no"].String(),
				IncidentDate:     row["incident_date"].String(),
				ViolationSummary: row["violation_summary"].String(),
				Status:           row["status"].String(),
			},
			Description:            row["description"].String(),
			IssuedBy:               row["issued_by"].String(),
			IssuedAt:               row["issued_at"].String(),
			AcknowledgedByEmployee: row["acknowledged_by_employee"].Bool(),
			AcknowledgedAt:         row["acknowledged_at"].String(),
			ResolutionNotes:        row["resolution_notes"].String(),
			ResolvedBy:             row["resolved_by"].String(),
			ResolvedAt:             row["resolved_at"].String(),
			Scans:                  scans,
		}
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionDisciplinaryAccess, "disciplinary record detail viewed: "+req.RecordID)
	})
	if err != nil {
		return nil, err
	}
	return &v1.DisciplinaryGetRes{DisciplinaryDetail: &detail}, nil
}

func (s *disciplinaryService) Patch(ctx context.Context, req *v1.DisciplinaryPatchReq) (*v1.DisciplinaryPatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if req.AcknowledgedByEmployee != nil {
			if _, err := dbkit.Model(ctx, "employee_disciplinary_records").Where("id", req.RecordID).Data(g.Map{
				"acknowledged_by_employee": *req.AcknowledgedByEmployee,
				"acknowledged_at":          nowSQL(),
			}).Update(); err != nil {
				return fmt.Errorf("acknowledge: %w", err)
			}
		}
		if req.Status != nil {
			notes := ""
			if req.ResolutionNotes != nil {
				notes = *req.ResolutionNotes
			}
			if err := UpdateDisciplinaryStatus(ctx, req.RecordID, *req.Status, notes, req.ResolvedBy); err != nil {
				return apierr.Validation(err.Error())
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.DisciplinaryPatchRes{ID: req.RecordID}, nil
}

func (s *disciplinaryService) ScanUpload(ctx context.Context, req *v1.DisciplinaryScanUploadReq) (*v1.DisciplinaryScanUploadRes, error) {
	file, err := req.File.Open()
	if err != nil {
		return nil, apierr.Validation("could not open uploaded file: " + err.Error())
	}
	defer file.Close()

	objectKey := fmt.Sprintf("tenants/%s/employees/%s/disciplinary/%s-%s",
		reqctx.TenantID(ctx), req.ID, uuid.NewString(), req.File.Filename)
	uploadResult, err := storage.Upload(ctx, objectKey, file, req.File.Size, req.File.Header.Get("Content-Type"))
	if err != nil {
		return nil, apierr.Internal("upload failed: " + err.Error())
	}

	var docID string
	err = dbkit.Transaction(ctx, func(ctx context.Context) error {
		id := uuid.NewString()
		if _, err := dbkit.Model(ctx, "employee_documents").Data(g.Map{
			"id":                     id,
			"employee_id":            req.ID,
			"doc_type":               "DISCIPLINARY_SCAN",
			"doc_label":              "Disciplinary scan " + time.Now().Format("2006-01-02"),
			"file_url":               uploadResult.Key,
			"file_hash":              uploadResult.FileHash,
			"mime_type":              req.File.Header.Get("Content-Type"),
			"disciplinary_record_id": req.RecordID,
			"uploaded_by":            reqctx.UserID(ctx),
			"tenant_id":              reqctx.TenantID(ctx),
		}).Insert(); err != nil {
			return fmt.Errorf("insert scan document: %w", err)
		}
		docID = id
		return LogDisciplinaryScanUpload(ctx, req.ID, req.RecordID)
	})
	if err != nil {
		return nil, err
	}
	return &v1.DisciplinaryScanUploadRes{DocID: docID}, nil
}

func (s *disciplinaryService) ScanDownload(ctx context.Context, req *v1.DisciplinaryScanDownloadReq) (*v1.DisciplinaryScanDownloadRes, error) {
	var objectKey string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		value, err := dbkit.Model(ctx, "employee_documents").
			Where("id", req.DocID).
			Where("disciplinary_record_id", req.RecordID).
			Value("file_url")
		if err != nil {
			return err
		}
		if value.IsEmpty() {
			return apierr.NotFound("scan not found")
		}
		objectKey = value.String()
		return nil
	})
	if err != nil {
		return nil, err
	}

	url, err := storage.PresignedDownloadURL(ctx, objectKey)
	if err != nil {
		return nil, apierr.Internal("presign failed: " + err.Error())
	}
	return &v1.DisciplinaryScanDownloadRes{URL: url, ExpiresIn: 30}, nil
}
