package integrationtest

import (
	"testing"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// TestRLSCrossTenantIsolation is §9's "Integration: RLS policies actually block cross-tenant reads
// (create two tenants, assert isolation)". Both tenants' HR_ADMIN tokens are real JWTs against a
// real Postgres — the point of migration 000020's tenant_isolation policy is that tenant B's token
// simply cannot see tenant A's row, at the database level, regardless of what the API layer does or
// doesn't filter.
func TestRLSCrossTenantIsolation(t *testing.T) {
	ctx := testutil.Setup(t)
	testutil.StartServer(t, ctx)

	tenantA := testutil.NewTenant(t, ctx)
	tenantB := testutil.NewTenant(t, ctx)
	_, tokenA := testutil.NewUser(t, ctx, tenantA.ID, consts.RoleHRAdmin)
	_, tokenB := testutil.NewUser(t, ctx, tenantB.ID, consts.RoleHRAdmin)

	createEnv := testutil.Request(t, "POST", "/api/v1/workforce/employees", tokenA,
		newEmployeePayload(tenantA, "RLSA001", "RLSTENA1", "+85512350001"))
	if createEnv.Code != 0 {
		t.Fatalf("create employee in tenant A: code=%d message=%s", createEnv.Code, createEnv.Message)
	}
	var created struct {
		ID string `json:"id"`
	}
	testutil.DecodeData(t, createEnv, &created)

	t.Run("tenant B cannot GET tenant A's employee by id", func(t *testing.T) {
		env := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+created.ID, tokenB, nil)
		if env.Code != 404 {
			t.Errorf("want 404 (RLS makes the row invisible, same as not existing), got code=%d message=%s", env.Code, env.Message)
		}
	})

	t.Run("tenant B's employee list never contains tenant A's employee", func(t *testing.T) {
		env := testutil.Request(t, "GET", "/api/v1/workforce/employees?page_size=200", tokenB, nil)
		if env.Code != 0 {
			t.Fatalf("list employees as tenant B: code=%d message=%s", env.Code, env.Message)
		}
		var list struct {
			Data []struct {
				ID string `json:"id"`
			} `json:"data"`
		}
		testutil.DecodeData(t, env, &list)
		for _, row := range list.Data {
			if row.ID == created.ID {
				t.Fatalf("tenant B's employee list leaked tenant A's employee %s", created.ID)
			}
		}
	})

	t.Run("tenant A can still see its own employee", func(t *testing.T) {
		env := testutil.Request(t, "GET", "/api/v1/workforce/employees/"+created.ID, tokenA, nil)
		if env.Code != 0 {
			t.Errorf("tenant A should see its own employee: code=%d message=%s", env.Code, env.Message)
		}
	})
}
