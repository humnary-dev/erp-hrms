package integrationtest

import (
	"context"
	"testing"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// TestContractNextSuggestion_ReadsExistingActiveContract guards against a regression where
// SuggestNextContract's active-contract lookup queried columns that don't exist on
// tbl_employee_contract (is_active/contract_start_date instead of the real status/contract_from)
// — the query errored, the error was swallowed, and the endpoint always behaved as if the employee
// had no contract on file, regardless of real history. See
// todos/MOD-01/Employee_Contract_History_Backfill_backend.md for the full writeup.
func TestContractNextSuggestion_ReadsExistingActiveContract(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	hrAdminID, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	// testutil.NewTenant only creates one PERMANENT contract type — add Probation and FDC
	// (chained Probation -> FDC) so decideNextContract has real stages to progress through.
	probationID := uuid.NewString()
	fdcID := uuid.NewString()
	err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		// FDC first — Probation's next_employment_contract_id FK needs FDC's row to already exist.
		if _, err := dbkit.Model(ctx, "tbl_employment_contract").Data(g.Map{
			"id": fdcID, "tenant_id": tenant.ID, "code": "FDC", "name": "Fixed Duration Contract (FDC)",
			"default_duration_months": 6, "is_active": true, "display_order": 3,
		}).Insert(); err != nil {
			return err
		}
		_, err := dbkit.Model(ctx, "tbl_employment_contract").Data(g.Map{
			"id": probationID, "tenant_id": tenant.ID, "code": "PROBATION", "name": "Probation",
			"next_employment_contract_id": fdcID, "is_active": true, "display_order": 2,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed probation/fdc contract types: %v", err)
	}

	// 70 days ago stays within the non-SYSTEM_ADMIN backdate window (effectivedating.go's 90-day
	// gate) while still landing the 2-month Probation stage's end date in the past.
	joinDate := time.Now().AddDate(0, 0, -70).Format("2006-01-02")
	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken, map[string]any{
		"badge_no": "CNSUG01", "full_name": "Contract Suggestion Test",
		"date_of_birth": "1995-01-01", "national_id": "CNSUGID1", "mobile_primary": "+85512349001",
		"employment_contract_id": probationID, "basic_wage_monthly": 200.0,
		"join_date": joinDate, "plant_id": tenant.PlantID, "department_id": tenant.DepartmentID,
	})
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	// Create() never inserts a tbl_employee_contract row itself (that gap is what
	// hack/backfill-contract-history exists to close) — insert one directly here to simulate an
	// employee who already has real history, ending 10 days ago (overdue for renewal).
	contractTo := time.Now().AddDate(0, 0, -10).Format("2006-01-02")
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employee_contract").Data(g.Map{
			"tenant_id": tenant.ID, "employee_id": created.ID, "employment_contract_id": probationID,
			"contract_from": joinDate, "contract_to": contractTo, "duration": 2, "status": "ACTIVE",
			"basic_salary": 200.0, "created_by": hrAdminID, "updated_by": hrAdminID,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed active contract row: %v", err)
	}

	sugEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+created.ID+"/contracts/next", hrAdminToken, nil)
	if sugEnv.Code != 0 {
		t.Fatalf("contracts/next: code=%d message=%s", sugEnv.Code, sugEnv.Message)
	}
	var suggestion struct {
		CurrentContractFrom string `json:"current_contract_from"`
		CurrentContractTo   string `json:"current_contract_to"`
		SuggestedType       struct {
			Code string `json:"code"`
		} `json:"suggested_contract_type"`
		RecommendationReason string `json:"recommendation_reason"`
	}
	testutil.DecodeData(t, sugEnv, &suggestion)

	// The bug's symptom: these come back empty and the reason claims "no contract on file" even
	// though a real ACTIVE row exists.
	if suggestion.CurrentContractFrom != joinDate {
		t.Fatalf("expected current_contract_from=%s (from the real ACTIVE row), got %q — reason: %q",
			joinDate, suggestion.CurrentContractFrom, suggestion.RecommendationReason)
	}
	if suggestion.CurrentContractTo != contractTo {
		t.Fatalf("expected current_contract_to=%s, got %q", contractTo, suggestion.CurrentContractTo)
	}
	if suggestion.SuggestedType.Code != "FDC" {
		t.Fatalf("expected Probation's configured next type (FDC), got %q — reason: %q",
			suggestion.SuggestedType.Code, suggestion.RecommendationReason)
	}
}
