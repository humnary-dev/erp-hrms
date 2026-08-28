package workforce

import (
	"bytes"
	"context"
	"fmt"

	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

func (s *documentsService) BoardExport(ctx context.Context, req *v1.EmployeeDocumentBoardExportReq) (*v1.EmployeeDocumentBoardExportRes, error) {
	if req.ReasonCode == "" {
		return nil, apierr.Validation("reason_code is required for export")
	}

	filters := employeeDocumentBoardFilters{
		DocType:        req.DocType,
		ExpiryDateFrom: req.ExpiryDateFrom,
		ExpiryDateTo:   req.ExpiryDateTo,
		Search:         req.Search,
		EmployeeIDs:    req.EmployeeIDs,
	}

	var (
		fileBytes []byte
		rowCount  int
		isCSV     bool
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeDocumentBoardFilters(ctx, filters)
		rows, err := base.
			Fields(employeeDocumentBoardListColumns).
			OrderAsc("ed.expiry_date").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("export employee document board: %w", err)
		}

		items, err := mapEmployeeDocumentBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		rowCount = len(items)

		seen := make(map[string]struct{}, len(items))
		for _, item := range items {
			if _, ok := seen[item.EmployeeID]; ok {
				continue
			}
			seen[item.EmployeeID] = struct{}{}
			if err := audit.LogRecordAction(ctx, item.EmployeeID, consts.AuditActionDataExport,
				"employee document board export, reason: "+req.ReasonCode); err != nil {
				return err
			}
		}

		columns := []string{
			"emp_code", "full_name", "department", "line",
			"doc_type", "doc_label", "doc_no", "issued_date", "expiry_date",
			"is_verified", "uploaded_at",
		}
		headerTitles := []string{
			"Emp Code", "Full Name", "Department", "Line",
			"Document Type", "Document Label", "Document No", "Issued Date", "Expiry Date",
			"Verified", "Uploaded At",
		}

		exportCfg := boardExportConfig{
			TemplateType:        TemplateTypeEmployeeDocumentExport,
			DefaultColumns:      columns,
			DefaultHeaderTitles: headerTitles,
			SheetName:           "Documents",
		}
		generated, csvOut, err := generateBoardExportFile(ctx, exportCfg, req.Format, len(items), func(rowIdx int, colHeader string) any {
			return resolveEmployeeDocumentBoardExportField(items[rowIdx], colHeader)
		})
		if err != nil {
			return err
		}
		isCSV = csvOut
		fileBytes = generated
		return nil
	})
	if err != nil {
		return nil, err
	}

	ext := "xlsx"
	contentType := "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
	if isCSV {
		ext = "csv"
		contentType = "text/csv"
	}
	key := fmt.Sprintf("tenants/%s/exports/employee-documents-%s.%s", reqctx.TenantID(ctx), uuid.NewString(), ext)
	if _, err := storage.Upload(ctx, key, bytes.NewReader(fileBytes), int64(len(fileBytes)), contentType); err != nil {
		return nil, fmt.Errorf("export employee document board: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("export employee document board: presign: %w", err)
	}

	return &v1.EmployeeDocumentBoardExportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         rowCount,
	}, nil
}

func (s *documentsService) BoardReport(ctx context.Context, req *v1.EmployeeDocumentBoardReportReq) (*v1.EmployeeDocumentBoardReportRes, error) {
	filters := employeeDocumentBoardFilters{
		DocType:        req.DocType,
		ExpiryDateFrom: req.ExpiryDateFrom,
		ExpiryDateTo:   req.ExpiryDateTo,
		Search:         req.Search,
		EmployeeIDs:    req.EmployeeIDs,
	}

	var (
		items    []v1.EmployeeDocumentBoardListItem
		htmlBody string
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeDocumentBoardFilters(ctx, filters)
		rows, err := base.
			Fields(employeeDocumentBoardListColumns).
			OrderAsc("ed.expiry_date").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("report employee document board: %w", err)
		}

		mapped, err := mapEmployeeDocumentBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped

		reportData := buildEmployeeDocumentBoardReportData(ctx, items)
		rendered, err := renderBoardReportHTML(ctx, TemplateTypeEmployeeDocumentReport, reportData, func() string {
			return fallbackEmployeeDocumentBoardReportHTML(reportData)
		})
		if err != nil {
			return err
		}
		htmlBody = rendered

		seen := make(map[string]struct{}, len(items))
		for _, item := range items {
			if _, ok := seen[item.EmployeeID]; ok {
				continue
			}
			seen[item.EmployeeID] = struct{}{}
			if err := audit.LogRecordAction(ctx, item.EmployeeID, consts.AuditActionDocumentAccess,
				"employee document board report generated"); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, "employee-document-board-report.html", []byte(htmlBody))
	if err != nil {
		return nil, apierr.Internal("employee document board report pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/reports/employee-documents-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("report employee document board: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("report employee document board: presign: %w", err)
	}

	return &v1.EmployeeDocumentBoardReportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         len(items),
	}, nil
}

func resolveEmployeeDocumentBoardExportField(item v1.EmployeeDocumentBoardListItem, col string) any {
	norm := normalizeColName(col)
	switch norm {
	case "empcode", "code", "employeecode", "លេខបុគ្គលិក", "员工编号", "工号":
		return item.EmpCode
	case "fullname", "name", "employeename", "ឈ្មោះ", "ឈ្មោះពេញ", "姓名":
		return item.FullName
	case "department", "dept", "ផ្នែក", "部门":
		return refName(item.Department)
	case "line", "productionline", "ខ្សែផលិតកម្ម", "产线":
		return refName(item.Line)
	case "doctype", "documenttype", "type", "ប្រភេទឯកសារ", "文件类型":
		return item.DocType
	case "doclabel", "label", "រូបយោល", "文件标签":
		return item.DocLabel
	case "docno", "documentno", "លេខឯកសារ", "文件编号":
		return item.DocNo
	case "issueddate", "issued", "ថ្ងៃចេញ", "签发日期":
		return item.IssuedDate
	case "expirydate", "expiry", "expires", "ថ្ងៃផុតកំណត់", "到期日期":
		return item.ExpiryDate
	case "isverified", "verified", "បានផ្ទៀងផ្ទាត់", "已验证":
		if item.IsVerified {
			return "Yes"
		}
		return "No"
	case "uploadedat", "uploaded", "ថ្ងៃផ្ទុក", "上传日期":
		return item.UploadedAt
	default:
		return ""
	}
}
