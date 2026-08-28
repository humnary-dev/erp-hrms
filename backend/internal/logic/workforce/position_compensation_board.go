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

type positionCompBoardFilters struct {
	PositionID          string
	GradeID             string
	SkillID             string
	EffectiveDateFrom   string
	EffectiveDateTo     string
	CurrentOnly         bool
	Search              string
	EmployeeIDs         []string
}

func (s *positionCompensationService) PositionCompensationBoardList(ctx context.Context, req *v1.PositionCompensationBoardListReq) (*v1.PositionCompensationBoardListRes, error) {
	page := req.Page
	if page < 1 {
		page = 1
	}
	pageSize := req.PageSize
	if pageSize < 1 {
		pageSize = 50
	}
	if pageSize > 200 {
		pageSize = 200
	}

	currentOnly := req.CurrentOnly
	if req.EffectiveDateFrom == "" && req.EffectiveDateTo == "" {
		currentOnly = true
	}

	filters := positionCompBoardFilters{
		PositionID:        req.PositionID,
		GradeID:           req.GradeID,
		SkillID:           req.SkillID,
		EffectiveDateFrom: req.EffectiveDateFrom,
		EffectiveDateTo:   req.EffectiveDateTo,
		CurrentOnly:       currentOnly,
		Search:            req.Search,
	}

	var (
		total int
		items []v1.PositionCompensationBoardListItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyPositionCompBoardFilters(ctx, filters)
		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count position compensation board: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields(
				"ph.id",
				"ph.employee_id",
				"ph.valid_from",
				"ph.valid_to",
				"ph.position_id",
				"ph.grade_id",
				"ph.plant_id",
				"ph.department_id",
				"ph.basic_wage_monthly",
				"ph.overtime_basic_wage_monthly",
				"ph.change_reason",
				"e.emp_code",
				"e.full_name",
				"e.preferred_name",
				"e.employee_status",
			).
			OrderDesc("ph.valid_from").
			OrderDesc("ph.created_at").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list position compensation board: %w", err)
		}

		mapped, err := mapPositionCompBoardRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.PositionCompensationBoardListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}

