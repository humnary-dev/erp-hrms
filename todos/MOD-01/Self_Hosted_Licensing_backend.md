# Self-Hosted Deployment & License Phone-Home — Task List

**Source of truth:** [infra/INFRA-01_SaaS_MultiTenant_Architecture.md](../infra/INFRA-01_SaaS_MultiTenant_Architecture.md) §1.2 (Hosting Mode), §2.1 (`hosting_mode`/`license_checkins` schema), §2.4 (phone-home API contract) — added 2026-08-15 per the tenancy-model discussion confirming: tenant stays company-level (multi-plant, one DB per tenant), Pool tier narrows to Trial-only, and Silo-tier tenants may now opt into self-hosting their own dedicated DB/infra.
**Also touches:** [backend/docs/MULTI_TENANCY.md](../backend/docs/MULTI_TENANCY.md) (updated same pass — no RLS/tenant_id design changes needed, self-hosted is DB-isolation-identical to platform-managed Silo).

This is new surface, not yet built anywhere — no `internal/license` package, no Control Plane `license_checkins` table/endpoint exist yet.

## Control Plane (`infra/control-plane/`)

- [ ] **`tenants.hosting_mode` column** (`PLATFORM_MANAGED` / `SELF_HOSTED`) — migration on the Control Plane DB (separate from the HRMS app DB, §2 of the infra doc). API-layer constraint: `SELF_HOSTED` only valid when `tier = 'SILO'`.
- [ ] **`license_checkins` table** — schema already drafted in INFRA-01 §2.1 (`tenant_id`, `instance_fingerprint`, `app_version`, `reported_employee_count`, `result`, `checked_in_at`).
- [ ] **`POST /v1/license/checkin`** — validates `tenant_id` exists and is active, checks `reported_employee_count` against the tenant's plan limit, writes a `license_checkins` row, returns `{result, plan, plan_employee_limit, next_checkin_due_by, grace_period_hours}` per §2.4's contract. Public-ish auth (tenant_id itself isn't a secret, but rate-limit per tenant_id to prevent enumeration/abuse).
- [ ] **Admin visibility** — `GET /tenants/:slug` (existing endpoint, §2.2) should surface `hosting_mode` + last successful check-in time, so ops can see a self-hosted tenant has gone dark before the customer notices.

## HRMS Backend (`backend/`)

- [ ] **`internal/license` package** — new, same periodic-worker shape as `internal/outboxrelay` (background goroutine, not request-serving). Only relevant/active when `APP_HOSTING_MODE=SELF_HOSTED` (new env var, no-op for platform-managed deployments since we already control their infra directly).
- [ ] **Check-in job** — every 24h: `SELECT count(*) FROM employees WHERE is_archived = false` (per tenant, since a self-hosted DB is single-tenant this is just a table count) → `POST` to Control Plane per §2.4 → cache the response (`plan`, `next_checkin_due_by`, `grace_period_hours`) locally, e.g. a small `license_state` table or a boot-time-loaded singleton row.
- [ ] **Grace-period degrade logic** — if `now() > last_successful_checkin + grace_period_hours`, flip the app into read-only mode: a middleware (sibling to `internal/middleware/auth.go`) that 403s write verbs (`POST`/`PATCH`/`PUT`/`DELETE`) with a distinct "license grace period expired" error, while `GET` routes keep working. `SUSPENDED`/`UNKNOWN_TENANT` results degrade immediately, no grace window.
- [ ] **Offline startup case** — first-ever boot with no cached check-in and no network reachable to the Control Plane needs a defined behavior (block startup entirely vs. a short bootstrap grace period) — not specified in the infra doc yet, flag for whoever picks this up.
- [ ] **Docker/Helm delivery for self-hosted operators** — `backend/Dockerfile` + `backend/docker-compose.yml` already exist and are close to self-hostable as-is (confirmed working in this project's own dev environment); needs a `values-self-hosted.yaml` in `infra/helm/hrms-tenant/` (referenced in INFRA-01 §5 but not yet created) that strips platform-side wiring (ExternalSecret/ArgoCD/our cert-manager issuer) and turns on `APP_HOSTING_MODE=SELF_HOSTED`.

## Explicitly Not Building Here

- Any UI/billing flow for a tenant to *self-serve* switching between platform-managed and self-hosted — per the infra doc, that's an operational migration (pg_dump/restore) today, not a self-service toggle.
- Encryption-at-rest / KMS story for a self-hosted customer's own Postgres — `utility/crypto`'s KMS envelope encryption (MOD-01 Phase 2) assumes an AWS KMS endpoint; a self-hosted customer without AWS access needs this addressed separately (flag, not scoped here).
