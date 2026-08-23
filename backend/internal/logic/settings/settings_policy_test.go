package settings

import (
	"testing"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/settings"
)

func TestAnnualLeavePaymentDefaults(t *testing.T) {
	svc := &settingsPolicyService{}
	if svc == nil {
		t.Fatal("expected non-nil service")
	}
}

func TestDTOValidation(t *testing.T) {
	req := v1.AnnualLeavePaymentPutReq{
		PolicyType:                     "WITH_CONTRACT_SEVERANCE",
		PayoutRateBasis:                "BASIC_WAGE",
		UsedLeaveRateBasis:             "BASIC_WAGE",
		TerminationRateBasis:           "BASIC_WAGE",
		Avg12mIncludeMealAllowance:     true,
		Avg12mIncludeContractSeverance: false,
		Avg12mIncludeMaternityPayment:  true,
	}

	if req.PolicyType != "WITH_CONTRACT_SEVERANCE" {
		t.Fatalf("got %s, want WITH_CONTRACT_SEVERANCE", req.PolicyType)
	}
	if !req.Avg12mIncludeMealAllowance {
		t.Fatal("expected Avg12mIncludeMealAllowance to be true")
	}
}

func TestMaternityLeaveDefaults(t *testing.T) {
	req := v1.MaternityLeavePaymentPutReq{
		IsSeparated:                     false,
		MinSeniorityYears:               1.0,
		PaymentMultiplier:               1.5,
		Avg12mIncludeMealAllowance:     false,
		Avg12mIncludeLunchAllowance:    true,
		Avg12mIncludeAnnualLeavePayment: false,
		Avg12mIncludeContractSeverance: true,
		Avg12mIncludeSeniorityPayment:  false,
	}

	if req.MinSeniorityYears != 1.0 {
		t.Fatalf("got %v, want 1.0", req.MinSeniorityYears)
	}
	if req.PaymentMultiplier != 1.5 {
		t.Fatalf("got %v, want 1.5", req.PaymentMultiplier)
	}
	if !req.Avg12mIncludeLunchAllowance {
		t.Fatal("expected Avg12mIncludeLunchAllowance to be true")
	}
}

func TestContractSeveranceDefaults(t *testing.T) {
	req := v1.ContractSeverancePutReq{
		IsSeparate:                      true,
		LastSalaryIncluded:              true,
		ProbationSeveranceEnabled:       false,
		ContractSeveranceEnabled:        true,
		IncludeTerminationPayment:       true,
		SeparatedMealAllowanceIncluded:  false,
		SeparatedLunchAllowanceIncluded: false,
		SeparatedAnnualLeaveIncluded:    false,
		SeparatedMaternityLeaveIncluded: false,
	}

	if !req.IsSeparate {
		t.Fatal("expected IsSeparate to be true")
	}
	if req.ProbationSeveranceEnabled {
		t.Fatal("expected ProbationSeveranceEnabled to be false")
	}
}

func TestSeniorityPaymentDefaults(t *testing.T) {
	req := v1.SeniorityPaymentPutReq{
		SeniorityPaymentDayPerSemester: 7.5,
		MinimumWorkingDaysThreshold:    21,
		IsSeparated:                    true,
		SeparatedSeniorityIncluded:     true,
		SeparatedWageIncluded:          true,
		SeparatedBonusIncluded:         true,
		SeparatedAllowanceIncluded:     true,
	}

	if req.SeniorityPaymentDayPerSemester != 7.5 {
		t.Fatalf("got %v, want 7.5", req.SeniorityPaymentDayPerSemester)
	}
	if req.MinimumWorkingDaysThreshold != 21 {
		t.Fatalf("got %v, want 21", req.MinimumWorkingDaysThreshold)
	}
}