func (s *positionCompensationService) PositionCompensationBoardExport(ctx context.Context, req *v1.PositionCompensationBoardExportReq) (*v1.PositionCompensationBoardExportRes, error) {
	if req.ReasonCode == "" {
		return nil, apierr.Validation("reason_code is required for export")
	}

	currentOnly := req.CurrentOnly
	if req.EffectiveDateFrom == "" && req.EffectiveDateTo == "" {
		currentOnly = true
	}

	filters := positionCompBoardFilters{
		PositionID:        req.PositionID,
		GradeID:           req.GradeID,
		SkillID:           req.SkillID,
		EffectiveDateFrom: req.EffectiveDateFrom,
		EffectiveDateTo:   req.EffectiveDateTo,
		CurrentOnly:       currentOnly,
		EmployeeIDs:       req.EmployeeIDs,
	}

	var (
		fileBytes []byte
		rowCount  int
		isCSV     bool
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyPositionCompBoardFilters(ctx, filters)
		rows, err := base.
			Fields(
				"ph.id",
				"ph.employee_id",
				"ph.valid_from",
				"ph.valid_to",
				"ph.position_id",
				"ph.grade_id",
				"ph.plant_id",
				"ph.department_id",
				"ph.basic_wage_monthly",
				"ph.overtime_basic_wage_monthly",
				"ph.change_reason",
				"e.emp_code",
				"e.full_name",
				"e.preferred_name",
				"e.employee_status",
			).
			OrderDesc("ph.valid_from").
			OrderDesc("ph.created_at").
			All()
		if err != nil {
			return fmt.Errorf("export position compensation board: %w", err)
		}

		items, err := mapPositionCompBoardRows(ctx, rows)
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
				"position & compensation board export, reason: "+req.ReasonCode); err != nil {
				return err
			}
		}

		columns := []string{
			"emp_code", "full_name", "employee_status", "department", "plant",
			"position", "grade", "skill", "valid_from", "valid_to",
			"basic_wage_monthly", "overtime_basic_wage_monthly", "position_bonus", "skill_bonus",
			"currency", "change_reason",
		}
		headerTitles := []string{
			"Emp Code", "Full Name", "Status", "Department", "Plant",
			"Position", "Grade", "Skill", "Effective From", "Effective To",
			"Basic Wage", "Overtime Wage", "Position Bonus", "Skill Bonus",
			"Currency", "Change Reason",
		}

		exportCfg := boardExportConfig{
			TemplateType:        TemplateTypePositionCompensationExport,
			DefaultColumns:      columns,
			DefaultHeaderTitles: headerTitles,
			SheetName:           "Position & Compensation",
		}
		generated, csvOut, err := generateBoardExportFile(ctx, exportCfg, req.Format, len(items), func(rowIdx int, colHeader string) any {
			return resolveBoardExportField(items[rowIdx], colHeader)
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
	key := fmt.Sprintf("tenants/%s/exports/position-compensation-%s.%s", reqctx.TenantID(ctx), uuid.NewString(), ext)
	if _, err := storage.Upload(ctx, key, bytes.NewReader(fileBytes), int64(len(fileBytes)), contentType); err != nil {
		return nil, fmt.Errorf("export board: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("export board: presign: %w", err)
	}

	return &v1.PositionCompensationBoardExportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         rowCount,
	}, nil
}

func (s *positionCompensationService) PositionCompensationBoardReport(ctx context.Context, req *v1.PositionCompensationBoardReportReq) (*v1.PositionCompensationBoardReportRes, error) {
	currentOnly := req.CurrentOnly
	if req.EffectiveDateFrom == "" && req.EffectiveDateTo == "" {
		currentOnly = true
	}

	filters := positionCompBoardFilters{
		PositionID:        req.PositionID,
		GradeID:           req.GradeID,
		SkillID:           req.SkillID,
		EffectiveDateFrom: req.EffectiveDateFrom,
		EffectiveDateTo:   req.EffectiveDateTo,
		CurrentOnly:       currentOnly,
		EmployeeIDs:       req.EmployeeIDs,
	}

	var (
		items    []v1.PositionCompensationBoardListItem
		htmlBody string
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyPositionCompBoardFilters(ctx, filters)
		rows, err := base.
			Fields(
				"ph.id",
				"ph.employee_id",
				"ph.valid_from",
				"ph.valid_to",
				"ph.position_id",
				"ph.grade_id",
				"ph.plant_id",
				"ph.department_id",
				"ph.basic_wage_monthly",
				"ph.overtime_basic_wage_monthly",
				"ph.change_reason",
				"e.emp_code",
				"e.full_name",
				"e.preferred_name",
				"e.employee_status",
			).
			OrderDesc("ph.valid_from").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("report position compensation board: %w", err)
		}

		mapped, err := mapPositionCompBoardRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped

		reportData := buildPositionCompReportData(ctx, items)
		rendered, err := renderBoardReportHTML(ctx, TemplateTypePositionCompensationReport, reportData, func() string {
			return fallbackPositionCompReportHTML(reportData)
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
				"position & compensation board report generated"); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, "position-compensation-report.html", []byte(htmlBody))
	if err != nil {
		return nil, apierr.Internal("position compensation report pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/reports/position-compensation-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("report board: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("report board: presign: %w", err)
	}

	return &v1.PositionCompensationBoardReportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         len(items),
	}, nil
}

func applyPositionCompBoardFilters(ctx context.Context, f positionCompBoardFilters) *gdb.Model {
	base := dbkit.Model(ctx, "position_history ph").
		InnerJoin("employees e", "e.id = ph.employee_id").
		Where("e.is_archived", false)
	base = dbkit.ScopeEmployeeOwned(ctx, base, "ph.employee_id")

	if f.CurrentOnly {
		base = base.WhereNull("ph.valid_to")
	}
	if f.PositionID != "" {
		base = base.Where("ph.position_id", f.PositionID)
	}
	if f.GradeID != "" {
		base = base.Where("ph.grade_id", f.GradeID)
	}
	if f.EffectiveDateFrom != "" && f.EffectiveDateTo != "" {
		base = base.Where("ph.valid_from >= ? AND ph.valid_from <= ?", f.EffectiveDateFrom, f.EffectiveDateTo)
	} else if f.EffectiveDateFrom != "" {
		base = base.Where("ph.valid_from >= ?", f.EffectiveDateFrom)
	} else if f.EffectiveDateTo != "" {
		base = base.Where("ph.valid_from <= ?", f.EffectiveDateTo)
	}
	if len(f.EmployeeIDs) > 0 {
		base = base.WhereIn("ph.employee_id", f.EmployeeIDs)
	}
	if f.SkillID != "" {
		base = base.Where(`EXISTS (
			SELECT 1 FROM tbl_skill s
			WHERE s.id = ?
			AND EXISTS (
				SELECT 1 FROM tbl_employee_payment_setting eps
				INNER JOIN tbl_payment_setting ps ON ps.id = eps.payment_setting_id
				WHERE eps.employee_id = ph.employee_id
				AND eps.valid_to IS NULL
				AND ps.code = 'SKILL_BONUS'
				AND eps.value = s.default_skill_bonus
			)
		)`, f.SkillID)
	}
	if f.Search != "" {
		like := "%" + f.Search + "%"
		base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ?)", like, like, like)
	}
	return base
}

