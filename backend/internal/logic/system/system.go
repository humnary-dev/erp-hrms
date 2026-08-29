// Package system implements service.ISystem.
package system

import (
	"context"
	"os"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/system"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type sSystem struct{}

// processStartedAt is captured once at package init (process boot), not per-request — it's what
// lets /healthz distinguish a freshly-restarted backend from a stale one that never actually died.
var processStartedAt = time.Now().UTC().Format(time.RFC3339)

func init() {
	service.RegisterSystem(New())
}

func New() *sSystem {
	return &sSystem{}
}

func (s *sSystem) Healthz(ctx context.Context, req *v1.HealthzReq) (res *v1.HealthzRes, err error) {
	res = &v1.HealthzRes{Status: "ok", Pid: os.Getpid(), StartedAt: processStartedAt}

	if pingErr := g.DB().PingMaster(); pingErr != nil {
		res.Status = "degraded"
		return res, nil
	}
	res.DBConnected = true

	// golang-migrate's own bookkeeping table — see manifest/sql/migrations and hack/migrate.go.
	// Missing table (fresh, unmigrated DB) is reported as version 0, not an error.
	record, queryErr := g.DB().GetOne(ctx,
		`SELECT version, dirty FROM schema_migrations ORDER BY version DESC LIMIT 1`,
	)
	if queryErr != nil || record.IsEmpty() {
		return res, nil
	}
	res.MigrationVersion = record["version"].Uint()
	res.MigrationDirty = record["dirty"].Bool()
	return res, nil
}
