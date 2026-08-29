package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/notify"
	"github.com/factoryhrms/hrms-backend/internal/outbox"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// position_history.change_reason values (§3.3, §5.3). A pure wage adjustment uses
// ChangeReasonWageAdjustment and leaves every non-wage field the same as the row it closes —
// callers build PositionChangeInput by copying the closed row's snapshot and only overwriting the
// wage fields, so "wage adjustment" and "promotion" are the same code path with different inputs,
// per §5.3's note that position_history is also the wage history.
const (
	ChangeReasonPromotion          = "PROMOTION"
	ChangeReasonTransfer           = "TRANSFER"
	ChangeReasonRestructure        = "RESTRUCTURE"
	ChangeReasonProbationConfirmed = "PROBATION_CONFIRMED"
	ChangeReasonWageAdjustment     = "WAGE_ADJUSTMENT"
)

// MaxBackdateDays is §5.3's backdating limit: a change_date more than this many days in the past
// is rejected unless the acting role is SYSTEM_ADMIN.
const MaxBackdateDays = 90

// PositionChangeInput is one effective-dated snapshot: what the employee's position/wage looks
// like starting ValidFrom. Zero-value optional fields (LineID, ShiftID, GradeID, PositionID,
// ReportsToID) are stored as SQL NULL, not the empty string.
type PositionChangeInput struct {
	EmployeeID               string
	ValidFrom                time.Time
	PlantID                  string
	DepartmentID             string
	LineID                   string
	ShiftID                  string
	GradeID                  string
	PositionID               string
	SkillID                  string
	ReportsToID              string
	BasicWageMonthly         *float64
	OvertimeBasicWageMonthly *float64
	PositionBonus            *float64
	SkillBonus               *float64
	ChangeReason             string
}

