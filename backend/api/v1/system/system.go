// Package system holds request/response DTOs for operational (non-domain) endpoints — health
// checks today, readiness/metrics later — kept separate from api/v1/workforce since these aren't
// part of the §4 WORKFORCE API CONTRACT surface.
package system

import "github.com/gogf/gf/v2/frame/g"

type HealthzReq struct {
	g.Meta `path:"/healthz" method:"get" tags:"System" summary:"Liveness/readiness probe: DB connectivity + migration version"`
}

type HealthzRes struct {
	Status           string `json:"status"` // "ok" | "degraded"
	DBConnected      bool   `json:"db_connected"`
	MigrationVersion uint   `json:"migration_version"`
	MigrationDirty   bool   `json:"migration_dirty"`
	Pid              int    `json:"pid"`        // OS PID of the process serving this response
	StartedAt        string `json:"started_at"` // RFC3339, process start time — lets a caller
	// confirm they're actually hitting a freshly-restarted process rather than a stale one that
	// never died (kill_port/kill_pidfile silently no-op'd) and kept answering /healthz with 200.
}
