package workforce

import (
	"context"
	"fmt"
	"strings"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

func (s *positionCompensationService) JobHistoryList(ctx context.Context, req *v1.JobHistoryListReq) (*v1.JobHistoryListRes, error) {
	var items []v1.JobHistoryItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		rows, err := dbkit.Model(ctx, "tbl_employee_job_history").Where("employee_id", req.ID).All()
		if err != nil {
			return fmt.Errorf("job history: %w", err)
		}
		positionIDs, skillIDs := make([]string, 0, len(rows)), make([]string, 0, len(rows))
		for _, row := range rows {
			positionIDs = append(positionIDs, row["position_id"].String())
			skillIDs = append(skillIDs, row["skill_id"].String())
		}
		positionRefs, err := LookupRefs(ctx, "tbl_position", "name", "", positionIDs)
		if err != nil {
			return err
		}
		skillRefs, err := LookupRefs(ctx, "tbl_skill", "name", "", skillIDs)
		if err != nil {
			return err
		}
		for _, row := range rows {
			items = append(items, v1.JobHistoryItem{
				ID:             row["id"].String(),
				CompanyName:    row["company_name"].String(),
				EmploymentYear: row["employment_year"].String(),
				Position:       refOptional(positionRefs, row["position_id"].String()),
				Skill:          refOptional(skillRefs, row["skill_id"].String()),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.JobHistoryListRes{Data: items}, nil
}

func (s *positionCompensationService) JobHistoryCreate(ctx context.Context, req *v1.JobHistoryCreateReq) (*v1.JobHistoryCreateRes, error) {
	id := uuid.NewString()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		_, err := dbkit.Model(ctx, "tbl_employee_job_history").Data(g.Map{
			"id":              id,
			"employee_id":     req.ID,
			"company_name":    req.CompanyName,
			"employment_year": nullableString(req.EmploymentYear),
			"position_id":     nullableString(req.PositionID),
			"skill_id":        nullableString(req.SkillID),
			"tenant_id":       reqctx.TenantID(ctx),
		}).Insert()
		if err != nil {
			return fmt.Errorf("add job history: %w", err)
		}
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionUpdate,
			fmt.Sprintf("job history added: id=%s company=%s", id, req.CompanyName))
	})
	if err != nil {
		return nil, err
	}
	return &v1.JobHistoryCreateRes{ID: id}, nil
}

func (s *positionCompensationService) JobHistoryPatch(ctx context.Context, req *v1.JobHistoryPatchReq) (*v1.JobHistoryPatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		before, err := dbkit.Model(ctx, "tbl_employee_job_history").
			Where("id", req.JobHistoryID).Where("employee_id", req.ID).One()
		if err != nil {
			return fmt.Errorf("job history patch: load current: %w", err)
		}
		if before.IsEmpty() {
			return apierr.NotFound("job history entry not found")
		}

		patch := g.Map{}
		newValues := map[string]any{}
		if req.CompanyName != nil {
			patch["company_name"] = *req.CompanyName
			newValues["job_history.company_name"] = *req.CompanyName
		}
		if req.EmploymentYear != nil {
			patch["employment_year"] = *req.EmploymentYear
			newValues["job_history.employment_year"] = *req.EmploymentYear
		}
		if len(patch) == 0 {
			return apierr.Validation("no fields to update")
		}
		if _, err := dbkit.Model(ctx, "tbl_employee_job_history").
			Where("id", req.JobHistoryID).Where("employee_id", req.ID).Data(patch).Update(); err != nil {
			return err
		}

		oldValues := map[string]any{}
		for auditField := range newValues {
			col := strings.TrimPrefix(auditField, "job_history.")
			oldValues[auditField] = before[col].String()
		}
		return audit.DiffAndLog(ctx, req.ID, oldValues, newValues, "job_history_id="+req.JobHistoryID)
	})
	if err != nil {
		return nil, err
	}
	return &v1.JobHistoryPatchRes{ID: req.JobHistoryID}, nil
}

