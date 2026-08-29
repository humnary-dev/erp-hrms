package integrationtest

import (
	"testing"
	"time"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

func TestEmployeeFamilyBoardListAndPlantSetting(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "BFAM1", "NIDFAMX1", "+85512340311"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	// Child born ~30 years ago — exceeds default cutoff of 25 when marked tax dependent.
	dob := time.Now().AddDate(-30, 0, 0).Format("2006-01-02")
	addEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees/"+created.ID+"/family", hrAdminToken, map[string]any{
		"family_type":      "CHILD",
		"name":             "Overage Child",
		"date_of_birth":    dob,
		"is_tax_dependent": true,
	})
	if addEnv.Code != 0 {
		t.Fatalf("add family member: code=%d message=%s", addEnv.Code, addEnv.Message)
	}

	settingEnv := testutil.Request(t, "PUT", "/api/v1/workforce/plants/"+tenant.PlantID+"/child-tax-dependent", hrAdminToken, map[string]any{
		"max_age": 25,
	})
	if settingEnv.Code != 0 {
		t.Fatalf("put plant child tax setting: code=%d message=%s", settingEnv.Code, settingEnv.Message)
	}

	listEnv := testutil.Request(t, "GET", "/api/v1/workforce/employee-family?search=BFAM1&family_type=CHILD&exceeds_cutoff_only=true", hrAdminToken, nil)
	if listEnv.Code != 0 {
		t.Fatalf("list employee family board: code=%d message=%s", listEnv.Code, listEnv.Message)
	}
	var listBody struct {
		Data []struct {
			EmployeeID       string `json:"employee_id"`
			ExceedsAgeCutoff bool   `json:"exceeds_age_cutoff"`
			IsTaxDependent   bool   `json:"is_tax_dependent"`
			TaxDependentMaxAge int  `json:"tax_dependent_max_age"`
		} `json:"data"`
	}
	testutil.DecodeData(t, listEnv, &listBody)
	found := false
	for _, row := range listBody.Data {
		if row.EmployeeID == created.ID {
			found = true
			if !row.IsTaxDependent {
				t.Fatalf("expected tax dependent child")
			}
			if !row.ExceedsAgeCutoff {
				t.Fatalf("expected exceeds_age_cutoff=true for 30-year-old child")
			}
			if row.TaxDependentMaxAge != 25 {
				t.Fatalf("expected tax_dependent_max_age=25, got %d", row.TaxDependentMaxAge)
			}
		}
	}
	if !found {
		t.Fatalf("family row not found on board")
	}
}
