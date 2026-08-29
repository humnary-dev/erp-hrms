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

// TestEmployeePatch_BackfillsMissingContractHistory verifies Patch self-heals employees with zero
// tbl_employee_contract rows by calling the same generateContractChain path as the bulk backfill.
func TestEmployeePatch_BackfillsMissingContractHistory(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	probationID := uuid.NewString()
	fdcID := uuid.NewString()
	err := dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		if _, err := dbkit.Model(ctx, "tbl_employment_contract").Data(g.Map{
			"id": fdcID, "tenant_id": tenant.ID, "code": "FDC", "name": "Fixed Duration Contract (FDC)",
			"default_duration_months": 6, "is_active": true, "display_order": 3,
		}).Insert(); err != nil {
			return err
		}
		_, err := dbkit.Model(ctx, "tbl_employment_contract").Data(g.Map{
			"id": probationID, "tenant_id": tenant.ID, "code": "PROBATION", "name": "Probation",
			"default_duration_months": 2, "next_employment_contract_id": fdcID, "is_active": true, "display_order": 2,
		}).Insert()
		return err
	})
	if err != nil {
		t.Fatalf("seed probation/fdc contract types: %v", err)
	}

	joinDate := time.Now().AddDate(0, 0, -5).Format("2006-01-02")
	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken, map[string]any{
		"badge_no": "PCHBF01", "full_name": "Patch Contract Backfill Test",
		"date_of_birth": "1995-01-01", "national_id": "PCHBFID1", "mobile_primary": "+85512349101",
		"employment_contract_id": probationID, "basic_wage_monthly": 220.0,
		"join_date": joinDate, "plant_id": tenant.PlantID, "department_id": tenant.DepartmentID,
	})
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	// Simulate a pre-fix / edge-case employee: strip all contract history so Patch must backfill.
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employee_contract").Where("employee_id", created.ID).Delete()
		return err
	})
	if err != nil {
		t.Fatalf("delete contract history: %v", err)
	}

	patchEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+created.ID, hrAdminToken, map[string]any{
		"preferred_name": "Backfill Trigger",
		"change_reason":  "test patch backfill",
	})
	if patchEnv.Code != 0 {
		t.Fatalf("patch employee: code=%d message=%s", patchEnv.Code, patchEnv.Message)
	}

	var contractCount int
	var employmentContractID string
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		n, err := dbkit.Model(ctx, "tbl_employee_contract").Where("employee_id", created.ID).Count()
		if err != nil {
			return err
		}
		contractCount = n

		row, err := dbkit.Model(ctx, "employees").
			Fields("employment_contract_id").
			Where("id", created.ID).
			One()
		if err != nil {
			return err
		}
		employmentContractID = row["employment_contract_id"].String()
		return nil
	})
	if err != nil {
		t.Fatalf("load post-patch contract state: %v", err)
	}
	if contractCount == 0 {
		t.Fatal("expected Patch to backfill at least one tbl_employee_contract row")
	}
	if employmentContractID != probationID {
		t.Fatalf("expected employment_contract_id corrected to %s (current Probation stage), got %q",
			probationID, employmentContractID)
	}

	var activeFrom string
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "tbl_employee_contract").
			Where("employee_id", created.ID).
			Where("status", "ACTIVE").
			One()
		if err != nil {
			return err
		}
		activeFrom = row["contract_from"].String()
		return nil
	})
	if err != nil {
		t.Fatalf("load ACTIVE contract row: %v", err)
	}
	if activeFrom != joinDate {
		t.Fatalf("expected ACTIVE contract_from=%s, got %q", joinDate, activeFrom)
	}

	// Idempotent: a second Patch must not insert duplicate history.
	patchEnv2 := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+created.ID, hrAdminToken, map[string]any{
		"city":          "Phnom Penh",
		"change_reason": "second patch",
	})
	if patchEnv2.Code != 0 {
		t.Fatalf("second patch: code=%d message=%s", patchEnv2.Code, patchEnv2.Message)
	}
	err = dbkit.TransactionAsRole(ctx, tenant.ID, func(ctx context.Context) error {
		n, err := dbkit.Model(ctx, "tbl_employee_contract").Where("employee_id", created.ID).Count()
		if err != nil {
			return err
		}
		if n != contractCount {
			t.Fatalf("expected contract row count to stay %d after second patch, got %d", contractCount, n)
		}
		return nil
	})
	if err != nil {
		t.Fatalf("verify idempotency: %v", err)
	}
}
