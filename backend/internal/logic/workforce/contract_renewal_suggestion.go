package workforce

import (
	"context"
	"fmt"
	"time"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

type StageSetting struct {
	ProbationDurationMonths     int
	FdcRenewalDurationMonths    int
	FdcCumulativeCapMonths      int
	FdcBridgeDurationMonths     int
	AutoConvertToPermanentAtCap bool
	ProbationContractTypeID     string
	FdcContractTypeID           string
	PermanentContractTypeID     string
}

func loadStageSetting(ctx context.Context) (StageSetting, error) {
	tenantID := reqctx.TenantID(ctx)
	st := StageSetting{
		ProbationDurationMonths:     2,
		FdcRenewalDurationMonths:    6,
		FdcCumulativeCapMonths:      24,
		FdcBridgeDurationMonths:     2,
		AutoConvertToPermanentAtCap: true,
	}
	row, err := dbkit.Model(ctx, "employment_contract_stage_setting").Where("tenant_id", tenantID).One()
	if err != nil {
		return st, err
	}
	if !row.IsEmpty() {
		st.ProbationDurationMonths = row["probation_duration_months"].Int()
		st.FdcRenewalDurationMonths = row["fdc_renewal_duration_months"].Int()
		st.FdcCumulativeCapMonths = row["fdc_cumulative_cap_months"].Int()
		st.FdcBridgeDurationMonths = row["fdc_bridge_duration_months"].Int()
		st.AutoConvertToPermanentAtCap = row["auto_convert_to_permanent_at_cap"].Bool()
		st.ProbationContractTypeID = row["probation_contract_type_id"].String()
		st.FdcContractTypeID = row["fdc_contract_type_id"].String()
		st.PermanentContractTypeID = row["permanent_contract_type_id"].String()
	}

	// If contract type IDs are empty, fall back to looking them up from tbl_employment_contract by
	// code — lets a tenant use this feature before explicitly wiring the stage-setting FKs.
	if st.ProbationContractTypeID == "" || st.FdcContractTypeID == "" || st.PermanentContractTypeID == "" {
		types, err := dbkit.Model(ctx, "tbl_employment_contract").All()
		if err == nil {
			for _, t := range types {
				code := t["code"].String()
				id := t["id"].String()
				switch code {
				case "PROBATION":
					if st.ProbationContractTypeID == "" {
						st.ProbationContractTypeID = id
					}
				case "FDC", "FDC_6M", "FDC_1Y":
					if st.FdcContractTypeID == "" {
						st.FdcContractTypeID = id
					}
				case "PERMANENT", "UDC":
					if st.PermanentContractTypeID == "" {
						st.PermanentContractTypeID = id
					}
				}
			}
		}
	}
	return st, nil
}

// loadContractExpiryAlertDays reads the tenant's configured "alert HR this many days before a
// contract ends" lead time from profile_setting (Settings > Profile Setting, next to
// contract_end_pattern). Falls back to profile_setting's own DB default (15) if the tenant has no
// row yet, matching ProfileSettingGet's in-memory default.
func loadContractExpiryAlertDays(ctx context.Context) int {
	const fallback = 15
	tenantID := reqctx.TenantID(ctx)
	row, err := dbkit.Model(ctx, "profile_setting").Where("tenant_id", tenantID).One()
	if err != nil || row.IsEmpty() {
		return fallback
	}
	if days := row["contract_expiry_alert_days"].Int(); days > 0 {
		return days
	}
	return fallback
}

func calculateMonthsBetween(start, end time.Time) int {
	months := (end.Year()-start.Year())*12 + int(end.Month()-start.Month())
	if end.Day() < start.Day() {
		months--
	}
	if months < 0 {
		return 0
	}
	return months
}

// contractTypeInfo is the subset of a tbl_employment_contract row decideNextContract needs. nil
// means the employee has no contract row at all yet (brand-new hire).
type contractTypeInfo struct {
	ID                       string
	Name                     string
	NextEmploymentContractID string
	DefaultDurationMonths    int
}

// nextContractDecision is what decideNextContract computes — a duration of 0 means open-ended
// (PERMANENT/UDC).
type nextContractDecision struct {
	ContractTypeID       string
	DurationMonths       int
	IsUdcCapReached      bool
	RecommendationReason string
}

// decideNextContract is the pure decision core, kept free of DB access so it's unit-testable.
// Priority, highest first:
//  1. Statutory floor — cumulative tenure at/past cap+bridge forces UDC/PERMANENT, no matter what
//     any contract type's next_employment_contract_id says (Cambodian Labor Law Art. 67). Only
//     fires if the tenant actually has a PERMANENT type configured and the auto-convert toggle is on.
//  2. Cap reached but still inside the bridge window — one more, capped-length FDC term.
//  3. No current contract at all — first contract is Probation.
//  4. Current type has an explicit next_employment_contract_id — an unconditional progression
//     (e.g. Probation -> FDC), not tenure-gated.
//  5. Default — no next type configured, so "employee gets the same [type], another period":
//     renew the CURRENT type again.
func decideNextContract(stage StageSetting, cumulativeMonths int, current *contractTypeInfo) nextContractDecision {
	udcThresholdMonths := stage.FdcCumulativeCapMonths + stage.FdcBridgeDurationMonths

	if cumulativeMonths >= udcThresholdMonths && stage.AutoConvertToPermanentAtCap && stage.PermanentContractTypeID != "" {
		return nextContractDecision{
			ContractTypeID:  stage.PermanentContractTypeID,
			DurationMonths:  0,
			IsUdcCapReached: true,
			RecommendationReason: fmt.Sprintf(
				"Reached the %d-month FDC cap plus %d-month bridge (%d months tenure). Cambodian Labor Law Art. 67 mandates automatic conversion to Permanent (UDC).",
				stage.FdcCumulativeCapMonths, stage.FdcBridgeDurationMonths, cumulativeMonths),
		}
	}

	if cumulativeMonths >= stage.FdcCumulativeCapMonths {
		duration := stage.FdcBridgeDurationMonths
		if remaining := udcThresholdMonths - cumulativeMonths; remaining > 0 && remaining < duration {
			duration = remaining
		}
		typeID := stage.FdcContractTypeID
		reason := fmt.Sprintf(
			"Reached the %d-month FDC cap; applying the %d-month bridge term before mandatory UDC conversion.",
			stage.FdcCumulativeCapMonths, stage.FdcBridgeDurationMonths)
		if stage.PermanentContractTypeID == "" {
			reason = fmt.Sprintf(
				"Reached the %d-month FDC cap, but no Permanent/UDC contract type is configured yet — continuing bridge-length FDC renewals until one is set up in Settings.",
				stage.FdcCumulativeCapMonths)
		}
		if current != nil && current.ID != "" {
			typeID = current.ID
		}
		return nextContractDecision{ContractTypeID: typeID, DurationMonths: duration, IsUdcCapReached: true, RecommendationReason: reason}
	}

	if current == nil {
		return nextContractDecision{
			ContractTypeID:       stage.ProbationContractTypeID,
			DurationMonths:       stage.ProbationDurationMonths,
			RecommendationReason: "New hire with no contract on file yet — starting Probation.",
		}
	}

	if current.NextEmploymentContractID != "" {
		duration := stage.FdcRenewalDurationMonths
		return nextContractDecision{
			ContractTypeID: current.NextEmploymentContractID,
			DurationMonths: duration,
			RecommendationReason: fmt.Sprintf(
				"%s has a configured next contract type — progressing to it.", current.Name),
		}
	}

	duration := stage.FdcRenewalDurationMonths
	if current.DefaultDurationMonths > 0 {
		duration = current.DefaultDurationMonths
	}
	if remaining := stage.FdcCumulativeCapMonths - cumulativeMonths; remaining > 0 && remaining < duration {
		duration = remaining
	}
	return nextContractDecision{
		ContractTypeID: current.ID,
		DurationMonths: duration,
		RecommendationReason: fmt.Sprintf(
			"%s has no configured next contract type, so the default applies — same type, another %d-month period.",
			current.Name, duration),
	}
}

// SuggestNextContract computes the live "what should this employee's next contract be" preview.
// Called both directly (GET /employees/:id/contracts/next) and from inside an already-open
// dbkit.Transaction (ContractEvaluationGenerateBatch, ContractBatchRenew) — wrapping its own body in
// dbkit.Transaction here means every dbkit.Model call below actually gets the RLS tenant session var
// set regardless of which caller reached it, rather than relying on a caller-provided transaction
// that the standalone endpoint never had (dbkit.Transaction participates in an already-open
// transaction on ctx rather than nesting a second one, so this is safe from both call sites).
func SuggestNextContract(ctx context.Context, employeeID string) (*v1.ContractNextSuggestionRes, error) {
	var res *v1.ContractNextSuggestionRes
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		r, err := suggestNextContract(ctx, employeeID)
		if err != nil {
			return err
		}
		res = r
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func suggestNextContract(ctx context.Context, employeeID string) (*v1.ContractNextSuggestionRes, error) {
	empRow, err := dbkit.Model(ctx, "employees").Where("id", employeeID).One()
	if err != nil {
		return nil, fmt.Errorf("load employee: %w", err)
	}
	if empRow.IsEmpty() {
		return nil, fmt.Errorf("employee %s not found", employeeID)
	}

	stage, err := loadStageSetting(ctx)
	if err != nil {
		return nil, err
	}

	joinDateStr := empRow["join_date"].String()
	var joinDate time.Time
	if joinDateStr != "" {
		joinDate, _ = time.Parse("2006-01-02", joinDateStr)
	} else {
		joinDate = time.Now()
	}

	// Fetch active contract
	var current *contractTypeInfo
	var currentContractFromStr, currentContractToStr string
	var basicSalary float64

	activeContract, err := dbkit.Model(ctx, "tbl_employee_contract").
		Where("employee_id", employeeID).
		Where("status", "ACTIVE").
		OrderDesc("contract_from").
		One()
	if err == nil && !activeContract.IsEmpty() {
		currentContractFromStr = activeContract["contract_from"].String()
		currentContractToStr = activeContract["contract_to"].String()
		basicSalary = activeContract["basic_salary"].Float64()

		if typeID := activeContract["employment_contract_id"].String(); typeID != "" {
			if row, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", typeID).One(); err == nil && !row.IsEmpty() {
				current = &contractTypeInfo{
					ID:                       row["id"].String(),
					Name:                     row["name"].String(),
					NextEmploymentContractID: row["next_employment_contract_id"].String(),
					DefaultDurationMonths:    row["default_duration_months"].Int(),
				}
			}
		}
	}
	if basicSalary == 0 {
		basicSalary = empRow["basic_wage_monthly"].Float64()
	}

	var curEndDate time.Time
	if currentContractToStr != "" {
		curEndDate, _ = time.Parse("2006-01-02", currentContractToStr)
	} else {
		curEndDate = time.Now()
	}

	cumulativeMonths := calculateMonthsBetween(joinDate, curEndDate)
	decision := decideNextContract(stage, cumulativeMonths, current)

	nextStartDate := curEndDate.AddDate(0, 0, 1)
	nextStartDateStr := nextStartDate.Format("2006-01-02")

	var nextEndDateStr string
	if decision.DurationMonths > 0 {
		nextEndDate := nextStartDate.AddDate(0, decision.DurationMonths, 0).AddDate(0, 0, -1)
		nextEndDateStr = nextEndDate.Format("2006-01-02")
	}

	var curTypeRef *v1.RefBrief
	if current != nil {
		curTypeRef = &v1.RefBrief{ID: current.ID, Name: current.Name}
		if row, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", current.ID).One(); err == nil && !row.IsEmpty() {
			curTypeRef.Code = row["code"].String()
		}
	}

	var suggestedTypeRef *v1.RefBrief
	if decision.ContractTypeID != "" {
		if row, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", decision.ContractTypeID).One(); err == nil && !row.IsEmpty() {
			suggestedTypeRef = &v1.RefBrief{
				ID:   row["id"].String(),
				Name: row["name"].String(),
				Code: row["code"].String(),
			}
		}
	}

	if decision.ContractTypeID != "" {
		if floored, err := FloorRenewalBasicWage(ctx, decision.ContractTypeID, basicSalary); err == nil {
			basicSalary = floored
		}
	}

	return &v1.ContractNextSuggestionRes{
		EmployeeID:              employeeID,
		EmpCode:                 empRow["emp_code"].String(),
		FullName:                empRow["full_name"].String(),
		JoinDate:                joinDateStr,
		CumulativeMonthsTenure:  cumulativeMonths,
		CurrentContractType:     curTypeRef,
		CurrentContractFrom:     currentContractFromStr,
		CurrentContractTo:       currentContractToStr,
		SuggestedContractType:   suggestedTypeRef,
		SuggestedDurationMonths: decision.DurationMonths,
		SuggestedContractFrom:   nextStartDateStr,
		SuggestedContractTo:     nextEndDateStr,
		IsUdcCapReached:         decision.IsUdcCapReached,
		SuggestedBasicSalary:    basicSalary,
		RecommendationReason:    decision.RecommendationReason,
	}, nil
}
