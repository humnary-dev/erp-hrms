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

func (s *positionCompensationService) EmployeeContractBoardExport(ctx context.Context, req *v1.EmployeeContractBoardExportReq) (*v1.EmployeeContractBoardExportRes, error) {
	if req.ReasonCode == "" {
		return nil, apierr.Validation("reason_code is required for export")
	}

	filters := employeeContractBoardFilters{
		Status:           req.Status,
		ContractTypeID:   req.ContractTypeID,
		ContractFromFrom: req.ContractFromFrom,
		ContractFromTo:   req.ContractFromTo,
		ContractToFrom:   req.ContractToFrom,
		ContractToTo:     req.ContractToTo,
		Search:           req.Search,
		EmployeeIDs:      req.EmployeeIDs,
	}

	var (
		fileBytes []byte
		rowCount  int
		isCSV     bool
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeContractBoardFilters(ctx, filters)
		rows, err := base.
			Fields(employeeContractBoardListColumns).
			OrderDesc("c.contract_from").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("export employee contract board: %w", err)
		}

		items, err := mapEmployeeContractBoardListRows(ctx, rows)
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
				"employee contract board export, reason: "+req.ReasonCode); err != nil {
				return err
			}
		}

		columns := []string{
			"emp_code", "full_name", "department", "line", "plant", "position",
			"contract_type", "contract_from", "contract_to", "duration", "status", "basic_salary",
		}
		headerTitles := []string{
			"Emp Code", "Full Name", "Department", "Line", "Plant", "Position",
			"Contract Type", "Contract From", "Contract To", "Duration (mo)", "Status", "Basic Salary",
		}

		exportCfg := boardExportConfig{
			TemplateType:        TemplateTypeEmployeeContractExport,
			DefaultColumns:      columns,
			DefaultHeaderTitles: headerTitles,
			SheetName:           "Contracts",
		}
		generated, csvOut, err := generateBoardExportFile(ctx, exportCfg, req.Format, len(items), func(rowIdx int, colHeader string) any {
			return resolveEmployeeContractBoardExportField(items[rowIdx], colHeader)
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
	key := fmt.Sprintf("tenants/%s/exports/employee-contracts-%s.%s", reqctx.TenantID(ctx), uuid.NewString(), ext)
	if _, err := storage.Upload(ctx, key, bytes.NewReader(fileBytes), int64(len(fileBytes)), contentType); err != nil {
		return nil, fmt.Errorf("export employee contract board: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("export employee contract board: presign: %w", err)
	}

	return &v1.EmployeeContractBoardExportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         rowCount,
	}, nil
}

func (s *positionCompensationService) EmployeeContractBoardReport(ctx context.Context, req *v1.EmployeeContractBoardReportReq) (*v1.EmployeeContractBoardReportRes, error) {
	filters := employeeContractBoardFilters{
		Status:           req.Status,
		ContractTypeID:   req.ContractTypeID,
		ContractFromFrom: req.ContractFromFrom,
		ContractFromTo:   req.ContractFromTo,
		ContractToFrom:   req.ContractToFrom,
		ContractToTo:     req.ContractToTo,
		Search:           req.Search,
		EmployeeIDs:      req.EmployeeIDs,
	}

	var (
		items    []v1.EmployeeContractBoardListItem
		htmlBody string
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeContractBoardFilters(ctx, filters)
		rows, err := base.
			Fields(employeeContractBoardListColumns).
			OrderDesc("c.contract_from").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("report employee contract board: %w", err)
		}

		mapped, err := mapEmployeeContractBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped

		reportData := buildEmployeeContractBoardReportData(ctx, items)
		rendered, err := renderBoardReportHTML(ctx, TemplateTypeEmployeeContractReport, reportData, func() string {
			return fallbackEmployeeContractBoardReportHTML(reportData)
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
				"employee contract board report generated"); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, "employee-contract-board-report.html", []byte(htmlBody))
	if err != nil {
		return nil, apierr.Internal("employee contract board report pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/reports/employee-contracts-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("report employee contract board: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("report employee contract board: presign: %w", err)
	}

	return &v1.EmployeeContractBoardReportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         len(items),
	}, nil
}

func resolveEmployeeContractBoardExportField(item v1.EmployeeContractBoardListItem, col string) any {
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
	case "plant", "រោងចក្រ", "工厂":
		return refName(item.Plant)
	case "position", "jobtitle", "តួនាទី", "职位":
		return refName(item.Position)
	case "contracttype", "type", "ប្រភេទកិច្ចសន្យា", "合同类型":
		return refName(item.ContractType)
	case "contractfrom", "from", "startdate", "ថ្ងៃចាប់ផ្តើម", "合同起始":
		return item.ContractFrom
	case "contractto", "to", "enddate", "expiry", "ថ្ងៃបញ្ចប់", "合同到期":
		return item.ContractTo
	case "duration", "durationmonths", "months", "រយៈពេល", "期限":
		return item.Duration
	case "status", "ស្ថានភាព", "状态":
		return item.Status
	case "basicsalary", "salary", "wage", "ប្រាក់ខែ", "基本工资":
		return item.BasicSalary
	default:
		return ""
	}
}
