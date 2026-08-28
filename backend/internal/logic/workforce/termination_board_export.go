package workforce

import (
	"bytes"
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"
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

type terminationBoardFilters struct {
	TerminationType     string
	TerminationDateFrom string
	TerminationDateTo   string
	WithoutNotice       bool
	Search              string
	EmployeeIDs         []string
}

func (s *employeeRegistryService) TerminationExport(ctx context.Context, req *v1.TerminationExportReq) (*v1.TerminationExportRes, error) {
	if req.ReasonCode == "" {
		return nil, apierr.Validation("reason_code is required for export")
	}

	filters := terminationBoardFilters{
		TerminationType:     req.TerminationType,
		TerminationDateFrom: req.TerminationDateFrom,
		TerminationDateTo:   req.TerminationDateTo,
		WithoutNotice:       req.WithoutNotice,
		Search:              req.Search,
		EmployeeIDs:         req.EmployeeIDs,
	}

	var (
		fileBytes []byte
		rowCount  int
		isCSV     bool
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyTerminationBoardFilters(ctx, filters)
		rows, err := base.
			Fields(
				"t.id",
				"t.employee_id",
				"t.termination_date",
				"t.notice_date",
				"t.termination_type",
				"t.termination_reason",
				"t.previous_status",
				"t.created_at",
				"e.emp_code",
				"e.full_name",
				"e.preferred_name",
				"e.department_id",
				"e.plant_id",
			).
			OrderDesc("t.termination_date").
			OrderDesc("t.created_at").
			All()
		if err != nil {
			return fmt.Errorf("export terminations: %w", err)
		}

		items, err := mapTerminationListRows(ctx, rows)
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
				"termination board export, reason: "+req.ReasonCode); err != nil {
				return err
			}
		}

		columns := []string{
			"emp_code", "full_name", "department", "plant",
			"termination_type", "termination_date", "notice_date",
			"previous_status", "termination_reason",
		}
		headerTitles := []string{
			"Emp Code", "Full Name", "Department", "Plant",
			"Termination Type", "Termination Date", "Notice Date",
			"Previous Status", "Termination Reason",
		}

		exportCfg := boardExportConfig{
			TemplateType:        TemplateTypeTerminationExport,
			DefaultColumns:      columns,
			DefaultHeaderTitles: headerTitles,
			SheetName:           "Terminations",
		}
		generated, csvOut, err := generateBoardExportFile(ctx, exportCfg, req.Format, len(items), func(rowIdx int, colHeader string) any {
			return resolveTerminationExportField(items[rowIdx], colHeader)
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
	key := fmt.Sprintf("tenants/%s/exports/terminations-%s.%s", reqctx.TenantID(ctx), uuid.NewString(), ext)
	if _, err := storage.Upload(ctx, key, bytes.NewReader(fileBytes), int64(len(fileBytes)), contentType); err != nil {
		return nil, fmt.Errorf("export terminations: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("export terminations: presign: %w", err)
	}

	return &v1.TerminationExportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         rowCount,
	}, nil
}

func (s *employeeRegistryService) TerminationReport(ctx context.Context, req *v1.TerminationReportReq) (*v1.TerminationReportRes, error) {
	filters := terminationBoardFilters{
		TerminationType:     req.TerminationType,
		TerminationDateFrom: req.TerminationDateFrom,
		TerminationDateTo:   req.TerminationDateTo,
		WithoutNotice:       req.WithoutNotice,
		Search:              req.Search,
		EmployeeIDs:         req.EmployeeIDs,
	}

	var (
		items    []v1.TerminationListItem
		htmlBody string
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyTerminationBoardFilters(ctx, filters)
		rows, err := base.
			Fields(
				"t.id",
				"t.employee_id",
				"t.termination_date",
				"t.notice_date",
				"t.termination_type",
				"t.termination_reason",
				"t.previous_status",
				"t.created_at",
				"e.emp_code",
				"e.full_name",
				"e.preferred_name",
				"e.department_id",
				"e.plant_id",
			).
			OrderDesc("t.termination_date").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("report terminations: %w", err)
		}

		mapped, err := mapTerminationListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped

		reportData := buildTerminationReportData(ctx, items)
		rendered, err := renderBoardReportHTML(ctx, TemplateTypeTerminationReport, reportData, func() string {
			return fallbackTerminationReportHTML(reportData)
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
			if err := audit.LogRecordAction(ctx, item.EmployeeID, consts.AuditActionPIIAccess,
				"termination board report generated"); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, "termination-board-report.html", []byte(htmlBody))
	if err != nil {
		return nil, apierr.Internal("termination report pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/reports/terminations-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("report terminations: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("report terminations: presign: %w", err)
	}

	return &v1.TerminationReportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         len(items),
	}, nil
}

func applyTerminationBoardFilters(ctx context.Context, f terminationBoardFilters) *gdb.Model {
	base := dbkit.Model(ctx, "tbl_termination t").
		InnerJoin("employees e", "e.id = t.employee_id").
		Where("e.is_archived", false).
		Where("e.employee_status", "TERMINATED")
	base = dbkit.ScopeEmployeeOwned(ctx, base, "t.employee_id")

	if f.TerminationType != "" {
		base = base.Where("t.termination_type", f.TerminationType)
	}
	if f.WithoutNotice {
		base = base.WhereNull("t.notice_date")
	}
	if f.TerminationDateFrom != "" && f.TerminationDateTo != "" {
		base = base.Where("t.termination_date >= ? AND t.termination_date <= ?", f.TerminationDateFrom, f.TerminationDateTo)
	} else if f.TerminationDateFrom != "" {
		base = base.Where("t.termination_date >= ?", f.TerminationDateFrom)
	} else if f.TerminationDateTo != "" {
		base = base.Where("t.termination_date <= ?", f.TerminationDateTo)
	}
	if len(f.EmployeeIDs) > 0 {
		base = base.WhereIn("t.employee_id", f.EmployeeIDs)
	}
	if f.Search != "" {
		like := "%" + f.Search + "%"
		base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ?)", like, like, like)
	}
	return base
}

func mapTerminationListRows(ctx context.Context, rows gdb.Result) ([]v1.TerminationListItem, error) {
	deptRefs, err := LookupRefs(ctx, "departments", "name", "code", collectColumn(rows, "department_id"))
	if err != nil {
		return nil, err
	}
	plantRefs, err := LookupRefs(ctx, "plants", "name", "code", collectColumn(rows, "plant_id"))
	if err != nil {
		return nil, err
	}

	items := make([]v1.TerminationListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.TerminationListItem{
			ID:                row["id"].String(),
			EmployeeID:        row["employee_id"].String(),
			EmpCode:           row["emp_code"].String(),
			FullName:          row["full_name"].String(),
			PreferredName:     row["preferred_name"].String(),
			Department:        refOptional(deptRefs, row["department_id"].String()),
			Plant:             refOptional(plantRefs, row["plant_id"].String()),
			TerminationDate:   row["termination_date"].String(),
			NoticeDate:        row["notice_date"].String(),
			TerminationType:   row["termination_type"].String(),
			TerminationReason: row["termination_reason"].String(),
			PreviousStatus:    row["previous_status"].String(),
			CreatedAt:         row["created_at"].String(),
		})
	}
	return items, nil
}

func resolveTerminationExportField(item v1.TerminationListItem, col string) any {
	norm := normalizeColName(col)
	switch norm {
	case "empcode", "code", "employeecode", "លេខបុគ្គលិក", "员工编号", "工号":
		return item.EmpCode
	case "fullname", "name", "employeename", "ឈ្មោះ", "ឈ្មោះពេញ", "姓名":
		return item.FullName
	case "department", "dept", "ផ្នែក", "部门":
		return refName(item.Department)
	case "plant", "factory", "រោងចក្រ", "工厂", "厂区":
		return refName(item.Plant)
	case "terminationtype", "type", "ប្រភេទបញ្ចប់", "离职类型":
		return item.TerminationType
	case "terminationdate", "ថ្ងៃបញ្ចប់", "离职日期":
		return item.TerminationDate
	case "noticedate", "ថ្ងៃជូនដំណឹង", "通知日期":
		return item.NoticeDate
	case "previousstatus", "priorstatus", "ស្ថានភាពមុន", "原状态":
		return item.PreviousStatus
	case "terminationreason", "reason", "មូលហេតុ", "离职原因":
		return item.TerminationReason
	default:
		return ""
	}
}