// ApplyPositionChange is the shared effective-dating primitive (§5.3): close the employee's
// current open position_history row (valid_to = ValidFrom - 1 day), insert the new one, mirror the
// new snapshot onto employees' denormalized current-assignment columns, audit it, publish
// EMPLOYEE_POSITION_CHANGED, and — if line_id actually changed — trigger emp_code regeneration
// (empcode_regen.go), all inside the caller's transaction.
func ApplyPositionChange(ctx context.Context, in PositionChangeInput) error {
	if in.ChangeReason == "" {
		return fmt.Errorf("effectivedating: change_reason is required")
	}
	if in.ValidFrom.Before(time.Now().AddDate(0, 0, -MaxBackdateDays)) && reqctx.Role(ctx) != consts.RoleSystemAdmin {
		return fmt.Errorf("effectivedating: change_date more than %d days in the past requires SYSTEM_ADMIN", MaxBackdateDays)
	}

	previous, err := dbkit.Model(ctx, "position_history").
		Where("employee_id", in.EmployeeID).
		WhereNull("valid_to").
		OrderDesc("valid_from").
		One()
	if err != nil {
		return fmt.Errorf("effectivedating: load current position_history row: %w", err)
	}

	var previousLineID, previousDepartmentID, previousGradeID string
	closeDate := in.ValidFrom.AddDate(0, 0, -1)
	if !previous.IsEmpty() {
		previousLineID = previous["line_id"].String()
		previousDepartmentID = previous["department_id"].String()
		previousGradeID = previous["grade_id"].String()
		if _, err := dbkit.Model(ctx, "position_history").
			Where("id", previous["id"].String()).
			Data(g.Map{"valid_to": closeDate}).
			Update(); err != nil {
			return fmt.Errorf("effectivedating: close previous row: %w", err)
		}
	}

	insertData := g.Map{
		"employee_id":   in.EmployeeID,
		"valid_from":    in.ValidFrom,
		"plant_id":      in.PlantID,
		"department_id": in.DepartmentID,
		"line_id":       nullableString(in.LineID),
		"shift_id":      nullableString(in.ShiftID),
		"grade_id":      nullableString(in.GradeID),
		"position_id":   nullableString(in.PositionID),
		"reports_to_id": nullableString(in.ReportsToID),
		"change_reason": in.ChangeReason,
		"created_by":    reqctx.UserID(ctx),
		"tenant_id":     reqctx.TenantID(ctx),
	}
	if in.BasicWageMonthly != nil {
		insertData["basic_wage_monthly"] = *in.BasicWageMonthly
	}
	if in.OvertimeBasicWageMonthly != nil {
		insertData["overtime_basic_wage_monthly"] = *in.OvertimeBasicWageMonthly
	}
	if _, err := dbkit.Model(ctx, "position_history").Data(insertData).Insert(); err != nil {
		return fmt.Errorf("effectivedating: insert new row: %w", err)
	}

	employeeUpdate := g.Map{
		"position_id":   nullableString(in.PositionID),
		"plant_id":      in.PlantID,
		"department_id": in.DepartmentID,
		"line_id":       nullableString(in.LineID),
		"shift_id":      nullableString(in.ShiftID),
		"grade_id":      nullableString(in.GradeID),
		"reports_to_id": nullableString(in.ReportsToID),
		"updated_by":    reqctx.UserID(ctx),
	}
	if in.BasicWageMonthly != nil {
		employeeUpdate["basic_wage_monthly"] = *in.BasicWageMonthly
	}
	if in.OvertimeBasicWageMonthly != nil {
		employeeUpdate["overtime_basic_wage_monthly"] = *in.OvertimeBasicWageMonthly
	}
	if _, err := dbkit.Model(ctx, "employees").Where("id", in.EmployeeID).Data(employeeUpdate).Update(); err != nil {
		return fmt.Errorf("effectivedating: sync employees row: %w", err)
	}

	// Sync SKILL_BONUS and POSITION_BONUS if specified
	if in.SkillBonus != nil {
		skillSettingRow, err := dbkit.Model(ctx, "tbl_payment_setting").
			Where("code", "SKILL_BONUS").
			One()
		if err != nil || skillSettingRow.IsEmpty() {
			return fmt.Errorf("effectivedating: SKILL_BONUS master setting missing: %w", err)
		}
		settingID := skillSettingRow["id"].String()
		if _, err := dbkit.Model(ctx, "tbl_employee_payment_setting").
			Where("employee_id", in.EmployeeID).
			Where("payment_setting_id", settingID).
			WhereNull("valid_to").
			Data(g.Map{"valid_to": closeDate}).
			Update(); err != nil {
			return fmt.Errorf("effectivedating: close previous skill bonus row: %w", err)
		}

		if _, err := dbkit.Model(ctx, "tbl_employee_payment_setting").
			Data(g.Map{
				"employee_id":        in.EmployeeID,
				"payment_setting_id": settingID,
				"value":              *in.SkillBonus,
				"valid_from":         in.ValidFrom,
				"change_reason":      in.ChangeReason,
				"created_by":         reqctx.UserID(ctx),
				"tenant_id":          reqctx.TenantID(ctx),
			}).Insert(); err != nil {
			return fmt.Errorf("effectivedating: insert new skill bonus row: %w", err)
		}
	}

	if in.PositionBonus != nil {
		posSettingRow, err := dbkit.Model(ctx, "tbl_payment_setting").
			Where("code", "POSITION_BONUS").
			One()
		if err != nil || posSettingRow.IsEmpty() {
			return fmt.Errorf("effectivedating: POSITION_BONUS master setting missing: %w", err)
		}
		settingID := posSettingRow["id"].String()
		if _, err := dbkit.Model(ctx, "tbl_employee_payment_setting").
			Where("employee_id", in.EmployeeID).
			Where("payment_setting_id", settingID).
			WhereNull("valid_to").
			Data(g.Map{"valid_to": closeDate}).
			Update(); err != nil {
			return fmt.Errorf("effectivedating: close previous position bonus row: %w", err)
		}

		if _, err := dbkit.Model(ctx, "tbl_employee_payment_setting").
			Data(g.Map{
				"employee_id":        in.EmployeeID,
				"payment_setting_id": settingID,
				"value":              *in.PositionBonus,
				"valid_from":         in.ValidFrom,
				"change_reason":      in.ChangeReason,
				"created_by":         reqctx.UserID(ctx),
				"tenant_id":          reqctx.TenantID(ctx),
			}).Insert(); err != nil {
			return fmt.Errorf("effectivedating: insert new position bonus row: %w", err)
		}
	}

	if err := audit.LogFieldChange(ctx, in.EmployeeID, consts.AuditActionUpdate, "position_history",
		nil, in.ChangeReason, in.ChangeReason); err != nil {
		return err
	}

	if err := outbox.Publish(ctx, consts.EventEmployeePositionChanged, in.EmployeeID, g.Map{
		"employee_id":    in.EmployeeID,
		"old_dept_id":    previousDepartmentID,
		"new_dept_id":    in.DepartmentID,
		"old_grade_id":   previousGradeID,
		"new_grade_id":   in.GradeID,
		"effective_date": in.ValidFrom.Format("2006-01-02"),
		"change_reason":  in.ChangeReason,
		"plant_id":       in.PlantID,
		"line_id":        in.LineID,
		"position_id":    in.PositionID,
	}); err != nil {
		return err
	}

	if err := notify.Dispatch(ctx, consts.EventEmployeePositionChanged, "Position/department changed",
		"reason: "+in.ChangeReason, in.EmployeeID); err != nil {
		return err
	}

	if in.ChangeReason != "INITIAL_HIRE" && in.PlantID != "" {
		plantType := consts.PlantNotificationPositionCompensationChanged
		title := "Position or compensation changed"
		if in.ChangeReason == ChangeReasonTransfer {
			plantType = consts.PlantNotificationEmployeeTransferred
			title = "Employee transferred"
		}
		if err := notify.DispatchPlant(ctx, in.PlantID, plantType,
			title, "reason: "+in.ChangeReason, in.EmployeeID); err != nil {
			return err
		}
	}

	// Only an actual transfer (a previous row existed with a *different* line) should regenerate
	// the code — an employee's very first position_history row (no previous row at all) is an
	// initial assignment, not a transfer, even though it also "sets" line_id for the first time.
	if !previous.IsEmpty() && in.LineID != "" && in.LineID != previousLineID {
		if _, err := RegenerateOnLineTransfer(ctx, in.EmployeeID, in.LineID); err != nil {
			return err
		}
	}

	return nil
}
