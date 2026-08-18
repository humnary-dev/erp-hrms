package workforce

import (
	"context"
	"fmt"
	"time"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

type StageSetting struct {
	ProbationDurationMonths      int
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
		ProbationDurationMonths:      2,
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

	// If contract type IDs are empty, lookup from tbl_employment_contract by code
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

func SuggestNextContract(ctx context.Context, employeeID string) (*v1.ContractNextSuggestionRes, error) {
	empRow, err := dbkit.Model(ctx, "employees").Where("id", employeeID).One()
	if err != nil {
		return nil, fmt.Errorf("load employee: %w", err)
	}
	if empRow.IsEmpty() {
		return nil, apierr.NotFound("employee not found")
	}

	stage, err := loadStageSetting(ctx)
	if err != nil {
		return nil, fmt.Errorf("load stage setting: %w", err)
	}

	// Load active contract
	activeContract, err := dbkit.Model(ctx, "tbl_employee_contract").
		Where("employee_id", employeeID).
		Where("status", "ACTIVE").
		OrderDesc("contract_from").
		One()
	if err != nil {
		return nil, fmt.Errorf("load active contract: %w", err)
	}

	joinDateStr := empRow["join_date"].String()
	joinDate, err := time.Parse("2006-01-02", joinDateStr)
	if err != nil {
		joinDate = time.Now()
	}

	var currentContractFromStr, currentContractToStr string
	var currentContractTypeID string
	var basicSalary float64
	if !activeContract.IsEmpty() {
		currentContractFromStr = activeContract["contract_from"].String()
		currentContractToStr = activeContract["contract_to"].String()
		currentContractTypeID = activeContract["employment_contract_id"].String()
		basicSalary = activeContract["basic_salary"].Float64()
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

	// Determine next contract from policy
	nextStartDate := curEndDate.AddDate(0, 0, 1)
	nextStartDateStr := nextStartDate.Format("2006-01-02")

	var suggestedTypeID string
	var suggestedDuration int
	var isUdcCapReached bool
	var recommendationReason string

	// Check cumulative FDC months vs 24-month statutory cap
	if cumulativeMonths >= stage.FdcCumulativeCapMonths {
		isUdcCapReached = true
		if stage.AutoConvertToPermanentAtCap {
			suggestedTypeID = stage.PermanentContractTypeID
			suggestedDuration = 0 // Permanent / UDC open-ended
			recommendationReason = fmt.Sprintf("Reached 24-month statutory FDC cap (%d months tenure). Cambodian Labor Law Art. 67 mandates automatic conversion to Permanent (UDC).", cumulativeMonths)
		} else {
			suggestedTypeID = stage.FdcContractTypeID
			suggestedDuration = stage.FdcBridgeDurationMonths
			recommendationReason = fmt.Sprintf("Reached 24-month cap; policy configured for %d-month bridge renewal.", stage.FdcBridgeDurationMonths)
		}
	} else if cumulativeMonths < stage.ProbationDurationMonths {
		suggestedTypeID = stage.FdcContractTypeID
		suggestedDuration = stage.FdcRenewalDurationMonths
		recommendationReason = fmt.Sprintf("Passing probation (%d months completed). Recommended for standard %d-month Fixed Duration Contract (FDC).", cumulativeMonths, stage.FdcRenewalDurationMonths)
	} else {
		// Ongoing FDC cycle
		remainingBeforeCap := stage.FdcCumulativeCapMonths - cumulativeMonths
		if remainingBeforeCap < stage.FdcRenewalDurationMonths && remainingBeforeCap > 0 {
			suggestedDuration = remainingBeforeCap
		} else {
			suggestedDuration = stage.FdcRenewalDurationMonths
		}
		suggestedTypeID = stage.FdcContractTypeID
		recommendationReason = fmt.Sprintf("FDC cycle renewal (%d months cumulative tenure). Recommended duration: %d months.", cumulativeMonths, suggestedDuration)
	}

	// If current contract type explicitly specifies next_employment_contract_id, prioritize it (unless statutory UDC cap overrides)
	if currentContractTypeID != "" && !isUdcCapReached {
		if curRow, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", currentContractTypeID).One(); err == nil && !curRow.IsEmpty() {
			if nextTypeID := curRow["next_employment_contract_id"].String(); nextTypeID != "" && nextTypeID != "00000000-0000-0000-0000-000000000000" {
				suggestedTypeID = nextTypeID
				if nextDur := curRow["next_contract_duration_months"].Int(); nextDur > 0 {
					suggestedDuration = nextDur
				}
				recommendationReason = fmt.Sprintf("Progressing from %s to next configured contract type.", curRow["name"].String())
			}
		}
	}

	var nextEndDateStr string
	if suggestedDuration > 0 {
		nextEndDate := nextStartDate.AddDate(0, suggestedDuration, 0).AddDate(0, 0, -1)
		nextEndDateStr = nextEndDate.Format("2006-01-02")
	}

	// Resolve Contract Types for RefBrief
	var curTypeRef *v1.RefBrief
	if currentContractTypeID != "" {
		if row, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", currentContractTypeID).One(); err == nil && !row.IsEmpty() {
			curTypeRef = &v1.RefBrief{
				ID:   row["id"].String(),
				Name: row["name"].String(),
				Code: row["code"].String(),
			}
		}
	}

	var suggestedTypeRef *v1.RefBrief
	if suggestedTypeID != "" {
		if row, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", suggestedTypeID).One(); err == nil && !row.IsEmpty() {
			suggestedTypeRef = &v1.RefBrief{
				ID:   row["id"].String(),
				Name: row["name"].String(),
				Code: row["code"].String(),
			}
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
		SuggestedDurationMonths: suggestedDuration,
		SuggestedContractFrom:   nextStartDateStr,
		SuggestedContractTo:     nextEndDateStr,
		IsUdcCapReached:         isUdcCapReached,
		SuggestedBasicSalary:    basicSalary,
		RecommendationReason:    recommendationReason,
	}, nil
}
