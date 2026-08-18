package workforce

import (
	"testing"
	"time"
)

func TestCalculateMonthsBetween(t *testing.T) {
	tests := []struct {
		name     string
		start    string
		end      string
		expected int
	}{
		{"exactly 2 months probation", "2026-01-01", "2026-03-01", 2},
		{"probation 2 months minus 1 day", "2026-01-01", "2026-02-28", 1},
		{"exactly 24 months cap", "2024-01-01", "2026-01-01", 24},
		{"26 months past cap", "2023-11-01", "2026-01-01", 26},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s, _ := time.Parse("2006-01-02", tt.start)
			e, _ := time.Parse("2006-01-02", tt.end)
			got := calculateMonthsBetween(s, e)
			if got != tt.expected {
				t.Errorf("calculateMonthsBetween(%s, %s) = %d; want %d", tt.start, tt.end, got, tt.expected)
			}
		})
	}
}

func defaultStage() StageSetting {
	return StageSetting{
		ProbationDurationMonths:     2,
		FdcRenewalDurationMonths:    6,
		FdcCumulativeCapMonths:      24,
		FdcBridgeDurationMonths:     2,
		AutoConvertToPermanentAtCap: true,
		ProbationContractTypeID:     "probation-id",
		FdcContractTypeID:           "fdc-id",
		PermanentContractTypeID:     "permanent-id",
	}
}

func TestDecideNextContract_NewHireStartsProbation(t *testing.T) {
	got := decideNextContract(defaultStage(), 0, nil)
	if got.ContractTypeID != "probation-id" || got.DurationMonths != 2 {
		t.Fatalf("new hire: got %+v", got)
	}
	if got.IsUdcCapReached {
		t.Fatalf("new hire should not be flagged as cap-reached: %+v", got)
	}
}

func TestDecideNextContract_TypeLevelChainOverride(t *testing.T) {
	// Probation -> FDC is an unconditional, configured progression regardless of tenure.
	current := &contractTypeInfo{
		ID:                       "probation-id",
		Name:                     "Probation",
		NextEmploymentContractID: "fdc-id",
	}
	got := decideNextContract(defaultStage(), 2, current)
	if got.ContractTypeID != "fdc-id" || got.DurationMonths != 6 {
		t.Fatalf("probation->fdc chain: got %+v", got)
	}
}

func TestDecideNextContract_DefaultsToSameTypeWhenNoNextConfigured(t *testing.T) {
	// This is the core fix: an FDC contract with no next_employment_contract_id must renew as FDC
	// again, not silently jump to Permanent just because some other type happens to point there.
	current := &contractTypeInfo{
		ID:                    "fdc-id",
		Name:                  "Fixed Duration Contract (FDC)",
		DefaultDurationMonths: 6,
	}
	got := decideNextContract(defaultStage(), 8, current)
	if got.ContractTypeID != "fdc-id" {
		t.Fatalf("expected same-type renewal, got %+v", got)
	}
	if got.DurationMonths != 6 {
		t.Fatalf("expected 6-month renewal, got %+v", got)
	}
	if got.IsUdcCapReached {
		t.Fatalf("mid-cycle renewal should not be cap-reached: %+v", got)
	}
}

func TestDecideNextContract_SameTypeRenewalClippedByCap(t *testing.T) {
	// 22 months tenure, cap at 24 -> only 2 months of FDC room left before the cap, even though the
	// tenant's normal FDC renewal length is 6 months.
	current := &contractTypeInfo{ID: "fdc-id", Name: "FDC", DefaultDurationMonths: 6}
	got := decideNextContract(defaultStage(), 22, current)
	if got.DurationMonths != 2 {
		t.Fatalf("expected renewal clipped to 2 months before cap, got %+v", got)
	}
}

func TestDecideNextContract_CapReachedEntersBridgeWindow(t *testing.T) {
	// 24 months (cap) but not yet at 26 (cap + bridge) -> bridge-length FDC term, not UDC yet.
	current := &contractTypeInfo{ID: "fdc-id", Name: "FDC"}
	got := decideNextContract(defaultStage(), 24, current)
	if got.ContractTypeID != "fdc-id" {
		t.Fatalf("expected to stay on FDC during the bridge window, got %+v", got)
	}
	if got.DurationMonths != 2 {
		t.Fatalf("expected 2-month bridge term, got %+v", got)
	}
	if !got.IsUdcCapReached {
		t.Fatalf("cap should be flagged as reached once >= FdcCumulativeCapMonths: %+v", got)
	}
}

func TestDecideNextContract_ForcesUdcAtSeniorityThreshold(t *testing.T) {
	// The user's rule: >= 2 years + 2 months (24 + 2 = 26) tenure, with a Permanent type configured,
	// must suggest UDC/Permanent — overriding any type-level chain.
	current := &contractTypeInfo{
		ID:                       "fdc-id",
		Name:                     "FDC",
		NextEmploymentContractID: "some-other-type-id", // must be ignored once past the statutory floor
	}
	got := decideNextContract(defaultStage(), 26, current)
	if got.ContractTypeID != "permanent-id" {
		t.Fatalf("expected forced UDC conversion at 26 months, got %+v", got)
	}
	if got.DurationMonths != 0 {
		t.Fatalf("UDC/Permanent should be open-ended (duration 0), got %+v", got)
	}
	if !got.IsUdcCapReached {
		t.Fatalf("expected IsUdcCapReached=true, got %+v", got)
	}
}

func TestDecideNextContract_NoUdcConversionWithoutPermanentTypeConfigured(t *testing.T) {
	stage := defaultStage()
	stage.PermanentContractTypeID = ""
	current := &contractTypeInfo{ID: "fdc-id", Name: "FDC"}
	got := decideNextContract(stage, 30, current)
	if got.ContractTypeID != "fdc-id" {
		t.Fatalf("without a configured Permanent type, should keep renewing FDC, got %+v", got)
	}
	if got.DurationMonths != 2 {
		t.Fatalf("expected bridge-length renewal, got %+v", got)
	}
}

func TestDecideNextContract_NoUdcConversionWhenAutoConvertDisabled(t *testing.T) {
	stage := defaultStage()
	stage.AutoConvertToPermanentAtCap = false
	current := &contractTypeInfo{ID: "fdc-id", Name: "FDC"}
	got := decideNextContract(stage, 30, current)
	if got.ContractTypeID != "fdc-id" || got.DurationMonths != 2 {
		t.Fatalf("auto-convert disabled: expected bridge renewal to keep applying, got %+v", got)
	}
}
