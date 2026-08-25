package workforce

import (
	"context"
	"fmt"
	"time"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/tenantsettings"
)

// ValidateWageCeiling enforces profile_setting.max_basic_wage_monthly (§3.16, §5): a wage above the
// ceiling is rejected outright, never silently clamped down to the ceiling — clamping would
// silently change what a caller asked to pay someone, which is a worse failure mode than an error.
func ValidateWageCeiling(ctx context.Context, wage float64) error {
	settings, err := tenantsettings.Load(ctx)
	if err != nil {
		return fmt.Errorf("wage ceiling: %w", err)
	}
	if wage > settings.MaxBasicWageMonthly {
		return fmt.Errorf("wage %.2f exceeds tenant wage ceiling %.2f", wage, settings.MaxBasicWageMonthly)
	}
	return nil
}

// addMonthsClamped adds months to t, clamping the day-of-month to the target month's last day
// instead of letting it overflow into the following month the way time.Time.AddDate does (e.g.
// naively adding 1 month to Jan 31 overflows to Mar 3, since February has no 31st — this instead
// lands on Feb 28/29).
func addMonthsClamped(t time.Time, months int) time.Time {
	year, month, day := t.Date()
	total := int(month) - 1 + months
	targetYear := year + total/12
	targetMonth := total % 12
	if targetMonth < 0 {
		targetMonth += 12
		targetYear--
	}
	lastDay := lastDayOfMonth(time.Date(targetYear, time.Month(targetMonth+1), 1, 0, 0, 0, 0, t.Location())).Day()
	if day > lastDay {
		day = lastDay
	}
	return time.Date(targetYear, time.Month(targetMonth+1), day, 0, 0, 0, 0, t.Location())
}

func lastDayOfMonth(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month()+1, 0, 0, 0, 0, 0, t.Location())
}

// DeriveContractEndDate implements profile_setting.contract_end_pattern's three patterns (§3.16)
// for tbl_employee_contract.contract_to. The DDL/module doc name the three patterns but don't spell
// out their exact rounding rule beyond contract_end_day_threshold's existence — this is this
// module's interpretation (flagged the way docs/DECISIONS.md flags its own judgment calls, since a
// different intended rounding rule would need correcting here):
//
//   - NORMAL: contractFrom + durationMonths, day-of-month clamped to the target month's length
//     (addMonthsClamped) rather than overflowing into the next month.
//   - ROUND_DOWN_MONTH_END: like NORMAL, but the result always lands on the last day of its month
//     — contracts always end on a month boundary, never mid-month.
//   - DAY_THRESHOLD_SPLIT: if contractFrom started on or before contract_end_day_threshold, the
//     contract's duration counts from the start of that month (rounds down to the earlier
//     month-end); if it started after the threshold, duration counts as if it started the
//     following month (rounds up to the later month-end). Common in SEA labor-law contract-length
//     conventions for handling a mid-month start date.
func DeriveContractEndDate(ctx context.Context, contractFrom time.Time, durationMonths int) (time.Time, error) {
	settings, err := tenantsettings.Load(ctx)
	if err != nil {
		return time.Time{}, fmt.Errorf("contract end date: %w", err)
	}

	switch settings.ContractEndPattern {
	case "NORMAL":
		return addMonthsClamped(contractFrom, durationMonths), nil
	case "ROUND_DOWN_MONTH_END":
		return lastDayOfMonth(addMonthsClamped(contractFrom, durationMonths)), nil
	case "DAY_THRESHOLD_SPLIT":
		effectiveMonths := durationMonths
		if contractFrom.Day() > settings.ContractEndDayThreshold {
			effectiveMonths++
		}
		return lastDayOfMonth(addMonthsClamped(contractFrom, effectiveMonths)), nil
	default:
		return time.Time{}, fmt.Errorf("contract end date: unknown contract_end_pattern %q", settings.ContractEndPattern)
	}
}

// MaybeAutoPromoteWage implements profile_setting's
// auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly toggle: if
// enabled, a contract change also writes a WAGE_ADJUSTMENT position_history row using the new
// contract's default_basic_wage_monthly — through ApplyPositionChange, the same effective-dating
// primitive every other wage change uses (§5.3's note that position_history is the wage history).
// A no-op (nil error) if the toggle is off, or the new contract has no default_basic_wage_monthly
// set (e.g. PERMANENT contracts, which are individually negotiated rather than templated).
func MaybeAutoPromoteWage(ctx context.Context, employeeID, employmentContractID string, effectiveFrom time.Time) error {
	settings, err := tenantsettings.Load(ctx)
	if err != nil {
		return fmt.Errorf("auto-promote wage: %w", err)
	}
	if !settings.AutoPromoteBasicWageOnContract {
		return nil
	}

	defaultWage, err := dbkit.Model(ctx, "tbl_employment_contract").
		Where("id", employmentContractID).
		Value("default_basic_wage_monthly")
	if err != nil {
		return fmt.Errorf("auto-promote wage: load contract default wage: %w", err)
	}
	if defaultWage.IsEmpty() {
		return nil
	}
	wage := defaultWage.Float64()

	if err := ValidateWageCeiling(ctx, wage); err != nil {
		return fmt.Errorf("auto-promote wage: %w", err)
	}

	current, err := dbkit.Model(ctx, "position_history").
		Where("employee_id", employeeID).
		WhereNull("valid_to").
		OrderDesc("valid_from").
		One()
	if err != nil {
		return fmt.Errorf("auto-promote wage: load current position: %w", err)
	}
	if current.IsEmpty() {
		return fmt.Errorf("auto-promote wage: employee %s has no open position_history row", employeeID)
	}

	return ApplyPositionChange(ctx, PositionChangeInput{
		EmployeeID:       employeeID,
		ValidFrom:        effectiveFrom,
		PlantID:          current["plant_id"].String(),
		DepartmentID:     current["department_id"].String(),
		LineID:           current["line_id"].String(),
		ShiftID:          current["shift_id"].String(),
		GradeID:          current["grade_id"].String(),
		PositionID:       current["position_id"].String(),
		ReportsToID:      current["reports_to_id"].String(),
		BasicWageMonthly: &wage,
		ChangeReason:     ChangeReasonWageAdjustment,
	})
}

// FloorRenewalBasicWage ensures that a renewed contract's basic salary is not lower than the
// target contract type's default_basic_wage_monthly (if configured on tbl_employment_contract).
// If proposedWage is smaller than default_basic_wage_monthly, the default is used as a floor.
// If default_basic_wage_monthly is null/empty or <= 0 (e.g. for PERMANENT/UDC types where wage
// is negotiated individually), proposedWage is returned unchanged.
func FloorRenewalBasicWage(ctx context.Context, targetEmploymentContractID string, proposedWage float64) (float64, error) {
	if targetEmploymentContractID == "" {
		return proposedWage, nil
	}

	defaultWageVal, err := dbkit.Model(ctx, "tbl_employment_contract").
		Where("id", targetEmploymentContractID).
		Value("default_basic_wage_monthly")
	if err != nil {
		return proposedWage, fmt.Errorf("load contract default wage: %w", err)
	}
	if defaultWageVal.IsEmpty() {
		return proposedWage, nil
	}

	defaultWage := defaultWageVal.Float64()
	if defaultWage > 0 && proposedWage < defaultWage {
		return defaultWage, nil
	}
	return proposedWage, nil
}

