package integrationtest

import (
	"context"
	"testing"
	"time"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// TestContractBatchRenew_BridgeWindowGetsAFiniteEndDate guards against a regression where an
// employee still inside the FDC-cap "bridge" window (tenure >= FdcCumulativeCapMonths but <
// cap+bridge — one more finite FDC term still owed before real UDC/Permanent conversion) got
// renewed with a NULL contract_to instead of the correct finite one.
//
// Root cause: decideNextContract's IsUdcCapReached is true for BOTH the bridge case (still finite)
// and the real cap+bridge conversion case (open-ended) — see contract_renewal_suggestion_test.go's
// TestDecideNextContract_CapReachedEntersBridgeWindow, which deliberately asserts that shared
// semantics and must keep passing. The real bug was downstream: the frontend's batch-renew UI
// used that same ambiguous signal to decide whether to omit end_date, so a bridge-window renewal
// was submitted with no end_date at all. ContractBatchRenew then inserted a new contract typed FDC
// (finite) with contract_to = NULL (open-ended) — a self-contradictory row, silently accepted since
// tbl_employee_contract has no CHECK constraint tying contract_to nullability to contract type.
//
// The fix: when ContractBatchRenew itself resolves the target contract type via SuggestNextContract
// (i.e. the caller didn't pass target_contract_type_id), it now also trusts that same suggestion's
// SuggestedContractTo instead of whatever end_date the client guessed — see
// todos/Batch_Renew_Contract_UDC_Cap_Bridge_Flag_Mismatch_backend_frontend.md.
func TestContractBatchRenew_BridgeWindowGetsAFiniteEndDate(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	hrAdminID, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	fdcID := uuid.NewString()
	err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employment_contract").Data(g.Map{
			"id": fdcID, "tenant_id": tenant.ID, "code": "FDC", "name": "Fixed Duration Contract (FDC)",
			"default_duration_months": 6, "is_active": true, "display_order": 2,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed FDC contract type: %v", err)
	}

	// join_date must satisfy effectivedating.go's 90-day non-SYSTEM_ADMIN backdate gate (this test
	// uses HR_ADMIN, since only HR_ADMIN/HR_OFFICER may create employees). Pinning to the 1st of a
	// month comfortably inside that window, and adding whole months from there, means
	// calculateMonthsBetween never hits its day-of-month decrement — the day-of-month test-flake
	// risk plain "N days/months ago" arithmetic would otherwise have around short months/Feb.
	now := time.Now()
	joinDate := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC).AddDate(0, -1, 0)
	joinDateStr := joinDate.Format("2006-01-02")
	// tenant's default stage settings (no employment_contract_stage_setting row seeded — falls back
	// to StageSetting{}'s zero-value... no: loadStageSetting's Go-literal defaults):
	// FdcCumulativeCapMonths=24, FdcBridgeDurationMonths=2 -> real conversion threshold is 26
	// months. 25 months lands exactly in the bridge window this bug affects: cap reached, but one
	// more finite (1-month) FDC term still owed before actual UDC/Permanent conversion.
	contractTo := joinDate.AddDate(0, 25, 0)
	contractToStr := contractTo.Format("2006-01-02")

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken, map[string]any{
		"badge_no": "CBR001", "full_name": "Batch Renew Bridge Test",
		"date_of_birth": "1995-01-01", "national_id": "CBRID001", "mobile_primary": "+85512349002",
		"employment_contract_id": fdcID, "basic_wage_monthly": 200.0,
		"join_date": joinDateStr, "plant_id": tenant.PlantID, "department_id": tenant.DepartmentID,
	})
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	contractID := uuid.NewString()
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employee_contract").Data(g.Map{
			"id": contractID, "tenant_id": tenant.ID, "employee_id": created.ID,
			"employment_contract_id": fdcID, "contract_from": joinDateStr, "contract_to": contractToStr,
			"duration": 25, "status": "ACTIVE", "basic_salary": 200.0,
			"created_by": hrAdminID, "updated_by": hrAdminID,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed active contract row: %v", err)
	}

	startDate := contractTo.AddDate(0, 0, 1).Format("2006-01-02")

	// Deliberately omit end_date and target_contract_type_id — this is exactly what the pre-fix
	// frontend sent for a bridge-window employee (it read is_udc_cap_reached=true and left end_date
	// blank), which is what let the bug through.
	renewEnv := testutil.Request(t, "POST", "/api/v1/workforce/contracts/batch-renew", hrAdminToken, map[string]any{
		"items": []map[string]any{
			{
				"employee_id":         created.ID,
				"current_contract_id": contractID,
				"start_date":          startDate,
				"new_basic_salary":    200.0,
			},
		},
		"change_reason": "Bridge-window batch renew regression test",
	})
	if renewEnv.Code != 0 {
		t.Fatalf("batch-renew: code=%d message=%s", renewEnv.Code, renewEnv.Message)
	}
	var res struct {
		RenewedIDs []string `json:"renewed_ids"`
	}
	testutil.DecodeData(t, renewEnv, &res)
	if len(res.RenewedIDs) != 1 {
		t.Fatalf("expected 1 renewed contract id, got %d: %+v", len(res.RenewedIDs), res.RenewedIDs)
	}

	var newContract gdb.Record
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		var err error
		newContract, err = dbkit.Model(ctx, "tbl_employee_contract").Where("id", res.RenewedIDs[0]).One()
		return err
	})
	if err != nil || newContract.IsEmpty() {
		t.Fatalf("load renewed contract: err=%v empty=%v", err, newContract.IsEmpty())
	}

	if newContract["employment_contract_id"].String() != fdcID {
		t.Fatalf("expected the renewed contract to still be FDC (bridge term, not real UDC conversion), got type id %q",
			newContract["employment_contract_id"].String())
	}
	// The bug: this came back "" (NULL) — a finite FDC-typed contract with no end date.
	if newContract["contract_to"].String() == "" {
		t.Fatalf("expected a non-null contract_to for a bridge-window FDC renewal, got NULL — "+
			"this is the exact bug: type=%q (FDC, finite) with contract_to=NULL (open-ended)",
			newContract["employment_contract_id"].String())
	}
	// remaining := (cap+bridge) - cumulativeMonths = 26 - 25 = 1 month, clipped bridge term.
	wantEnd := contractTo.AddDate(0, 1, 1).AddDate(0, 0, -1).Format("2006-01-02")
	if newContract["contract_to"].String() != wantEnd {
		t.Fatalf("expected contract_to=%s (1-month bridge term from %s), got %s",
			wantEnd, startDate, newContract["contract_to"].String())
	}
}

