package workforce

import (
	"context"
	"fmt"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

var positionHistoryRefSpecs = []refSpec{
	{"plant_id", "plants", "name", "code"},
	{"department_id", "departments", "name", "code"},
	{"line_id", "production_lines", "name", "code"},
	{"shift_id", "tbl_shift", "name", "code"},
	{"grade_id", "tbl_grade", "name", ""},
	{"position_id", "tbl_position", "name", ""},
}

func (s *positionCompensationService) PositionList(ctx context.Context, req *v1.PositionHistoryListReq) (*v1.PositionHistoryListRes, error) {
	var items []v1.PositionHistoryItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		// Order the still-open row (valid_to IS NULL) first regardless of valid_from: a same-day
		// change closes the previous row and opens a new one with an identical valid_from date, and
		// OrderDesc("valid_from") alone leaves their relative order undefined on a tie — the caller
		// (frontend CompensationHistoryTab) relies on index 0 being the current row.
		rows, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "position_history"), "employee_id").
			Where("employee_id", req.ID).
			Order("valid_to IS NULL DESC, valid_from DESC").
			All()
		if err != nil {
			return fmt.Errorf("position history: %w", err)
		}

		refsByColumn := make(map[string]map[string]RefBrief, len(positionHistoryRefSpecs))
		for _, spec := range positionHistoryRefSpecs {
			ids := make([]string, 0, len(rows))
			for _, row := range rows {
				ids = append(ids, row[spec.column].String())
			}
			refs, err := LookupRefs(ctx, spec.table, spec.nameCol, spec.codeCol, ids)
			if err != nil {
				return err
			}
			refsByColumn[spec.column] = refs
		}

		reportsToIDs := make([]string, 0, len(rows))
		plantIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			reportsToIDs = append(reportsToIDs, row["reports_to_id"].String())
			if pid := row["plant_id"].String(); pid != "" {
				plantIDs = append(plantIDs, pid)
			}
		}
		reportsToRefs, err := LookupRefs(ctx, "employees", "full_name", "emp_code", reportsToIDs)
		if err != nil {
			return err
		}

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

		activeSkillBonus, activePositionBonus, _ := loadActiveBonuses(ctx, req.ID)

		for _, row := range rows {
			pid := row["plant_id"].String()
			curr := plantCurrencies[pid]
			if curr == "" {
				curr = "USD"
			}

			isCurrent := row["valid_to"].String() == "" || row["valid_to"].String() == "NULL"
			itemPosBonus := 0.0
			itemSkillBonus := 0.0
			if isCurrent {
				itemPosBonus = activePositionBonus
				itemSkillBonus = activeSkillBonus
			}

			items = append(items, v1.PositionHistoryItem{
				ID:                       row["id"].String(),
				ValidFrom:                row["valid_from"].String(),
				ValidTo:                  row["valid_to"].String(),
				Plant:                    refFor(refsByColumn, "plant_id", row["plant_id"].String()),
				Department:               refFor(refsByColumn, "department_id", row["department_id"].String()),
				Line:                     refFor(refsByColumn, "line_id", row["line_id"].String()),
				Shift:                    refFor(refsByColumn, "shift_id", row["shift_id"].String()),
				Grade:                    refFor(refsByColumn, "grade_id", row["grade_id"].String()),
				Position:                 refFor(refsByColumn, "position_id", row["position_id"].String()),
				ReportsTo:                refOptional(reportsToRefs, row["reports_to_id"].String()),
				BasicWageMonthly:         row["basic_wage_monthly"].Float64(),
				OvertimeBasicWageMonthly: row["overtime_basic_wage_monthly"].Float64(),
				PositionBonus:            itemPosBonus,
				SkillBonus:               itemSkillBonus,
				Currency:                 curr,
				ChangeReason:             row["change_reason"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.PositionHistoryListRes{Data: items}, nil
}

// loadActiveBonuses returns an employee's currently-active position/skill bonus, sourced from
// tbl_employee_payment_setting (the row with valid_to IS NULL for each SKILL_BONUS/POSITION_BONUS
// payment setting code) — shared by PositionList and EmployeeDetail so both surface the same
// "current" bonus value instead of drifting apart.
func loadActiveBonuses(ctx context.Context, employeeID string) (skillBonus, positionBonus float64, err error) {
	rows, err := dbkit.Model(ctx, "tbl_employee_payment_setting").
		Fields("tbl_employee_payment_setting.value", "tbl_payment_setting.code").
		LeftJoin("tbl_payment_setting", "tbl_payment_setting.id = tbl_employee_payment_setting.payment_setting_id").
		Where("tbl_employee_payment_setting.employee_id", employeeID).
		WhereNull("tbl_employee_payment_setting.valid_to").
		All()
	if err != nil {
		return 0, 0, err
	}
	for _, r := range rows {
		switch r["code"].String() {
		case "SKILL_BONUS":
			skillBonus = r["value"].Float64()
		case "POSITION_BONUS":
			positionBonus = r["value"].Float64()
		}
	}
	return skillBonus, positionBonus, nil
}

func refOptional(refs map[string]RefBrief, id string) *v1.RefBrief {
	if id == "" {
		return nil
	}
	if r, ok := refs[id]; ok {
		return toRefBrief(&r)
	}
	return nil
}

func (s *positionCompensationService) PositionCreate(ctx context.Context, req *v1.PositionHistoryCreateReq) (*v1.PositionHistoryCreateRes, error) {
	var newID string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}
		if err := ValidateWageCeiling(ctx, req.BasicWageMonthly); err != nil {
			return apierr.Validation(err.Error())
		}

		basicWage, overtimeWage := req.BasicWageMonthly, req.OvertimeBasicWageMonthly
		if err := ApplyPositionChange(ctx, PositionChangeInput{
			EmployeeID:               req.ID,
			ValidFrom:                parseDateOrNow(req.ValidFrom),
			PlantID:                  req.PlantID,
			DepartmentID:             req.DepartmentID,
			LineID:                   req.LineID,
			ShiftID:                  req.ShiftID,
			GradeID:                  req.GradeID,
			PositionID:               req.PositionID,
			SkillID:                  req.SkillID,
			ReportsToID:              req.ReportsToID,
			BasicWageMonthly:         &basicWage,
			OvertimeBasicWageMonthly: &overtimeWage,
			PositionBonus:            req.PositionBonus,
			SkillBonus:               req.SkillBonus,
			ChangeReason:             req.ChangeReason,
		}); err != nil {
			return apierr.Validation(err.Error())
		}

		id, err := dbkit.Model(ctx, "position_history").
			Where("employee_id", req.ID).
			WhereNull("valid_to").
			Value("id")
		if err != nil {
			return err
		}
		newID = id.String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.PositionHistoryCreateRes{ID: newID}, nil
}
