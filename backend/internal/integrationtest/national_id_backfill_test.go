package integrationtest

import (
	"context"
	"testing"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// blankNationalID simulates a legacy/bulk-imported employee row with no national_id (the real path
// that reaches PatchNationalID's blank-only guard) — raw g.DB() would trip the tenant_isolation RLS
// policy's USING clause with no app.current_tenant session var set, so this goes through
// dbkit.TransactionAsRole like testutil.NewTenant's own fixture inserts do.
func blankNationalID(t *testing.T, ctx context.Context, tenantID, employeeID string) {
	t.Helper()
	if err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		// national_id_hash is NOT NULL UNIQUE (real column, no per-tenant scoping) — can't blank it
		// to the same "" across multiple rows in one test, so give it a per-row placeholder instead;
		// only the plaintext national_id column drives PatchNationalID's blank-only guard.
		_, err := dbkit.Model(ctx, "employees").Where("id", employeeID).Data(g.Map{
			"national_id": "", "national_id_hash": "BLANK-" + employeeID,
		}).Update()
		return err
	}); err != nil {
		t.Fatalf("blank out national_id: %v", err)
	}
}

// TestNationalIDBackfill covers PATCH /employees/:id/national-id — the sole post-creation writer
// for the otherwise create-once-then-immutable national_id PII field (see EmployeePatchReq's
// exclusion comment). Exercises the blank-only guard and the hard-duplicate guard end to end
// against a real Postgres, including that the value round-trips through the crypto envelope
// (encrypted on write, decrypted correctly on the following GET).
func TestNationalIDBackfill(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)
	tenant := testutil.NewTenant(t, ctx)
	_, hrAdminToken := testutil.NewUser(t, ctx, tenant.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
		newEmployeePayload(tenant, "NIDBF01", "NIDBF001", "+85512377001"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var emp struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &emp)

	blankNationalID(t, ctx, tenant.ID, emp.ID)

	getEnv := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID, hrAdminToken, nil)
	var detail struct {
		NationalID string `json:"national_id"`
	}
	testutil.DecodeData(t, getEnv, &detail)
	if detail.NationalID != "" {
		t.Fatalf("expected blanked national_id, got %q", detail.NationalID)
	}

	t.Run("backfill on blank succeeds", func(t *testing.T) {
		patchEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp.ID+"/national-id", hrAdminToken,
			map[string]string{"national_id": "BACKFIL1"})
		if patchEnv.Code != 0 {
			t.Fatalf("backfill: code=%d message=%s", patchEnv.Code, patchEnv.Message)
		}

		getEnv2 := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID, hrAdminToken, nil)
		var detail2 struct {
			NationalID string `json:"national_id"`
		}
		testutil.DecodeData(t, getEnv2, &detail2)
		if detail2.NationalID != "BACKFIL1" {
			t.Fatalf("expected national_id=BACKFIL1 after backfill, got %q", detail2.NationalID)
		}
	})

	t.Run("second backfill attempt is refused (blank-only)", func(t *testing.T) {
		patchEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp.ID+"/national-id", hrAdminToken,
			map[string]string{"national_id": "NOWRITE1"})
		if patchEnv.Code == 0 {
			t.Fatalf("expected refusal on second backfill attempt, got code=0")
		}

		getEnv3 := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+emp.ID, hrAdminToken, nil)
		var detail3 struct {
			NationalID string `json:"national_id"`
		}
		testutil.DecodeData(t, getEnv3, &detail3)
		if detail3.NationalID != "BACKFIL1" {
			t.Fatalf("expected national_id to remain BACKFIL1, got %q", detail3.NationalID)
		}
	})

	t.Run("duplicate guard: backfill onto a second blank employee with a taken national_id is refused", func(t *testing.T) {
		createEnv2 := testutil.Request(t, "POST", "/api/v1/workforce/employees", hrAdminToken,
			newEmployeePayload(tenant, "NIDBF02", "NIDBF002", "+85512377002"))
		if createEnv2.Code != 0 {
			t.Fatalf("create employee2: code=%d message=%s", createEnv2.Code, createEnv2.Message)
		}
		var emp2 struct {
			ID string `json:"id"`
		}
		testutil.DecodeData(t, createEnv2, &emp2)
		blankNationalID(t, ctx, tenant.ID, emp2.ID)

		patchEnv := testutil.Request(t, "PATCH", "/api/v1/workforce/employees/"+emp2.ID+"/national-id", hrAdminToken,
			map[string]string{"national_id": "BACKFIL1"}) // already used by emp
		if patchEnv.Code == 0 {
			t.Fatalf("expected duplicate-guard refusal, got code=0")
		}
	})
}
