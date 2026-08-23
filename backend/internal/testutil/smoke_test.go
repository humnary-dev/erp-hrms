package testutil

import (
	"testing"

	"github.com/gogf/gf/v2/frame/g"
)

// TestSetupSmoke only proves the harness itself works — real Postgres reachable and migrated, real
// KMS/S3/Redis reachable — before anything in Phase 7 builds on top of it.
func TestSetupSmoke(t *testing.T) {
	ctx := Setup(t)

	row, err := g.DB().Model("tenants").Ctx(ctx).Fields("count(*) as c").One()
	if err != nil {
		t.Fatalf("query tenants table: %v", err)
	}
	if row == nil {
		t.Fatal("expected a row back from count(*)")
	}
	t.Logf("tenants table reachable, count=%s", row["c"].String())
}
