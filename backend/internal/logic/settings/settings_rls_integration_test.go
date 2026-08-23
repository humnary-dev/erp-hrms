// External test package (not `package settings`): internal/testutil transitively imports
// internal/cmd, which blank-imports internal/logic/settings to register its service
// implementations — a white-box test file living inside package settings would make that an
// import cycle. Every identifier this file needs is already exported.
//
// This file exercises the Settings Module's tenant-scoped tables against a real Postgres
// (testutil.Setup's testcontainer), not mocks — it caught two real bugs during development that a
// DTO-field-assignment test (settings_policy_test.go) never would: (1) migration 000030 created
// these 7 tables without ever enabling RLS on them (000020_rls_policies.up.sql's tenant_tables
// array predates them), so every tenant could read/write every other tenant's payroll policy
// config; fixed by 000034_settings_module_rls.up.sql. (2) the tiered-schedule Create methods used
// res.LastInsertId(), a MySQL auto-increment concept that doesn't apply to Postgres tables with a
// UUID PK default — it silently returned "0" as the created row's ID instead of erroring.
package settings_test

import (
	"testing"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/settings"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/internal/testutil"

	_ "github.com/factoryhrms/hrms-backend/internal/cmd"
)

func TestTieredScheduleRLSAndCRUD(t *testing.T) {
	ctx := testutil.Setup(t)
	tenant := testutil.NewTenant(t, ctx)
	userID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_ADMIN")
	ctx = reqctx.WithTenantID(ctx, tenant.ID)
	ctx = reqctx.WithUserID(ctx, userID)

	otherTenant := testutil.NewTenant(t, ctx)
	otherUserID, _ := testutil.NewUser(t, ctx, otherTenant.ID, "HR_ADMIN")
	otherCtx := reqctx.WithUserID(reqctx.WithTenantID(ctx, otherTenant.ID), otherUserID)
	otherGet, err := service.SettingsPolicy().AnnualLeaveEntitleTiersGet(otherCtx, &v1.AnnualLeaveEntitleTiersGetReq{})
	if err != nil {
		t.Fatalf("other tenant Get failed: %v", err)
	}
	if len(otherGet.Data) != 1 {
		t.Fatalf("expected other tenant to only see its own seeded row, got %d rows: %+v", len(otherGet.Data), otherGet.Data)
	}

	getRes, err := service.SettingsPolicy().AnnualLeaveEntitleTiersGet(ctx, &v1.AnnualLeaveEntitleTiersGetReq{})
	if err != nil {
		t.Fatalf("Get failed: %v", err)
	}
	t.Logf("tiers before create: %+v", getRes.Data)

	createRes, err := service.SettingsPolicy().AnnualLeaveEntitleTierCreate(ctx, &v1.AnnualLeaveEntitleTierCreateReq{
		StartYear: 3, AnnualLeaveAmountPerYear: 21,
	})
	if err != nil {
		t.Fatalf("Create failed: %v", err)
	}
	t.Logf("created id: %s", createRes.ID)

	getRes2, err := service.SettingsPolicy().AnnualLeaveEntitleTiersGet(ctx, &v1.AnnualLeaveEntitleTiersGetReq{})
	if err != nil {
		t.Fatalf("Get2 failed: %v", err)
	}
	t.Logf("tiers after create: %+v", getRes2.Data)
	if len(getRes2.Data) != len(getRes.Data)+1 {
		t.Fatalf("expected one more row after create: before=%d after=%d", len(getRes.Data), len(getRes2.Data))
	}

	_, err = service.SettingsPolicy().AnnualLeaveEntitleTierUpdate(ctx, &v1.AnnualLeaveEntitleTierUpdateReq{
		ID: createRes.ID, StartYear: 3, AnnualLeaveAmountPerYear: 25,
	})
	if err != nil {
		t.Fatalf("Update failed: %v", err)
	}

	// Cross-tenant: the other tenant must not be able to update/delete this tenant's row.
	_, err = service.SettingsPolicy().AnnualLeaveEntitleTierUpdate(otherCtx, &v1.AnnualLeaveEntitleTierUpdateReq{
		ID: createRes.ID, StartYear: 9, AnnualLeaveAmountPerYear: 99,
	})
	if err == nil {
		t.Fatal("expected cross-tenant Update to fail with not-found, got nil error")
	}
	t.Logf("cross-tenant Update correctly rejected: %v", err)

	_, err = service.SettingsPolicy().AnnualLeaveEntitleTierDelete(otherCtx, &v1.AnnualLeaveEntitleTierDeleteReq{ID: createRes.ID})
	if err == nil {
		t.Fatal("expected cross-tenant Delete to fail with not-found, got nil error")
	}
	t.Logf("cross-tenant Delete correctly rejected: %v", err)

	if _, err := service.SettingsPolicy().AnnualLeaveEntitleTierDelete(ctx, &v1.AnnualLeaveEntitleTierDeleteReq{ID: createRes.ID}); err != nil {
		t.Fatalf("own-tenant Delete failed: %v", err)
	}
}

