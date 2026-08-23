# Multi-Tenancy Strategy — MOD-01 HRM Workforce

Per `infra/INFRA-01_SaaS_MultiTenant_Architecture.md`'s Pool/Silo split. This document is the
concrete decision for how MOD-01's own DB layer honors that split, since the infra doc describes the
platform (K8s namespaces, provisioning) but not the application-level tenancy mechanism.

## Decision: every table carries `tenant_id`; RLS is the enforcement boundary for Pool tier

Every table in `manifest/sql/migrations` has a `tenant_id UUID NOT NULL REFERENCES tenants(id)`
column (already specified in §3 DATA MODEL for all 25 tables) — **regardless of tier**. This keeps
one migration set and one Go codebase for both tiers rather than forking behavior:

- **Silo tier** (Starter/Professional/Enterprise): the application DB is already dedicated to one
  tenant (`infra/INFRA-01...md` §1.1). `tenant_id` is still populated on every row for consistency
  and so the same queries/RLS policies work unmodified if a tenant is ever migrated pool → silo,
  but cross-tenant leakage is structurally impossible here — there's only one tenant's data in the
  DB. A tenant operating multiple plants keeps all of them in this one database, scoped by
  `plant_id`, not `tenant_id` — plants are never a database boundary (`db-blueprint/01-core-shared.md`).
- **Pool tier** (Trial only, `infra/INFRA-01...md` §1.1): multiple tenants share one DB.
  `tenant_id` + Postgres Row-Level Security is the enforcement boundary — see below.
- **Self-hosted** (`infra/INFRA-01...md` §1.2, Silo tier only): identical to platform-managed Silo
  from this document's perspective — a dedicated, single-tenant database, just operated on the
  customer's own infrastructure instead of ours. Nothing in the RLS/tenant_id design below changes
  for self-hosted; the only new surface is the license phone-home job (`internal/license`, not yet
  built — §2.4 of the infra doc), which is a separate outbound call unrelated to how requests get
  scoped to a tenant inside this DB.

## RLS mechanism (migration `000020`, Phase 1 last)

Every table gets one policy:

```sql
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON <table>
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
```

`current_setting('app.current_tenant', true)` — the `true` second argument makes it return NULL
instead of erroring when unset, so a connection that forgets to set it fails closed (no rows match
`tenant_id = NULL`) rather than erroring in a way that might get caught-and-ignored somewhere. RLS
applies to the table owner too *unless* `FORCE ROW LEVEL SECURITY` is also set — migration 000020
sets that as well, since the app's DB role should never get an implicit bypass.

## Where `app.current_tenant` gets set

Phase 2's tenant resolution middleware (`internal/middleware/tenant.go`, not yet built in this pass)
extracts the tenant from the JWT claim or subdomain, then issues `SET LOCAL app.current_tenant = $1`
as the **first statement inside the transaction** wrapping every request. `SET LOCAL` scopes the
setting to the current transaction only — it can't leak across pooled connections between requests,
which a plain `SET` (session-scoped) could under `gdb`'s connection pooling.

Consequence for every future service/logic function: **never add a manual `WHERE tenant_id = ?`
clause.** If RLS is doing its job, that clause is redundant at best and, if it's ever wrong (a copy-
pasted `tenant_id` from the wrong variable), redundant-and-wrong in a way that RLS would have caught
were it not for the explicit filter appearing to satisfy code review. Manual filtering only becomes
necessary in one exception: **jobs/queries that intentionally run across tenants** (a platform-level
admin report, the outbox relay worker draining every tenant's events) — those run as a separate DB
role with `BYPASSRLS`, explicitly, not by omitting the tenant filter on the normal app role.

## Why not schema-per-tenant or a Postgres role per tenant

Both were considered and rejected for the Pool tier specifically:

- **Schema-per-tenant** (`tenant_<slug>.employees`, ...) means every migration runs N times (once
  per tenant schema) and connection pooling has to route to the right `search_path` per request —
  more moving parts than one shared schema + RLS, for a tier whose whole point (Trial/Starter, <100
  employees) is to be cheap and simple to operate.
- **Role-per-tenant** (a distinct Postgres role per tenant, enforced via `GRANT`) doesn't scale
  connection-pool-wise — pgbouncer/pgpool transaction pooling breaks down once role switching is
  needed per-request at any real concurrency, which RLS with `SET LOCAL` avoids entirely.

## Silo tier's local `tenants` row

`db-blueprint/01-core-shared.md`'s note applies: even a Silo tenant's dedicated DB keeps a thin local
`tenants` row (id matches the Control Plane's `tenants.id`) so in-app FKs and RLS policies have
something to reference — the Control Plane's `tenants` table (billing, provisioning) is a completely
separate database per `infra/INFRA-01...md` §2, never shared with the application DB in either tier.
This applies identically to a self-hosted instance's local `tenants` row — it's the same
application DB/migration set either way, just with no network path back to the Control Plane except
the periodic license check-in.
