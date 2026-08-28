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

func (s *positionCompensationService) EmployeeUnionBoardExport(ctx context.Context, req *v1.EmployeeUnionBoardExportReq) (*v1.EmployeeUnionBoardExportRes, error) {
	if req.ReasonCode == "" {
		return nil, apierr.Validation("reason_code is required for export")
	}

	filters := employeeUnionBoardFilters{
		UnionID:          req.UnionID,
		DateOfJoinedFrom: req.DateOfJoinedFrom,
		DateOfJoinedTo:   req.DateOfJoinedTo,
		IncludeInactive:  req.IncludeInactive,
		Search:           req.Search,
		EmployeeIDs:      req.EmployeeIDs,
	}

	var (
		fileBytes []byte
		rowCount  int
		isCSV     bool
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeUnionBoardFilters(ctx, filters)
		rows, err := base.
			Fields(employeeUnionBoardListColumns).
			OrderDesc("eu.date_of_joined").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("export employee unions: %w", err)
		}

		items, err := mapEmployeeUnionBoardListRows(ctx, rows)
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
				"employee union board export, reason: "+req.ReasonCode); err != nil {
				return err
			}
		}

		columns := []string{
			"emp_code", "full_name", "department", "plant",
			"union", "local_no", "date_of_joined", "is_active", "contribute_fee",
		}
		headerTitles := []string{
			"Emp Code", "Full Name", "Department", "Plant",
			"Union", "Local No", "Date Joined", "Active", "Contribute Fee",
		}

		exportCfg := boardExportConfig{
			TemplateType:        TemplateTypeEmployeeUnionExport,
			DefaultColumns:      columns,
			DefaultHeaderTitles: headerTitles,
			SheetName:           "Employee Unions",
		}
		generated, csvOut, err := generateBoardExportFile(ctx, exportCfg, req.Format, len(items), func(rowIdx int, colHeader string) any {
			return resolveEmployeeUnionExportField(items[rowIdx], colHeader)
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
	key := fmt.Sprintf("tenants/%s/exports/employee-unions-%s.%s", reqctx.TenantID(ctx), uuid.NewString(), ext)
	if _, err := storage.Upload(ctx, key, bytes.NewReader(fileBytes), int64(len(fileBytes)), contentType); err != nil {
		return nil, fmt.Errorf("export employee unions: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("export employee unions: presign: %w", err)
	}

	return &v1.EmployeeUnionBoardExportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         rowCount,
	}, nil
}

func (s *positionCompensationService) EmployeeUnionBoardReport(ctx context.Context, req *v1.EmployeeUnionBoardReportReq) (*v1.EmployeeUnionBoardReportRes, error) {
	filters := employeeUnionBoardFilters{
		UnionID:          req.UnionID,
		DateOfJoinedFrom: req.DateOfJoinedFrom,
		DateOfJoinedTo:   req.DateOfJoinedTo,
		IncludeInactive:  req.IncludeInactive,
		Search:           req.Search,
		EmployeeIDs:      req.EmployeeIDs,
	}

	var (
		items    []v1.EmployeeUnionBoardListItem
		htmlBody string
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeUnionBoardFilters(ctx, filters)
		rows, err := base.
			Fields(employeeUnionBoardListColumns).
			OrderDesc("eu.date_of_joined").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("report employee unions: %w", err)
		}

		mapped, err := mapEmployeeUnionBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped

		reportData := buildEmployeeUnionReportData(ctx, items)
		rendered, err := renderBoardReportHTML(ctx, TemplateTypeEmployeeUnionReport, reportData, func() string {
			return fallbackEmployeeUnionReportHTML(reportData)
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
				"employee union board report generated"); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, "employee-union-board-report.html", []byte(htmlBody))
	if err != nil {
		return nil, apierr.Internal("employee union board report pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/reports/employee-unions-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("report employee unions: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("report employee unions: presign: %w", err)
	}

	return &v1.EmployeeUnionBoardReportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         len(items),
	}, nil
}

func resolveEmployeeUnionExportField(item v1.EmployeeUnionBoardListItem, col string) any {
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
	case "union", "unionname", "សហជីព", "工会":
		return refName(item.Union)
	case "localno", "local", "លេខកូណ", "本地编号":
		return item.LocalNo
	case "dateofjoined", "joined", "joindate", "ថ្ងៃចូល", "加入日期":
		return item.DateOfJoined
	case "isactive", "active", "status", "សកម្ម", "是否有效":
		return item.IsActive
	case "contributefee", "fee", "contribution", "ថ្លៃរួមចំណែក", "会费":
		return item.ContributeFee
	default:
		return ""
	}
}
