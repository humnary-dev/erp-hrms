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

func (s *employeeRegistryService) TransferExport(ctx context.Context, req *v1.TransferExportReq) (*v1.TransferExportRes, error) {
	if req.ReasonCode == "" {
		return nil, apierr.Validation("reason_code is required for export")
	}

	filters := transferBoardFilters{
		TransferDateFrom:   req.TransferDateFrom,
		TransferDateTo:     req.TransferDateTo,
		FromDepartmentID:   req.FromDepartmentID,
		FromLineID:         req.FromLineID,
		TargetDepartmentID: req.TargetDepartmentID,
		TargetLineID:       req.TargetLineID,
		Search:             req.Search,
		EmployeeIDs:        req.EmployeeIDs,
	}

	var (
		fileBytes []byte
		rowCount  int
		isCSV     bool
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyTransferBoardFilters(ctx, filters)
		rows, err := base.
			Fields(transferListColumns).
			OrderDesc("t.valid_from").
			All()
		if err != nil {
			return fmt.Errorf("export transfers: %w", err)
		}

		items, err := mapTransferListRows(ctx, rows)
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
				"transfer board export, reason: "+req.ReasonCode); err != nil {
				return err
			}
		}

		columns := []string{
			"emp_code", "full_name", "from_department", "from_line",
			"to_department", "to_line", "transfer_date",
		}
		headerTitles := []string{
			"Emp Code", "Full Name", "From Department", "From Line",
			"To Department", "To Line", "Transfer Date",
		}

		exportCfg := boardExportConfig{
			TemplateType:        TemplateTypeTransferExport,
			DefaultColumns:      columns,
			DefaultHeaderTitles: headerTitles,
			SheetName:           "Transfers",
		}
		generated, csvOut, err := generateBoardExportFile(ctx, exportCfg, req.Format, len(items), func(rowIdx int, colHeader string) any {
			return resolveTransferExportField(items[rowIdx], colHeader)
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
	key := fmt.Sprintf("tenants/%s/exports/transfers-%s.%s", reqctx.TenantID(ctx), uuid.NewString(), ext)
	if _, err := storage.Upload(ctx, key, bytes.NewReader(fileBytes), int64(len(fileBytes)), contentType); err != nil {
		return nil, fmt.Errorf("export transfers: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("export transfers: presign: %w", err)
	}

	return &v1.TransferExportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         rowCount,
	}, nil
}

func (s *employeeRegistryService) TransferReport(ctx context.Context, req *v1.TransferReportReq) (*v1.TransferReportRes, error) {
	filters := transferBoardFilters{
		TransferDateFrom:   req.TransferDateFrom,
		TransferDateTo:     req.TransferDateTo,
		FromDepartmentID:   req.FromDepartmentID,
		FromLineID:         req.FromLineID,
		TargetDepartmentID: req.TargetDepartmentID,
		TargetLineID:       req.TargetLineID,
		Search:             req.Search,
		EmployeeIDs:        req.EmployeeIDs,
	}

	var (
		items    []v1.TransferListItem
		htmlBody string
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyTransferBoardFilters(ctx, filters)
		rows, err := base.
			Fields(transferListColumns).
			OrderDesc("t.valid_from").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("report transfers: %w", err)
		}

		mapped, err := mapTransferListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped

		reportData := buildTransferReportData(ctx, items)
		rendered, err := renderBoardReportHTML(ctx, TemplateTypeTransferReport, reportData, func() string {
			return fallbackTransferReportHTML(reportData)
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
				"transfer board report generated"); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, "transfer-board-report.html", []byte(htmlBody))
	if err != nil {
		return nil, apierr.Internal("transfer report pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/reports/transfers-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("report transfers: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("report transfers: presign: %w", err)
	}

	return &v1.TransferReportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         len(items),
	}, nil
}

func resolveTransferExportField(item v1.TransferListItem, col string) any {
	norm := normalizeColName(col)
	switch norm {
	case "empcode", "code", "employeecode", "លេខបុគ្គលិក", "员工编号", "工号":
		return item.EmpCode
	case "fullname", "name", "employeename", "ឈ្មោះ", "ឈ្មោះពេញ", "姓名":
		return item.FullName
	case "fromdepartment", "sourcedepartment", "ផ្នែកដើម", "原部门":
		return refName(item.FromDepartment)
	case "fromline", "sourceline", "ខ្សែដើម", "原产线":
		return refName(item.FromLine)
	case "todepartment", "targetdepartment", "ផ្នែកគោលដៅ", "目标部门":
		return refName(item.ToDepartment)
	case "toline", "targetline", "ខ្សែគោលដៅ", "目标产线":
		return refName(item.ToLine)
	case "transferdate", "validfrom", "ថ្ងៃផ្ទេរ", "调动日期":
		return item.TransferDate
	default:
		return ""
	}
}
