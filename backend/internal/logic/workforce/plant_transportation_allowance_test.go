// External test package (not `package workforce`): internal/testutil transitively imports
// internal/cmd, which blank-imports internal/logic/workforce to register its service
// implementations — a white-box test file living inside package workforce would make that an
// import cycle. Same reasoning as empcode_race_test.go and settings_rls_integration_test.go.
//
// Exercises plant_transportation_allowance_setting's effective-dating logic (migration 000040,
// todos/Plant_Settings_Policy_Groups_backend.md Phase 2) against a real Postgres — the
// close-current/insert-new pattern copied from plant_payroll_currency_service.go, which itself has
// no dedicated test, so this is the first real coverage of that pattern's conflict/close-date
// behavior in this codebase.
package workforce_test

import (
	"testing"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/internal/testutil"

	_ "github.com/factoryhrms/hrms-backend/internal/cmd"
)

func TestPlantTransportationAllowanceEffectiveDatingAndRLS(t *testing.T) {
	ctx := testutil.Setup(t)
	tenant := testutil.NewTenant(t, ctx)
	userID, _ := testutil.NewUser(t, ctx, tenant.ID, "HR_ADMIN")
	ctx = reqctx.WithTenantID(ctx, tenant.ID)
	ctx = reqctx.WithUserID(ctx, userID)

	otherTenant := testutil.NewTenant(t, ctx)
	otherUserID, _ := testutil.NewUser(t, ctx, otherTenant.ID, "HR_ADMIN")
	otherCtx := reqctx.WithUserID(reqctx.WithTenantID(ctx, otherTenant.ID), otherUserID)

	// No row configured yet — Get must return the empty shape, not error.
	empty, err := service.PlantTransportationAllowance().Get(ctx, &v1.PlantTransportationAllowanceGetReq{PlantID: tenant.PlantID})
	if err != nil {
		t.Fatalf("Get before Put failed: %v", err)
	}
	if empty.TransportationAmount != 0 || empty.ID != "" {
		t.Fatalf("expected empty shape before any row exists, got %+v", empty)
	}

	putRes, err := service.PlantTransportationAllowance().Put(ctx, &v1.PlantTransportationAllowancePutReq{
		PlantID:              tenant.PlantID,
		TransportationAmount: 10,
		ValidFrom:            "2026-01-01",
	})
	if err != nil {
		t.Fatalf("first Put failed: %v", err)
	}

	got, err := service.PlantTransportationAllowance().Get(ctx, &v1.PlantTransportationAllowanceGetReq{PlantID: tenant.PlantID})
	if err != nil {
		t.Fatalf("Get after first Put failed: %v", err)
	}
	if got.ID != putRes.ID || got.TransportationAmount != 10 || got.NormalWorkingDayThreshold != 13 {
		t.Fatalf("Get after first Put returned unexpected values (want default threshold 13): %+v", got)
	}

	// A valid_from on or before the current row's must be rejected as a conflict.
	if _, err := service.PlantTransportationAllowance().Put(ctx, &v1.PlantTransportationAllowancePutReq{
		PlantID:              tenant.PlantID,
		TransportationAmount: 12,
		ValidFrom:            "2026-01-01",
	}); err == nil {
		t.Fatal("expected conflict on non-increasing valid_from, got nil error")
	}

	// A later valid_from closes the current row and opens a new one.
	secondPut, err := service.PlantTransportationAllowance().Put(ctx, &v1.PlantTransportationAllowancePutReq{
		PlantID:                   tenant.PlantID,
		TransportationAmount:      15,
		NormalWorkingDayThreshold: 10,
		ValidFrom:                 "2026-02-01",
	})
	if err != nil {
		t.Fatalf("second Put failed: %v", err)
	}

	got2, err := service.PlantTransportationAllowance().Get(ctx, &v1.PlantTransportationAllowanceGetReq{PlantID: tenant.PlantID})
	if err != nil {
		t.Fatalf("Get after second Put failed: %v", err)
	}
	if got2.ID != secondPut.ID || got2.TransportationAmount != 15 || got2.NormalWorkingDayThreshold != 10 {
		t.Fatalf("Get after second Put returned stale/wrong values: %+v", got2)
	}

	hist, err := service.PlantTransportationAllowance().History(ctx, &v1.PlantTransportationAllowanceHistoryGetReq{PlantID: tenant.PlantID})
	if err != nil {
		t.Fatalf("History failed: %v", err)
	}
	if len(hist.Items) != 2 {
		t.Fatalf("expected 2 history rows (closed + current), got %d: %+v", len(hist.Items), hist.Items)
	}
	var closedRow *v1.PlantTransportationAllowanceHistoryItem
	for i := range hist.Items {
		if hist.Items[i].ID == putRes.ID {
			closedRow = &hist.Items[i]
		}
	}
	if closedRow == nil {
		t.Fatalf("first row missing from history: %+v", hist.Items)
	}
	if closedRow.ValidTo != "2026-01-31" {
		t.Fatalf("expected first row closed the day before the second's valid_from (2026-01-31), got valid_to=%q", closedRow.ValidTo)
	}

	// The other tenant's own plant must still see the empty shape — it has no row of its own, and
	// FORCE RLS on plant_transportation_allowance_setting means it can never resolve this tenant's.
	otherEmpty, err := service.PlantTransportationAllowance().Get(otherCtx, &v1.PlantTransportationAllowanceGetReq{PlantID: otherTenant.PlantID})
	if err != nil {
		t.Fatalf("other tenant Get failed: %v", err)
	}
	if otherEmpty.TransportationAmount != 0 || otherEmpty.ID != "" {
		t.Fatalf("cross-tenant leak: other tenant saw a configured row: %+v", otherEmpty)
	}
}