func TestContractBatchRenew_FloorsBasicWageAtTargetContractTypeDefault(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	hrAdminID, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	targetContractTypeID := uuid.NewString()
	err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employment_contract").Data(g.Map{
			"id":                         targetContractTypeID,
			"tenant_id":                  tenant.ID,
			"code":                       "FDC_UPGRADED",
			"name":                       "Upgraded FDC",
			"default_duration_months":    12,
			"default_basic_wage_monthly": 280.0,
			"is_active":                  true,
			"display_order":              3,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed target contract type: %v", err)
	}

	now := time.Now()
	joinDate := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC).AddDate(0, -2, 0)
	joinDateStr := joinDate.Format("2006-01-02")
	contractTo := joinDate.AddDate(0, 6, 0)
	contractToStr := contractTo.Format("2006-01-02")

	// Employee 1: Current wage 200.0 (below default 280.0) -> should be floored to 280.0
	createEnv1 := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken, map[string]any{
		"badge_no": "FLR001", "full_name": "Wage Floor Below Test",
		"date_of_birth": "1995-01-01", "national_id": "FLRID001", "mobile_primary": "+85512349101",
		"employment_contract_id": targetContractTypeID, "basic_wage_monthly": 200.0,
		"join_date": joinDateStr, "plant_id": tenant.PlantID, "department_id": tenant.DepartmentID,
	})
	if createEnv1.Code != 0 {
		t.Fatalf("create employee 1: code=%d message=%s", createEnv1.Code, createEnv1.Message)
	}
	var emp1 struct{ ID string `json:"id"` }
	testutil.DecodeData(t, createEnv1, &emp1)

	contractID1 := uuid.NewString()
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employee_contract").Data(g.Map{
			"id": contractID1, "tenant_id": tenant.ID, "employee_id": emp1.ID,
			"employment_contract_id": targetContractTypeID, "contract_from": joinDateStr, "contract_to": contractToStr,
			"duration": 6, "status": "ACTIVE", "basic_salary": 200.0,
			"created_by": hrAdminID, "updated_by": hrAdminID,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed active contract 1: %v", err)
	}

	// Employee 2: Current wage 350.0 (above default 280.0) -> should remain 350.0
	createEnv2 := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken, map[string]any{
		"badge_no": "FLR002", "full_name": "Wage Floor Above Test",
		"date_of_birth": "1994-01-01", "national_id": "FLRID002", "mobile_primary": "+85512349102",
		"employment_contract_id": targetContractTypeID, "basic_wage_monthly": 350.0,
		"join_date": joinDateStr, "plant_id": tenant.PlantID, "department_id": tenant.DepartmentID,
	})
	if createEnv2.Code != 0 {
		t.Fatalf("create employee 2: code=%d message=%s", createEnv2.Code, createEnv2.Message)
	}
	var emp2 struct{ ID string `json:"id"` }
	testutil.DecodeData(t, createEnv2, &emp2)

	contractID2 := uuid.NewString()
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employee_contract").Data(g.Map{
			"id": contractID2, "tenant_id": tenant.ID, "employee_id": emp2.ID,
			"employment_contract_id": targetContractTypeID, "contract_from": joinDateStr, "contract_to": contractToStr,
			"duration": 6, "status": "ACTIVE", "basic_salary": 350.0,
			"created_by": hrAdminID, "updated_by": hrAdminID,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed active contract 2: %v", err)
	}

	startDate := contractTo.AddDate(0, 0, 1).Format("2006-01-02")
	renewEnv := testutil.Request(t, "POST", "/api/v1/workforce/contracts/batch-renew", hrAdminToken, map[string]any{
		"items": []map[string]any{
			{
				"employee_id":               emp1.ID,
				"current_contract_id":       contractID1,
				"target_contract_type_id":   targetContractTypeID,
				"start_date":                startDate,
			},
			{
				"employee_id":               emp2.ID,
				"current_contract_id":       contractID2,
				"target_contract_type_id":   targetContractTypeID,
				"start_date":                startDate,
			},
		},
		"change_reason": "Batch renew wage floor test",
	})
	if renewEnv.Code != 0 {
		t.Fatalf("batch-renew: code=%d message=%s", renewEnv.Code, renewEnv.Message)
	}
	var res struct {
		RenewedIDs []string `json:"renewed_ids"`
	}
	testutil.DecodeData(t, renewEnv, &res)
	if len(res.RenewedIDs) != 2 {
		t.Fatalf("expected 2 renewed contract ids, got %d: %+v", len(res.RenewedIDs), res.RenewedIDs)
	}

	// Verify Employee 1 got floored to 280.0
	var newContract1, emp1Row gdb.Record
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		var err error
		newContract1, err = dbkit.Model(ctx, "tbl_employee_contract").Where("id", res.RenewedIDs[0]).One()
		if err != nil {
			return err
		}
		emp1Row, err = dbkit.Model(ctx, "employees").Where("id", emp1.ID).One()
		return err
	})
	if err != nil {
		t.Fatalf("load renewed data 1: %v", err)
	}
	if newContract1["basic_salary"].Float64() != 280.0 {
		t.Fatalf("expected employee 1 renewed basic_salary=280.0 (floored), got %f", newContract1["basic_salary"].Float64())
	}
	if emp1Row["basic_wage_monthly"].Float64() != 280.0 {
		t.Fatalf("expected employee 1 profile basic_wage_monthly=280.0, got %f", emp1Row["basic_wage_monthly"].Float64())
	}

	// Verify Employee 2 remained at 350.0
	var newContract2, emp2Row gdb.Record
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		var err error
		newContract2, err = dbkit.Model(ctx, "tbl_employee_contract").Where("id", res.RenewedIDs[1]).One()
		if err != nil {
			return err
		}
		emp2Row, err = dbkit.Model(ctx, "employees").Where("id", emp2.ID).One()
		return err
	})
	if err != nil {
		t.Fatalf("load renewed data 2: %v", err)
	}
	if newContract2["basic_salary"].Float64() != 350.0 {
		t.Fatalf("expected employee 2 renewed basic_salary=350.0 (preserved above floor), got %f", newContract2["basic_salary"].Float64())
	}
	if emp2Row["basic_wage_monthly"].Float64() != 350.0 {
		t.Fatalf("expected employee 2 profile basic_wage_monthly=350.0, got %f", emp2Row["basic_wage_monthly"].Float64())
	}
}

