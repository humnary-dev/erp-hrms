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

func (s *disciplinaryService) BoardExport(ctx context.Context, req *v1.DisciplinaryBoardExportReq) (*v1.DisciplinaryBoardExportRes, error) {
	if req.ReasonCode == "" {
		return nil, apierr.Validation("reason_code is required for export")
	}

	filters := disciplinaryBoardFilters{
		IncidentDateFrom: req.IncidentDateFrom,
		IncidentDateTo:   req.IncidentDateTo,
		DepartmentID:     req.DepartmentID,
		LineID:           req.LineID,
		PositionID:       req.PositionID,
		RecordType:       req.RecordType,
		Severity:         req.Severity,
		Status:           req.Status,
		Search:           req.Search,
		EmployeeIDs:      req.EmployeeIDs,
	}

	var (
		fileBytes []byte
		rowCount  int
		isCSV     bool
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyDisciplinaryBoardFilters(ctx, filters)
		rows, err := base.
			Fields(disciplinaryBoardListColumns).
			OrderDesc("d.incident_date").
			OrderDesc("d.issued_at").
			All()
		if err != nil {
			return fmt.Errorf("export disciplinary board: %w", err)
		}

		items, err := mapDisciplinaryBoardListRows(ctx, rows)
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
				"disciplinary board export, reason: "+req.ReasonCode); err != nil {
				return err
			}
		}

		columns := []string{
			"emp_code", "full_name", "department", "line", "position",
			"reference_no", "record_type", "severity", "incident_date",
			"violation_summary", "status", "issued_at",
		}
		headerTitles := []string{
			"Emp Code", "Full Name", "Department", "Line", "Position",
			"Reference No", "Record Type", "Severity", "Incident Date",
			"Violation Summary", "Status", "Issued At",
		}

		exportCfg := boardExportConfig{
			TemplateType:        TemplateTypeDisciplinaryBoardExport,
			DefaultColumns:      columns,
			DefaultHeaderTitles: headerTitles,
			SheetName:           "Disciplinary",
		}
		generated, csvOut, err := generateBoardExportFile(ctx, exportCfg, req.Format, len(items), func(rowIdx int, colHeader string) any {
			return resolveDisciplinaryBoardExportField(items[rowIdx], colHeader)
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
	key := fmt.Sprintf("tenants/%s/exports/disciplinary-board-%s.%s", reqctx.TenantID(ctx), uuid.NewString(), ext)
	if _, err := storage.Upload(ctx, key, bytes.NewReader(fileBytes), int64(len(fileBytes)), contentType); err != nil {
		return nil, fmt.Errorf("export disciplinary board: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("export disciplinary board: presign: %w", err)
	}

	return &v1.DisciplinaryBoardExportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         rowCount,
	}, nil
}

func (s *disciplinaryService) BoardReport(ctx context.Context, req *v1.DisciplinaryBoardReportReq) (*v1.DisciplinaryBoardReportRes, error) {
	filters := disciplinaryBoardFilters{
		IncidentDateFrom: req.IncidentDateFrom,
		IncidentDateTo:   req.IncidentDateTo,
		DepartmentID:     req.DepartmentID,
		LineID:           req.LineID,
		PositionID:       req.PositionID,
		RecordType:       req.RecordType,
		Severity:         req.Severity,
		Status:           req.Status,
		Search:           req.Search,
		EmployeeIDs:      req.EmployeeIDs,
	}

	var (
		items    []v1.DisciplinaryBoardListItem
		htmlBody string
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyDisciplinaryBoardFilters(ctx, filters)
		rows, err := base.
			Fields(disciplinaryBoardListColumns).
			OrderDesc("d.incident_date").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("report disciplinary board: %w", err)
		}

		mapped, err := mapDisciplinaryBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped

		reportData := buildDisciplinaryBoardReportData(ctx, items)
		rendered, err := renderBoardReportHTML(ctx, TemplateTypeDisciplinaryBoardReport, reportData, func() string {
			return fallbackDisciplinaryBoardReportHTML(reportData)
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
			if err := audit.LogRecordAction(ctx, item.EmployeeID, consts.AuditActionDisciplinaryAccess,
				"disciplinary board report generated"); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, "disciplinary-board-report.html", []byte(htmlBody))
	if err != nil {
		return nil, apierr.Internal("disciplinary board report pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/reports/disciplinary-board-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("report disciplinary board: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("report disciplinary board: presign: %w", err)
	}

	return &v1.DisciplinaryBoardReportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         len(items),
	}, nil
}

func resolveDisciplinaryBoardExportField(item v1.DisciplinaryBoardListItem, col string) any {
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
	case "position", "jobtitle", "តួនាទី", "岗位":
		return refName(item.Position)
	case "referenceno", "reference", "លេខយោង", "参考编号":
		return item.ReferenceNo
	case "recordtype", "type", "ប្រភេទ", "类型":
		return item.RecordType
	case "severity", "កម្រិត", "严重程度":
		return item.Severity
	case "incidentdate", "date", "ថ្ងៃឧប្បត្តិ", "事件日期":
		return item.IncidentDate
	case "violationsummary", "summary", "violation", "សង្ខេប", "违规摘要":
		return item.ViolationSummary
	case "status", "ស្ថានភាព", "状态":
		return item.Status
	case "issuedat", "issued", "ថ្ងៃចេញ", "签发日期":
		return item.IssuedAt
	default:
		return ""
	}
}