func mapPositionCompBoardRows(ctx context.Context, rows gdb.Result) ([]v1.PositionCompensationBoardListItem, error) {
	positionRefs, err := LookupRefs(ctx, "tbl_position", "name", "", collectColumn(rows, "position_id"))
	if err != nil {
		return nil, err
	}
	gradeRefs, err := LookupRefs(ctx, "tbl_grade", "name", "", collectColumn(rows, "grade_id"))
	if err != nil {
		return nil, err
	}
	deptRefs, err := LookupRefs(ctx, "departments", "name", "code", collectColumn(rows, "department_id"))
	if err != nil {
		return nil, err
	}
	plantRefs, err := LookupRefs(ctx, "plants", "name", "code", collectColumn(rows, "plant_id"))
	if err != nil {
		return nil, err
	}

	skillRows, err := dbkit.Model(ctx, "tbl_skill").All()
	if err != nil {
		return nil, fmt.Errorf("load skills for board: %w", err)
	}
	skillByBonus := make(map[float64]RefBrief)
	for _, sk := range skillRows {
		bonus := sk["default_skill_bonus"].Float64()
		if bonus > 0 {
			skillByBonus[bonus] = RefBrief{
				ID:   sk["id"].String(),
				Name: sk["name"].String(),
			}
		}
	}

	plantIDs := collectColumn(rows, "plant_id")
	plantCurrencies := make(map[string]string)
	if len(plantIDs) > 0 {
		currRows, err := dbkit.Model(ctx, "plant_payroll_currency_setting").
			WhereIn("plant_id", plantIDs).
			WhereNull("valid_to").
			All()
		if err == nil {
			for _, crow := range currRows {
				plantCurrencies[crow["plant_id"].String()] = crow["primary_currency"].String()
			}
		}
	}

	bonusCache := make(map[string]struct {
		skillBonus    float64
		positionBonus float64
	})

	items := make([]v1.PositionCompensationBoardListItem, 0, len(rows))
	for _, row := range rows {
		empID := row["employee_id"].String()
		validTo := row["valid_to"].String()
		isCurrent := validTo == "" || validTo == "NULL"

		var skillBonus, positionBonus float64
		if isCurrent {
			cached, ok := bonusCache[empID]
			if !ok {
				sb, pb, loadErr := loadActiveBonuses(ctx, empID)
				if loadErr != nil {
					return nil, loadErr
				}
				cached = struct {
					skillBonus    float64
					positionBonus float64
				}{skillBonus: sb, positionBonus: pb}
				bonusCache[empID] = cached
			}
			skillBonus = cached.skillBonus
			positionBonus = cached.positionBonus
		}

		pid := row["plant_id"].String()
		curr := plantCurrencies[pid]
		if curr == "" {
			curr = "USD"
		}

		var skillRef *v1.RefBrief
		if skillBonus > 0 {
			if sk, ok := skillByBonus[skillBonus]; ok {
				skillRef = toRefBrief(&sk)
			}
		}

		items = append(items, v1.PositionCompensationBoardListItem{
			ID:                       row["id"].String(),
			EmployeeID:               empID,
			EmpCode:                  row["emp_code"].String(),
			FullName:                 row["full_name"].String(),
			PreferredName:            row["preferred_name"].String(),
			EmployeeStatus:           row["employee_status"].String(),
			Department:               refOptional(deptRefs, row["department_id"].String()),
			Plant:                    refOptional(plantRefs, row["plant_id"].String()),
			ValidFrom:                row["valid_from"].String(),
			ValidTo:                  validTo,
			Position:                 refOptional(positionRefs, row["position_id"].String()),
			Grade:                    refOptional(gradeRefs, row["grade_id"].String()),
			Skill:                    skillRef,
			BasicWageMonthly:         row["basic_wage_monthly"].Float64(),
			OvertimeBasicWageMonthly: row["overtime_basic_wage_monthly"].Float64(),
			PositionBonus:            positionBonus,
			SkillBonus:               skillBonus,
			Currency:                 curr,
			ChangeReason:             row["change_reason"].String(),
			IsCurrent:                isCurrent,
		})
	}
	return items, nil
}

