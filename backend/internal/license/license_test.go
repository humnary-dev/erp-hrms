package license

import (
	"testing"
)

func TestLicenseCheckinResult(t *testing.T) {
	res := CheckinResult{
		Result:            "OK",
		Plan:              "ENTERPRISE",
		PlanEmployeeLimit: 1000,
		GracePeriodHours:  72,
	}

	if res.Result != "OK" {
		t.Fatalf("got %s, want OK", res.Result)
	}
	if res.PlanEmployeeLimit != 1000 {
		t.Fatalf("got %d, want 1000", res.PlanEmployeeLimit)
	}
}
