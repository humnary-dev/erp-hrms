package testutil

import (
	"context"
	"fmt"
	"testing"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/middleware"
)

// Tenant is a freshly created tenant plus the minimal reference data (plant, department,
// employment contract) every employee-creating test needs — one per test (or subtest) keeps tests
// isolated from each other without truncating shared tables between runs, and lets a genuine
// cross-tenant RLS test create two of these and assert neither can see the other's rows.
type Tenant struct {
	ID                   string
	PlantID              string
	DepartmentID         string
	EmploymentContractID string
}

// NewTenant inserts a tenant row (unscoped — `tenants` carries no tenant_id and RLS migration
// 000020 deliberately excludes it) plus one plant/department/employment-contract, the last three
// via dbkit.TransactionAsRole since they ARE RLS-scoped: a plain insert with no
// app.current_tenant session var set would be rejected by the tenant_isolation policy's WITH CHECK,
// the same failure mode a real handler would hit if tenant-resolution middleware were skipped.
func NewTenant(tb testing.TB, ctx context.Context) *Tenant {
	tb.Helper()
	t := &Tenant{
		ID:                   uuid.NewString(),
		PlantID:              uuid.NewString(),
		DepartmentID:         uuid.NewString(),
		EmploymentContractID: uuid.NewString(),
	}

	if _, err := g.DB().Model("tenants").Ctx(ctx).Data(g.Map{
		"id": t.ID, "slug": "test-" + t.ID[:8], "company_name": "Test Co " + t.ID[:8],
		"plan": "ENTERPRISE", "is_active": true,
	}).Insert(); err != nil {
		tb.Fatalf("testutil: insert tenant: %v", err)
	}

	err := dbkit.TransactionAsRole(ctx, t.ID, func(ctx context.Context) error {
		if _, err := dbkit.Model(ctx, "plants").Data(g.Map{
			"id": t.PlantID, "tenant_id": t.ID, "code": "P1", "name": "Test Plant", "is_active": true,
		}).Insert(); err != nil {
			return err
		}
		if _, err := dbkit.Model(ctx, "departments").Data(g.Map{
			"id": t.DepartmentID, "tenant_id": t.ID, "plant_id": t.PlantID, "code": "D1",
			"name": "Test Department", "authorized_headcount": 100, "is_active": true,
		}).Insert(); err != nil {
			return err
		}
		if _, err := dbkit.Model(ctx, "tbl_employment_contract").Data(g.Map{
			"id": t.EmploymentContractID, "tenant_id": t.ID, "code": "PERMANENT", "name": "Permanent",
			"default_basic_wage_monthly": 250.00, "is_active": true, "display_order": 1,
		}).Insert(); err != nil {
			return err
		}
		// tenantsettings.Load errors hard with no fallback default if this row is missing (unlike
		// employee_code_config, which does default in-code) — every real tenant gets one via
		// dev_seed.sql's own INSERT INTO profile_setting; fixtures need the same, or every employee
		// create in a test would fail min-age validation before ever reaching business logic.
		if _, err := dbkit.Model(ctx, "profile_setting").Data(g.Map{"tenant_id": t.ID}).Insert(); err != nil {
			return err
		}
		// Statutory default entitlement tier every tenant starts with (todos/Settings_Module_backend.md
		// Phase 1) — mirrors dev_seed.sql's own seed row for annual_leave_entitle_setting.
		_, err := dbkit.Model(ctx, "annual_leave_entitle_setting").Data(g.Map{
			"tenant_id": t.ID, "start_year": 0, "annual_leave_amount_per_year": 18.00,
		}).Insert()
		return err
	})
	if err != nil {
		tb.Fatalf("testutil: seed tenant reference data: %v", err)
	}
	return t
}

// NewUser inserts a users row for the given tenant/role and mints a real JWT for it via
// middleware.GenerateAccessToken — the same function internal/middleware/auth.go's doc comment says
// exists "so tests/tooling can mint a token to exercise Auth/RBAC against".
func NewUser(tb testing.TB, ctx context.Context, tenantID, role string) (userID, token string) {
	tb.Helper()
	userID = uuid.NewString()
	err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "users").Data(g.Map{
			"id": userID, "tenant_id": tenantID, "email": userID + "@test.local",
			"full_name": "Test " + role, "role": role, "is_active": true,
		}).Insert()
		return err
	})
	if err != nil {
		tb.Fatalf("testutil: insert user: %v", err)
	}
	tok, err := middleware.GenerateAccessToken(ctx, userID, tenantID, role, "")
	if err != nil {
		tb.Fatalf("testutil: mint token: %v", err)
	}
	return userID, tok
}

// ActiveContractID returns the ACTIVE tbl_employee_contract row id for an employee. Employee Create
// now auto-inserts one initial contract row, so tests that need specific contract dates/fields
// should patch that row via PatchActiveContract rather than inserting a second ACTIVE row.
func ActiveContractID(tb testing.TB, ctx context.Context, tenantID, employeeID string) string {
	tb.Helper()
	var id string
	err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "tbl_employee_contract").
			Where("employee_id", employeeID).
			Where("status", "ACTIVE").
			One()
		if err != nil {
			return err
		}
		if row.IsEmpty() {
			return fmt.Errorf("no ACTIVE contract for employee %s", employeeID)
		}
		id = row["id"].String()
		return nil
	})
	if err != nil {
		tb.Fatalf("testutil: active contract id: %v", err)
	}
	return id
}

// PatchActiveContract updates the auto-created ACTIVE contract row for an employee and returns its id.
func PatchActiveContract(tb testing.TB, ctx context.Context, tenantID, employeeID string, patch g.Map) string {
	tb.Helper()
	id := ActiveContractID(tb, ctx, tenantID, employeeID)
	err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employee_contract").
			Where("id", id).
			Data(patch).
			Update()
		return err
	})
	if err != nil {
		tb.Fatalf("testutil: patch active contract: %v", err)
	}
	return id
}
