// Command backfill-contract-history is the one-time-per-environment step that populates
// tbl_employee_contract for employees who have none at all — see
// workforce.BackfillEmployeeContractHistory's doc comment for why the gap exists (Create() never
// inserts an initial contract row) and how the chain is reconstructed (walking join_date forward
// via the same decideNextContract decision core the live suggestion/renewal endpoints use). Safe
// to re-run: only employees with zero existing contract rows are touched.
//
// Run from the repo root: `go run ./hack/backfill-contract-history`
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

	results, err := workforce.BackfillEmployeeContractHistory(ctx)
	for _, r := range results {
		log.Printf("tenant=%s employees_backfilled=%d", r.TenantID, r.Backfilled)
	}
	if err != nil {
		log.Fatalf("backfill contract history: %v", err)
	}
	log.Println("backfill contract history complete")
}
