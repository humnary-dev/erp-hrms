package workforce

import (
	"bytes"
	"context"
	"fmt"
	"html"
	"io"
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
	"github.com/factoryhrms/hrms-backend/utility/mailmerge"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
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
			IssuedBy:               resolveUserName(ctx, row["issued_by"].String()),
			IssuedAt:               row["issued_at"].String(),
			ApprovedBy:             resolveUserName(ctx, row["approved_by"].String()),
			ApprovedAt:             row["approved_at"].String(),
			AcknowledgedByEmployee: row["acknowledged_by_employee"].Bool(),
			AcknowledgedAt:         row["acknowledged_at"].String(),
			ResolutionNotes:        row["resolution_notes"].String(),
			ResolvedBy:             resolveUserName(ctx, row["resolved_by"].String()),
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

func resolveUserName(ctx context.Context, userID string) string {
	if userID == "" {
		return ""
	}
	name, err := dbkit.Model(ctx, "users").Where("id", userID).Value("full_name")
	if err != nil || name.IsEmpty() {
		return userID
	}
	return name.String()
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

func (s *disciplinaryService) Approve(ctx context.Context, req *v1.DisciplinaryApproveReq) (*v1.DisciplinaryApproveRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		return ApproveDisciplinaryRecord(ctx, req.RecordID)
	})
	if err != nil {
		return nil, apierr.Validation(err.Error())
	}
	return &v1.DisciplinaryApproveRes{ID: req.RecordID}, nil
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
		label := "Disciplinary scan " + time.Now().Format("2006-01-02")
		if req.DocCategory != "" {
			label = req.DocCategory + " " + time.Now().Format("2006-01-02")
		}
		if _, err := dbkit.Model(ctx, "employee_documents").Data(g.Map{
			"id":                     id,
			"employee_id":            req.ID,
			"doc_type":               "DISCIPLINARY_SCAN",
			"doc_label":              label,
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

func (s *disciplinaryService) PrintPdf(ctx context.Context, req *v1.DisciplinaryPrintPdfReq) (*v1.DisciplinaryPrintPdfRes, error) {
	var (
		pdfBytes []byte
		err      error
	)

	err = dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return err
		}

		companyNameVal, err := dbkit.Model(ctx, "tenants").Where("id", reqctx.TenantID(ctx)).Value("company_name")
		if err != nil {
			return fmt.Errorf("load company name: %w", err)
		}
		companyName := companyNameVal.String()
		if companyName == "" {
			companyName = "Garment Manufacturing Co., Ltd."
		}

		employeeRow, err := dbkit.Model(ctx, "employees").Where("id", req.ID).One()
		if err != nil {
			return fmt.Errorf("load employee %s: %w", req.ID, err)
		}
		if employeeRow.IsEmpty() {
			return apierr.NotFound(fmt.Sprintf("employee %s not found", req.ID))
		}

		row, err := dbkit.Model(ctx, "employee_disciplinary_records").Where("id", req.RecordID).Where("employee_id", req.ID).One()
		if err != nil {
			return fmt.Errorf("disciplinary detail: %w", err)
		}
		if row.IsEmpty() {
			return apierr.NotFound("disciplinary record not found")
		}

		// Lookups
		deptName, _ := lookupOneRefName(ctx, "departments", "name", "code", employeeRow["department_id"].String())
		lineName, _ := lookupOneRefName(ctx, "production_lines", "name", "code", employeeRow["line_id"].String())
		deptLine := deptName
		if lineName != "" {
			if deptLine != "" {
				deptLine += " • " + lineName
			} else {
				deptLine = lineName
			}
		}
		positionName, _ := lookupOneRefName(ctx, "tbl_position", "name", "", employeeRow["position_id"].String())

		issuedByName := resolveUserName(ctx, row["issued_by"].String())
		approvedByName := resolveUserName(ctx, row["approved_by"].String())
		resolvedByName := resolveUserName(ctx, row["resolved_by"].String())

		// Map fields for safety
		refNo := row["reference_no"].String()
		recordType := row["record_type"].String()
		severity := row["severity"].String()
		incidentDate := row["incident_date"].String()
		violationSummary := row["violation_summary"].String()
		description := row["description"].String()
		status := row["status"].String()
		issuedAt := row["issued_at"].String()
		if len(issuedAt) > 10 {
			issuedAt = issuedAt[:10]
		}
		approvedAt := row["approved_at"].String()
		if len(approvedAt) > 10 {
			approvedAt = approvedAt[:10]
		}
		resolutionNotes := row["resolution_notes"].String()
		resolvedAt := row["resolved_at"].String()
		if len(resolvedAt) > 10 {
			resolvedAt = resolvedAt[:10]
		}

		// Check for user-uploaded template of type DISCIPLINARY
		templateRow, err := dbkit.Model(ctx, "tbl_template").
			Where("type", "DISCIPLINARY").
			Where("is_current", true).
			One()
		if err != nil {
			return fmt.Errorf("load template: %w", err)
		}

		if !templateRow.IsEmpty() {
			// Download template from S3 and mailmerge fields. templatePath (the S3 object key,
			// e.g. "tenants/{id}/templates/{uuid}-{filename}.odt") carries the real file extension
			// mailmerge.Merge/pdfconvert.ToPDF dispatch on — templateRow["name"] is just the
			// tenant's human-readable label and isn't guaranteed to end in .odt/.docx at all. See
			// contract_print.go's ContractPrint, which already does this correctly.
			templatePath := templateRow["path"].String()

			reader, err := storage.Download(ctx, templatePath)
			if err != nil {
				return fmt.Errorf("download template: %w", err)
			}
			defer reader.Close()
			originalBytes, err := io.ReadAll(reader)
			if err != nil {
				return fmt.Errorf("read template bytes: %w", err)
			}

			fields := map[string]string{
				"company_name":      companyName,
				"employee_code":     employeeRow["emp_code"].String(),
				"employee_name":     employeeRow["full_name"].String(),
				"department_line":   deptLine,
				"position":          positionName,
				"reference_no":      refNo,
				"record_type":       recordType,
				"severity":          severity,
				"incident_date":     incidentDate,
				"status":            status,
				"issued_date":       issuedAt,
				"violation_summary": violationSummary,
				"description":       description,
				"resolution_notes":  resolutionNotes,
				"resolved_by":       resolvedByName,
				"resolved_date":     resolvedAt,
				"issued_by":         issuedByName,
				"approved_by":       approvedByName,
			}

			mergedBytes, ok, err := mailmerge.Merge(templatePath, originalBytes, fields)
			if err != nil {
				return fmt.Errorf("template mailmerge failed: %w", err)
			}
			if !ok {
				mergedBytes = originalBytes
			}

			pdfBytes, err = pdfconvert.ToPDF(ctx, templatePath, mergedBytes)
			if err != nil {
				return fmt.Errorf("template pdf conversion failed: %w", err)
			}
		} else {
			// Fall back to built-in HTML template
			var doc bytes.Buffer
			doc.WriteString(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body {
    font-family: "Liberation Sans", "DejaVu Sans", sans-serif;
    margin: 0;
    padding: 0;
    background-color: #ffffff;
  }
  .container {
    box-sizing: border-box;
    width: 100%;
    max-width: 800px;
    margin: 20px auto;
    padding: 24px;
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    background-color: #ffffff;
  }
  .header {
    text-align: center;
    margin-bottom: 25px;
    border-bottom: 2px solid #1e293b;
    padding-bottom: 10px;
  }
  .header h3 {
    margin: 0 0 6px 0;
    font-size: 16px;
    text-transform: uppercase;
    font-weight: bold;
    color: #1e293b;
  }
  .header h4 {
    margin: 0;
    font-size: 12px;
    font-weight: 600;
    color: #475569;
  }
  .info-table {
    width: 100%;
    margin-bottom: 20px;
    border-collapse: collapse;
  }
  .info-table td {
    padding: 6px 4px;
    font-size: 11px;
    color: #334155;
    vertical-align: top;
  }
  .section-title {
    font-weight: bold;
    font-size: 12px;
    color: #1e293b;
    background-color: #f1f5f9;
    padding: 6px 8px;
    margin-top: 20px;
    margin-bottom: 10px;
    border-left: 4px solid #1e293b;
  }
  .content-box {
    padding: 8px;
    font-size: 11px;
    color: #334155;
    line-height: 1.5;
    background-color: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    margin-bottom: 15px;
    min-height: 50px;
    white-space: pre-wrap;
  }
  .signatures-table {
    width: 100%;
    margin-top: 40px;
    border-collapse: collapse;
  }
  .signatures-table td {
    width: 33.33%;
    text-align: center;
    font-size: 10px;
    color: #475569;
    vertical-align: top;
    padding: 10px;
  }
  .signature-space {
    height: 60px;
  }
</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h3>` + html.EscapeString(companyName) + `</h3>
      <h4>DISCIPLINARY RECORD NOTICE (លិខិតព្រមាន ឬសេចក្តីសម្រេចពិន័យវិន័យ)</h4>
    </div>

    <table class="info-table">
      <tr>
        <td style="width: 50%;"><strong>Employee Code / អត្តលេខ:</strong> ` + html.EscapeString(employeeRow["emp_code"].String()) + `</td>
        <td style="width: 50%;"><strong>Reference No / លេខយោង:</strong> ` + html.EscapeString(refNo) + `</td>
      </tr>
      <tr>
        <td><strong>Employee Name / ឈ្មោះបុគ្គលិក:</strong> ` + html.EscapeString(employeeRow["full_name"].String()) + `</td>
        <td><strong>Record Type / ប្រភេទលិខិត:</strong> ` + html.EscapeString(recordType) + `</td>
      </tr>
      <tr>
        <td><strong>Department / ផ្នែក:</strong> ` + html.EscapeString(deptLine) + `</td>
        <td><strong>Severity / កម្រិតទម្ងន់ទោស:</strong> ` + html.EscapeString(severity) + `</td>
      </tr>
      <tr>
        <td><strong>Position / តួនាទី:</strong> ` + html.EscapeString(positionName) + `</td>
        <td><strong>Incident Date / ថ្ងៃកើតហេតុ:</strong> ` + html.EscapeString(incidentDate) + `</td>
      </tr>
      <tr>
        <td><strong>Status / ស្ថានភាព:</strong> ` + html.EscapeString(status) + `</td>
        <td><strong>Issued Date / ថ្ងៃចេញលិខិត:</strong> ` + html.EscapeString(issuedAt) + `</td>
      </tr>
    </table>

    <div class="section-title">Violation Summary / សេចក្តីសង្ខេបអំពីកំហុសឆ្គង:</div>
    <div class="content-box">` + html.EscapeString(violationSummary) + `</div>

    <div class="section-title">Detailed Description / ការរៀបរាប់លម្អិត:</div>
    <div class="content-box">` + html.EscapeString(description) + `</div>`)

			if status == "CLOSED" && resolutionNotes != "" {
				doc.WriteString(`
    <div class="section-title">Resolution Notes & Solution / ដំណោះស្រាយ និងការសម្រេច:</div>
    <table class="info-table" style="margin-bottom: 10px;">
      <tr>
        <td style="width: 50%;"><strong>Resolved By / ដោះស្រាយដោយ:</strong> ` + html.EscapeString(resolvedByName) + `</td>
        <td style="width: 50%;"><strong>Resolved Date / ថ្ងៃដោះស្រាយ:</strong> ` + html.EscapeString(resolvedAt) + `</td>
      </tr>
    </table>
    <div class="content-box">` + html.EscapeString(resolutionNotes) + `</div>`)
			}

			doc.WriteString(`
    <table class="signatures-table">
      <tr>
        <td>
          <p style="font-weight: bold; margin: 0 0 5px 0;">Issued By</p>
          <p style="margin: 0; font-size: 9px; color: #64748b;">(អ្នកចេញលិខិត)</p>
          <div class="signature-space"></div>
          <p style="margin: 0; font-weight: bold;">` + html.EscapeString(issuedByName) + `</p>
        </td>
        <td>
          <p style="font-weight: bold; margin: 0 0 5px 0;">Approved By</p>
          <p style="margin: 0; font-size: 9px; color: #64748b;">(អ្នកអនុម័ត)</p>
          <div class="signature-space"></div>
          <p style="margin: 0; font-weight: bold;">` + html.EscapeString(approvedByName) + `</p>`)
			if approvedAt != "" {
				doc.WriteString(`<p style="margin: 2px 0 0 0; font-size: 9px; color: #64748b;">Date: ` + html.EscapeString(approvedAt) + `</p>`)
			}
			doc.WriteString(`
        </td>
        <td>
          <p style="font-weight: bold; margin: 0 0 5px 0;">Acknowledged By Employee</p>
          <p style="margin: 0; font-size: 9px; color: #64748b;">(សាមីខ្លួនទទួលដឹងឮ)</p>
          <div class="signature-space"></div>
          <div style="border-top: 1px dotted #cbd5e1; width: 80%; margin: 0 auto; height: 12px;"></div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`)

			htmlContent := doc.String()
			pdfBytes, err = pdfconvert.ToPDF(ctx, "disciplinary-report.html", []byte(htmlContent))
			if err != nil {
				return apierr.Internal("disciplinary report pdf conversion failed: " + err.Error())
			}
		}

		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionDisciplinaryAccess, "disciplinary record print report PDF generated: "+req.RecordID)
	})
	if err != nil {
		return nil, err
	}

	// Upload to storage
	key := fmt.Sprintf("tenants/%s/disciplinary/%s/print-%s.pdf", reqctx.TenantID(ctx), req.ID, uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("upload disciplinary pdf: %w", err)
	}

	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("presign disciplinary pdf: %w", err)
	}

	return &v1.DisciplinaryPrintPdfRes{
		URL:              url,
		ExpiresInSeconds: 30,
	}, nil
}
