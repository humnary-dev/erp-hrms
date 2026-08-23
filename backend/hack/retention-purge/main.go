// Command retention-purge runs §8's statutory data-retention sweep once and exits: for every
// tenant, employees terminated more than internal/logic/workforce.RetentionPeriod (7 years) ago get
// pseudonymized exactly like a manual DPDP/GDPR erasure request, and their disciplinary records are
// pseudonymized on the same trigger (legal hold, §8 item 14). Intended to be invoked on a schedule
// (a k8s CronJob or host cron entry — daily is more than sufficient at a 7-year grain), not run
// continuously like hack/outbox-relay.
//
// Run from the repo root: `go run ./hack/retention-purge`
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

	results, err := workforce.RunRetentionPurge(ctx)
	for _, r := range results {
		log.Printf("tenant=%s employees_purged=%d disciplinary_records_purged=%d",
			r.TenantID, r.EmployeesPurged, r.DisciplinaryPurged)
	}
	if err != nil {
		log.Fatalf("retention purge: %v", err)
	}
	log.Println("retention purge complete")
}
