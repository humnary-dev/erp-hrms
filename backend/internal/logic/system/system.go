// Package system implements service.ISystem.
package system

import (
	"context"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/system"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type sSystem struct{}

func init() {
	service.RegisterSystem(New())
}

func New() *sSystem {
	return &sSystem{}
}

func (s *sSystem) Healthz(ctx context.Context, req *v1.HealthzReq) (res *v1.HealthzRes, err error) {
	res = &v1.HealthzRes{Status: "ok"}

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
