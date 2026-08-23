// Command backfill-mobile-hash is the one-time-per-environment step that populates
// employees.mobile_primary_hash/mobile_secondary_hash (migration 000072) for employee rows that
// existed before those columns did — see workforce.BackfillMobileHashes's doc comment for why this
// can't be done in pure SQL (mobile_primary is envelope-encrypted; only the app process can decrypt
// it to hash the plaintext). Safe to re-run: only rows with a NULL hash are touched.
//
// Run from the repo root, after applying migration 000072: `go run ./hack/backfill-mobile-hash`
package main

import (
	"log"

	"github.com/gogf/gf/v2/os/gctx"

	_ "github.com/gogf/gf/contrib/drivers/pgsql/v2" // registers the "pgsql" gdb driver

	"github.com/factoryhrms/hrms-backend/internal/boot"
	"github.com/factoryhrms/hrms-backend/internal/logic/workforce"
)

func main() {
	ctx := gctx.New()
	boot.InitConfig()
	boot.InitInfra(ctx)

	results, err := workforce.BackfillMobileHashes(ctx)
	for _, r := range results {
		log.Printf("tenant=%s employees_backfilled=%d", r.TenantID, r.Backfilled)
	}
	if err != nil {
		log.Fatalf("backfill mobile hash: %v", err)
	}
	log.Println("backfill mobile hash complete")
}