func TestSingletonSettingRLSAndPutGet(t *testing.T) {
	ctx := testutil.Setup(t)
	tenant := testutil.NewTenant(t, ctx)
	userID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_ADMIN")
	ctx = reqctx.WithTenantID(ctx, tenant.ID)
	ctx = reqctx.WithUserID(ctx, userID)

	otherTenant := testutil.NewTenant(t, ctx)
	otherUserID, _ := testutil.NewUser(t, ctx, otherTenant.ID, "HR_ADMIN")
	otherCtx := reqctx.WithUserID(reqctx.WithTenantID(ctx, otherTenant.ID), otherUserID)

	if _, err := service.SettingsPolicy().SeniorityPaymentPut(ctx, &v1.SeniorityPaymentPutReq{
		SeniorityPaymentDayPerSemester: 10, MinimumWorkingDaysThreshold: 18, IsSeparated: false,
	}); err != nil {
		t.Fatalf("Put failed: %v", err)
	}

	got, err := service.SettingsPolicy().SeniorityPaymentGet(ctx, &v1.SeniorityPaymentGetReq{})
	if err != nil {
		t.Fatalf("Get failed: %v", err)
	}
	if got.SeniorityPaymentDayPerSemester != 10 || got.MinimumWorkingDaysThreshold != 18 || got.IsSeparated {
		t.Fatalf("Get after Put returned stale/wrong values: %+v", got)
	}

	// The other tenant must still see the table's built-in defaults, never this tenant's row.
	otherGot, err := service.SettingsPolicy().SeniorityPaymentGet(otherCtx, &v1.SeniorityPaymentGetReq{})
	if err != nil {
		t.Fatalf("other tenant Get failed: %v", err)
	}
	if otherGot.SeniorityPaymentDayPerSemester != 7.50 || otherGot.MinimumWorkingDaysThreshold != 21 || !otherGot.IsSeparated {
		t.Fatalf("cross-tenant leak: other tenant saw this tenant's values: %+v", otherGot)
	}
}

// TestAttendanceSettingRLSAndPutGet covers migration 000039 (todos/Plant_Settings_Policy_Groups_backend.md
// Phase 1) — RLS was enabled in the same migration this time (unlike 000030, which needed the
// separate 000034 backfill), so this asserts that got it right from the start.
func TestAttendanceSettingRLSAndPutGet(t *testing.T) {
	ctx := testutil.Setup(t)
	tenant := testutil.NewTenant(t, ctx)
	userID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_ADMIN")
	ctx = reqctx.WithTenantID(ctx, tenant.ID)
	ctx = reqctx.WithUserID(ctx, userID)

	otherTenant := testutil.NewTenant(t, ctx)
	otherUserID, _ := testutil.NewUser(t, ctx, otherTenant.ID, "HR_ADMIN")
	otherCtx := reqctx.WithUserID(reqctx.WithTenantID(ctx, otherTenant.ID), otherUserID)

	// No row exists yet for either tenant — Get must return the table's built-in defaults, not error.
	defaults, err := service.SettingsPolicy().AttendanceSettingGet(ctx, &v1.AttendanceSettingGetReq{})
	if err != nil {
		t.Fatalf("Get before Put failed: %v", err)
	}
	if defaults.FlexibleShift || !defaults.ComplianceFlagNormalDay || !defaults.ComplianceFlagSunday || !defaults.ComplianceFlagHoliday {
		t.Fatalf("unexpected defaults before any row exists: %+v", defaults)
	}

	if _, err := service.SettingsPolicy().AttendanceSettingPut(ctx, &v1.AttendanceSettingPutReq{
		FlexibleShift:                       true,
		ComplianceFlagNormalDay:             false,
		ComplianceFlagSunday:                true,
		ComplianceFlagHoliday:               true,
		AutoClearAttendanceLogAfterDownload: true,
	}); err != nil {
		t.Fatalf("Put failed: %v", err)
	}

	got, err := service.SettingsPolicy().AttendanceSettingGet(ctx, &v1.AttendanceSettingGetReq{})
	if err != nil {
		t.Fatalf("Get after Put failed: %v", err)
	}
	if !got.FlexibleShift || got.ComplianceFlagNormalDay || !got.AutoClearAttendanceLogAfterDownload {
		t.Fatalf("Get after Put returned stale/wrong values: %+v", got)
	}

	// The other tenant must still see the table's built-in defaults, never this tenant's row.
	otherGot, err := service.SettingsPolicy().AttendanceSettingGet(otherCtx, &v1.AttendanceSettingGetReq{})
	if err != nil {
		t.Fatalf("other tenant Get failed: %v", err)
	}
	if otherGot.FlexibleShift || !otherGot.ComplianceFlagNormalDay {
		t.Fatalf("cross-tenant leak: other tenant saw this tenant's values: %+v", otherGot)
	}
}