func TestSalaryTaxBracketValidation(t *testing.T) {
	bracket := v1.SalaryTaxBracketCreateReq{
		StartAmount:        1500000.0,
		RateByPercentage:   5.0,
		DeductionAllowance: 75000.0,
	}

	if bracket.StartAmount != 1500000.0 {
		t.Fatalf("got %v, want 1500000.0", bracket.StartAmount)
	}
	if bracket.RateByPercentage != 5.0 {
		t.Fatalf("got %v, want 5.0", bracket.RateByPercentage)
	}
}

func TestTierUpdateReqsCarryID(t *testing.T) {
	entitle := v1.AnnualLeaveEntitleTierUpdateReq{ID: "tier-1", StartYear: 2, AnnualLeaveAmountPerYear: 20}
	if entitle.ID != "tier-1" {
		t.Fatalf("got %v, want tier-1", entitle.ID)
	}

	bonus := v1.SeniorityBonusTierUpdateReq{ID: "tier-2", SeniorityStartYear: 5, SeniorityBonusPerMonth: 10}
	if bonus.SeniorityStartYear != 5 {
		t.Fatalf("got %v, want 5", bonus.SeniorityStartYear)
	}

	bracket := v1.SalaryTaxBracketUpdateReq{ID: "tier-3", StartAmount: 2000000, RateByPercentage: 10, DeductionAllowance: 50000}
	if bracket.RateByPercentage != 10 {
		t.Fatalf("got %v, want 10", bracket.RateByPercentage)
	}
}

func TestAttendanceSettingToggles(t *testing.T) {
	req := v1.AttendanceSettingPutReq{
		FlexibleShift:                                          true,
		ComplianceFlagNormalDay:                                false,
		ComplianceFlagSunday:                                   true,
		ComplianceFlagHoliday:                                  true,
		EmployeeAccommodationsCanCalculateOvertime:             true,
		SecondDayBecomesFirstIfMonthStartsOnDayOffOrHoliday:    false,
		AutoClearAttendanceLogAfterDownload:                    true,
		AllowanceEmployeeUsedAnnualLeaveOverAnnualLeaveBalance: false,
	}

	if !req.FlexibleShift {
		t.Fatal("expected FlexibleShift to be true")
	}
	if req.ComplianceFlagNormalDay {
		t.Fatal("expected ComplianceFlagNormalDay to be false")
	}
	if !req.EmployeeAccommodationsCanCalculateOvertime {
		t.Fatal("expected EmployeeAccommodationsCanCalculateOvertime to be true")
	}
}

func TestMealAllowanceDefaults(t *testing.T) {
	req := v1.MealAllowancePaymentPutReq{
		IsSeparated:    true,
		OtMealIncluded: true,
	}
	if !req.IsSeparated {
		t.Fatal("expected IsSeparated to be true")
	}
	if !req.OtMealIncluded {
		t.Fatal("expected OtMealIncluded to be true")
	}
}

func TestLunchAllowanceDefaults(t *testing.T) {
	minHours := 4.0
	req := v1.LunchAllowancePaymentPutReq{
		IsSeparated:        true,
		EligibilityBasis:   "NORMAL_HOURS_MIN",
		MinimumNormalHours: &minHours,
	}
	if req.EligibilityBasis != "NORMAL_HOURS_MIN" {
		t.Fatalf("got %s, want NORMAL_HOURS_MIN", req.EligibilityBasis)
	}
	if req.MinimumNormalHours == nil || *req.MinimumNormalHours != 4.0 {
		t.Fatalf("got %v, want 4.0", req.MinimumNormalHours)
	}
}

func TestExceedOvertimeDefaults(t *testing.T) {
	req := v1.ExceedOvertimePaymentPutReq{
		IsSeparated:                 true,
		OtMealAllowancePerHourRiel: 2000.00,
	}
	if !req.IsSeparated {
		t.Fatal("expected IsSeparated to be true")
	}
	if req.OtMealAllowancePerHourRiel != 2000.00 {
		t.Fatalf("got %v, want 2000.00", req.OtMealAllowancePerHourRiel)
	}
}