func resolveBoardExportField(item v1.PositionCompensationBoardListItem, col string) any {
	norm := normalizeColName(col)
	switch norm {
	case "empcode", "code", "employeecode", "លេខបុគ្គលិក", "员工编号", "工号":
		return item.EmpCode
	case "fullname", "name", "employeename", "ឈ្មោះ", "ឈ្មោះពេញ", "姓名":
		return item.FullName
	case "employeestatus", "status", "ស្ថានភាព", "状态":
		return item.EmployeeStatus
	case "department", "dept", "ផ្នែក", "部门":
		return refName(item.Department)
	case "plant", "factory", "រោងចក្រ", "工厂", "厂区":
		return refName(item.Plant)
	case "position", "jobtitle", "តួនាទី", "职位":
		return refName(item.Position)
	case "grade", "កម្រិត", "职级":
		return refName(item.Grade)
	case "skill", "ជំនាញ", "技能":
		return refName(item.Skill)
	case "validfrom", "effectivefrom", "ថ្ងៃចូលធ្វើការតួនាទី", "生效日期":
		return item.ValidFrom
	case "validto", "effectiveto", "ថ្ងៃបញ្ចប់", "失效日期":
		if item.IsCurrent {
			return ""
		}
		return item.ValidTo
	case "basicwage", "basicwagemonthly", "salary", "ប្រាក់ឈ្នួលគោល", "基本工资":
		return item.BasicWageMonthly
	case "overtimewage", "overtimebasicwagemonthly", "ប្រាក់ថែមម៉ោងគោល", "加班基数":
		return item.OvertimeBasicWageMonthly
	case "positionbonus", "posbonus", "ប្រាក់បន្ថែមតួនាទី", "岗位奖金":
		return item.PositionBonus
	case "skillbonus", "ប្រាក់បន្ថែមជំនាញ", "技能奖金":
		return item.SkillBonus
	case "currency", "រូបិយប័ណ្ណ", "币种":
		return item.Currency
	case "changereason", "reason", "មូលហេតុ", "变更原因":
		return item.ChangeReason
	default:
		return ""
	}
}
