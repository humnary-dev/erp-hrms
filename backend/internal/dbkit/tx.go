// Package dbkit is the single place every mutating (and most reading) database access in this
// module goes through, so tenant isolation, PII encryption, and audit logging happen exactly once
// instead of being re-implemented — or forgotten — in each logic package. Nothing outside this
// package should call g.DB() directly for workforce-domain tables.
package dbkit

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// ErrNoTenant is returned when a caller tries to run a tenant-scoped transaction without a
// resolved tenant in context — i.e. the tenant resolution middleware didn't run, or ran and
// legitimately found no tenant (e.g. a probe/health endpoint). Failing loudly here is the
// application-level backstop to RLS's fail-closed behavior (§ migration 000020's doc comment):
// better to reject the request than to silently open a transaction RLS will zero-row anyway.
var ErrNoTenant = fmt.Errorf("dbkit: no tenant resolved in request context")

// Transaction opens a DB transaction, immediately sets the Postgres session variable RLS policies
// check (app.current_tenant) from the tenant already resolved onto ctx by the tenant-resolution
// middleware, then runs fn. Every mutating repository call for tenant-scoped tables must go
// through this (or WithModel within an existing one) — that's what makes "no service-layer code
// should ever need to remember to filter by tenant_id manually" (Phase 2 todo) actually true: the
// filtering happens in Postgres itself via RLS, not in Go.
//
// set_config(..., true) rather than a bare `SET LOCAL app.current_tenant = '<id>'` string because
// the latter can't be parameter-bound — set_config's third argument (is_local=true) gives the same
// transaction-scoped lifetime SET LOCAL would, but through a normal parameterized function call.
func Transaction(ctx context.Context, fn func(ctx context.Context) error) error {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return ErrNoTenant
	}
	return g.DB().Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		if _, err := tx.Exec(`SELECT set_config('app.current_tenant', ?, true)`, tenantID); err != nil {
			return fmt.Errorf("dbkit: set tenant session var: %w", err)
		}
		return fn(ctx)
	})
}

// TransactionAsRole behaves like Transaction but sets app.current_tenant to an explicit tenant ID
// instead of reading one from ctx. Reserved for system-level jobs that legitimately act across (or
// outside) normal request scope — e.g. the outbox relay worker draining every tenant's events, or
// seed/migration tooling. Ordinary request-handling logic should use Transaction.
func TransactionAsRole(ctx context.Context, tenantID string, fn func(ctx context.Context) error) error {
	if tenantID == "" {
		return ErrNoTenant
	}
	return g.DB().Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		if _, err := tx.Exec(`SELECT set_config('app.current_tenant', ?, true)`, tenantID); err != nil {
			return fmt.Errorf("dbkit: set tenant session var: %w", err)
		}
		return fn(ctx)
	})
}