func (s *positionCompensationService) JobHistoryDelete(ctx context.Context, req *v1.JobHistoryDeleteReq) (*v1.JobHistoryDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		before, err := dbkit.Model(ctx, "tbl_employee_job_history").
			Where("id", req.JobHistoryID).Where("employee_id", req.ID).One()
		if err != nil {
			return fmt.Errorf("job history delete: load current: %w", err)
		}
		if before.IsEmpty() {
			return apierr.NotFound("job history entry not found")
		}
		if _, err := dbkit.Model(ctx, "tbl_employee_job_history").
			Where("id", req.JobHistoryID).Where("employee_id", req.ID).Delete(); err != nil {
			return err
		}
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionUpdate,
			fmt.Sprintf("job history removed: id=%s company=%s", req.JobHistoryID, before["company_name"].String()))
	})
	if err != nil {
		return nil, err
	}
	return &v1.JobHistoryDeleteRes{}, nil
}

func (s *positionCompensationService) PositionDropdownList(ctx context.Context, req *v1.PositionListReq) (*v1.PositionListRes, error) {
	out := []v1.PositionItem{}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_position").
			Fields("id", "name", "other_name", "default_position_bonus", "evaluation_score_standard", "display_order_no").
			OrderAsc("display_order_no").OrderAsc("name").All()
		if err != nil {
			return fmt.Errorf("tbl_position list: %w", err)
		}
		for _, row := range rows {
			out = append(out, v1.PositionItem{
				ID:                      row["id"].String(),
				Name:                    row["name"].String(),
				OtherName:               row["other_name"].String(),
				DefaultPositionBonus:    row["default_position_bonus"].Float64(),
				EvaluationScoreStandard: row["evaluation_score_standard"].Float64(),
				DisplayOrderNo:          row["display_order_no"].Int(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.PositionListRes{Data: out}, nil
}

func (s *positionCompensationService) SkillList(ctx context.Context, req *v1.SkillListReq) (*v1.SkillListRes, error) {
	out := []v1.SkillItem{}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_skill").
			Fields("id", "name", "other_name", "default_skill_bonus", "display_order_no").
			OrderAsc("display_order_no").OrderAsc("name").All()
		if err != nil {
			return fmt.Errorf("tbl_skill list: %w", err)
		}
		for _, row := range rows {
			out = append(out, v1.SkillItem{
				ID:                row["id"].String(),
				Name:              row["name"].String(),
				OtherName:         row["other_name"].String(),
				DefaultSkillBonus: row["default_skill_bonus"].Float64(),
				DisplayOrderNo:    row["display_order_no"].Int(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.SkillListRes{Data: out}, nil
}

// GradeList used to go through the generic listRefBriefs helper ({id, name} only), which meant
// point (the grade's existing ranking weight) and other_name were never returned even though
// GradeCreate/GradePatch already accept them — now has its own query, matching SkillList's shape,
// so the frontend catalog table can actually show the fields it lets you set.
func (s *positionCompensationService) GradeList(ctx context.Context, req *v1.GradeListReq) (*v1.GradeListRes, error) {
	out := []v1.GradeItem{}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_grade").
			Fields("id", "name", "other_name", "point", "default_basic_wage_monthly", "default_overtime_wage_per_hour", "display_order_no").
			OrderAsc("display_order_no").OrderAsc("name").All()
		if err != nil {
			return fmt.Errorf("tbl_grade list: %w", err)
		}
		for _, row := range rows {
			out = append(out, v1.GradeItem{
				ID:                         row["id"].String(),
				Name:                       row["name"].String(),
				OtherName:                  row["other_name"].String(),
				Point:                      row["point"].Int(),
				DefaultBasicWageMonthly:    row["default_basic_wage_monthly"].Float64(),
				DefaultOvertimeWagePerHour: row["default_overtime_wage_per_hour"].Float64(),
				DisplayOrderNo:             row["display_order_no"].Int(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.GradeListRes{Data: out}, nil
}

func (s *positionCompensationService) PositionMasterCreate(ctx context.Context, req *v1.PositionMasterCreateReq) (*v1.PositionMasterCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	posID := uuid.NewString()
	_, err := dbkit.Model(ctx, "tbl_position").Data(g.Map{
		"id":                        posID,
		"tenant_id":                 tenantID,
		"name":                      req.Name,
		"other_name":                nullableString(req.OtherName),
		"default_position_bonus":    req.DefaultPositionBonus,
		"evaluation_score_standard": req.EvaluationScoreStandard,
		"display_order_no":          req.DisplayOrderNo,
	}).Insert()
	if err != nil {
		return nil, fmt.Errorf("create position: %w", err)
	}
	return &v1.PositionMasterCreateRes{ID: posID}, nil
}

func (s *positionCompensationService) PositionMasterPatch(ctx context.Context, req *v1.PositionMasterPatchReq) (*v1.PositionMasterPatchRes, error) {
	tenantID := reqctx.TenantID(ctx)
	data := g.Map{}
	if req.Name != nil {
		data["name"] = *req.Name
	}
	if req.OtherName != nil {
		data["other_name"] = nullableString(*req.OtherName)
	}
	if req.DefaultPositionBonus != nil {
		data["default_position_bonus"] = *req.DefaultPositionBonus
	}
	if req.EvaluationScoreStandard != nil {
		data["evaluation_score_standard"] = *req.EvaluationScoreStandard
	}
	if req.DisplayOrderNo != nil {
		data["display_order_no"] = *req.DisplayOrderNo
	}

	_, err := dbkit.Model(ctx, "tbl_position").Where("id", req.ID).Where("tenant_id", tenantID).Data(data).Update()
	if err != nil {
		return nil, fmt.Errorf("update position: %w", err)
	}
	return &v1.PositionMasterPatchRes{ID: req.ID}, nil
}

func (s *positionCompensationService) PositionMasterDelete(ctx context.Context, req *v1.PositionMasterDeleteReq) (*v1.PositionMasterDeleteRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if err := CheckMasterDependencies(ctx, req.ID, []DependencyCheckSpec{
		{Table: "employees", FKColumn: "position_id", Label: "employee", FilterArchived: true},
		{Table: "position_history", FKColumn: "position_id", Label: "position history record", FilterArchived: false},
	}); err != nil {
		return nil, err
	}
	_, err := dbkit.Model(ctx, "tbl_position").Where("id", req.ID).Where("tenant_id", tenantID).Delete()
	if err != nil {
		return nil, fmt.Errorf("delete position: %w", err)
	}
	return &v1.PositionMasterDeleteRes{ID: req.ID}, nil
}

func (s *positionCompensationService) SkillCreate(ctx context.Context, req *v1.SkillCreateReq) (*v1.SkillCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	skillID := uuid.NewString()
	_, err := dbkit.Model(ctx, "tbl_skill").Data(g.Map{
		"id":                  skillID,
		"tenant_id":           tenantID,
		"name":                req.Name,
		"other_name":          nullableString(req.OtherName),
		"default_skill_bonus": req.DefaultSkillBonus,
		"display_order_no":    req.DisplayOrderNo,
	}).Insert()
	if err != nil {
		return nil, fmt.Errorf("create skill: %w", err)
	}
	return &v1.SkillCreateRes{ID: skillID}, nil
}

func (s *positionCompensationService) SkillPatch(ctx context.Context, req *v1.SkillPatchReq) (*v1.SkillPatchRes, error) {
	tenantID := reqctx.TenantID(ctx)
	data := g.Map{}
	if req.Name != nil {
		data["name"] = *req.Name
	}
	if req.OtherName != nil {
		data["other_name"] = nullableString(*req.OtherName)
	}
	if req.DefaultSkillBonus != nil {
		data["default_skill_bonus"] = *req.DefaultSkillBonus
	}
	if req.DisplayOrderNo != nil {
		data["display_order_no"] = *req.DisplayOrderNo
	}

	_, err := dbkit.Model(ctx, "tbl_skill").Where("id", req.ID).Where("tenant_id", tenantID).Data(data).Update()
	if err != nil {
		return nil, fmt.Errorf("update skill: %w", err)
	}
	return &v1.SkillPatchRes{ID: req.ID}, nil
}

func (s *positionCompensationService) SkillDelete(ctx context.Context, req *v1.SkillDeleteReq) (*v1.SkillDeleteRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if err := CheckMasterDependencies(ctx, req.ID, []DependencyCheckSpec{
		{Table: "tbl_position_skill", FKColumn: "skill_id", Label: "position skill mapping", FilterArchived: false},
		{Table: "tbl_employee_skill", FKColumn: "skill_id", Label: "employee skill assignment", FilterArchived: false},
	}); err != nil {
		return nil, err
	}
	_, err := dbkit.Model(ctx, "tbl_skill").Where("id", req.ID).Where("tenant_id", tenantID).Delete()
	if err != nil {
		return nil, fmt.Errorf("delete skill: %w", err)
	}
	return &v1.SkillDeleteRes{ID: req.ID}, nil
}

func (s *positionCompensationService) GradeCreate(ctx context.Context, req *v1.GradeCreateReq) (*v1.GradeCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	gradeID := uuid.NewString()
	_, err := dbkit.Model(ctx, "tbl_grade").Data(g.Map{
		"id":                             gradeID,
		"tenant_id":                      tenantID,
		"name":                           req.Name,
		"other_name":                     nullableString(req.OtherName),
		"point":                          req.Point,
		"default_basic_wage_monthly":     req.DefaultBasicWageMonthly,
		"default_overtime_wage_per_hour": req.DefaultOvertimeWagePerHour,
		"display_order_no":               req.DisplayOrderNo,
	}).Insert()
	if err != nil {
		return nil, fmt.Errorf("create grade: %w", err)
	}
	return &v1.GradeCreateRes{ID: gradeID}, nil
}

func (s *positionCompensationService) GradePatch(ctx context.Context, req *v1.GradePatchReq) (*v1.GradePatchRes, error) {
	tenantID := reqctx.TenantID(ctx)
	data := g.Map{}
	if req.Name != nil {
		data["name"] = *req.Name
	}
	if req.OtherName != nil {
		data["other_name"] = nullableString(*req.OtherName)
	}
	if req.Point != nil {
		data["point"] = *req.Point
	}
	if req.DefaultBasicWageMonthly != nil {
		data["default_basic_wage_monthly"] = *req.DefaultBasicWageMonthly
	}
	if req.DefaultOvertimeWagePerHour != nil {
		data["default_overtime_wage_per_hour"] = *req.DefaultOvertimeWagePerHour
	}
	if req.DisplayOrderNo != nil {
		data["display_order_no"] = *req.DisplayOrderNo
	}

	_, err := dbkit.Model(ctx, "tbl_grade").Where("id", req.ID).Where("tenant_id", tenantID).Data(data).Update()
	if err != nil {
		return nil, fmt.Errorf("update grade: %w", err)
	}
	return &v1.GradePatchRes{ID: req.ID}, nil
}

func (s *positionCompensationService) GradeDelete(ctx context.Context, req *v1.GradeDeleteReq) (*v1.GradeDeleteRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if err := CheckMasterDependencies(ctx, req.ID, []DependencyCheckSpec{
		{Table: "employees", FKColumn: "grade_id", Label: "employee", FilterArchived: true},
		{Table: "position_history", FKColumn: "grade_id", Label: "position history record", FilterArchived: false},
	}); err != nil {
		return nil, err
	}
	_, err := dbkit.Model(ctx, "tbl_grade").Where("id", req.ID).Where("tenant_id", tenantID).Delete()
	if err != nil {
		return nil, fmt.Errorf("delete grade: %w", err)
	}
	return &v1.GradeDeleteRes{ID: req.ID}, nil
}
