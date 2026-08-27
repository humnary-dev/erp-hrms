# Employee Field Changes — Audit Trail Verification

**Source:** User, 2026-08-27: "create task autofil 'auto trail verification' when user change any
field of employee." (read as: verify the audit trail is correctly/completely filled in whenever a
user changes any employee field.)

**Status:** Done

---

## Ask

Verify that changing **any** field on an employee record reliably produces a correct entry in the
audit trail — not just the fields that happen to be covered today. This is a verification/coverage
task, not a request to build new audit infrastructure (see "Current state" below — that already
exists and is already wired in).

## Current state — confirmed by reading the code, not guessing

- **Audit trail infra already exists and is mature**, not net-new:
  - Table `employee_audit_log` (`backend/manifest/sql/migrations/000009_employee_audit_log.up.sql`):
    `employee_id, action, field_name (nullable), old_value, new_value, changed_by, changed_at,
    change_reason, ip_address, user_agent, tenant_id`.
  - Package `backend/internal/audit/audit.go` exposes `LogFieldChange` (single field before/after),
    `LogRecordAction` (whole-record events like CREATE/TERMINATE/ARCHIVE/PII_ACCESS), and
    `DiffAndLog(ctx, employeeID, oldMap, newMap, changeReason)` — diffs two `map[string]any`
    snapshots and calls `LogFieldChange` per changed field. PII fields are encrypted before storage
    (`consts.EncryptedFields`) and decrypted for read via `DecryptIfPII`.
  - Action vocabulary is a closed const set in `backend/internal/consts/audit.go`.
  - Read endpoint: `backend/api/v1/workforce/audit.go` + `backend/internal/controller/workforce/audit.go`
    + `backend/internal/logic/workforce/audit_service.go`.
  - `backend/internal/logic/workforce/employee_registry_service.go` already calls
    `audit.DiffAndLog` on employee profile updates and national_id backfill.
  - The same `audit.LogFieldChange`/`LogRecordAction`/`DiffAndLog` helpers are also called from
    `bankaccount.go`, `paymentsetting.go`, `empcode_regen.go`, `pii_erasure.go`, `termination.go`,
    `disciplinary.go`/`disciplinary_service.go`, `documents_service.go`, `employee_photo.go`,
    `effectivedating.go` (logs to a separate `position_history` table for effective-dated changes),
    `retention.go`, and `employee_registry_reports.go`.

## Verification results (2026-08-27)

### Inventory — PATCH /employees/:id

`EmployeePatchReq` fields are 1:1 with the `setIfPresent` / `newValues` snapshot in
`employee_registry_service.go` Patch. No missing keys. Hash siblings (`mobile_*_hash`) are
intentionally excluded from the audit snapshot.

Create-once / other-path fields (not on PatchReq, by design):
`badge_no`, `date_of_birth`, `national_id` (backfill endpoint), `join_date`, org placement + wages
(via effective-dating / contract renew), `photo_url`, biometric flags, `is_archived`.

### Gaps found and fixed

| Path | Before | Fix |
|------|--------|-----|
| Family create/patch/delete | no audit | `LogRecordAction` (create/delete) + `DiffAndLog` with `family.*` / `telephone` fields (patch) |
| Job history create/patch/delete | no audit | same pattern with `job_history.*` |
| Union membership create/patch | no audit | `LogRecordAction` (create) + `DiffAndLog` `union.is_active` (patch) |
| Payment setting end | no audit | `LogFieldChange` on `payment_setting` |
| Contract evaluation / batch renew / worker accept syncing `employment_contract_id` + `basic_wage_monthly` | silent `employees` UPDATE | shared `syncEmployeeContractProfile` + `DiffAndLog` |

### Intentional two-table split (not a gap)

Effective-dated position/org/wage changes write to `position_history` and also leave a
`employee_audit_log` row with `field_name=position_history`. Confirmed intentional — not duplicated
as per-column DiffAndLog on the employees row for those fields.

### Frontend audit viewer

`AuditLogDrawer` + per-employee audit tab already read `GET /employees/:id/audit-log` /
`GET /audit-log` and display `field_name` / old / new. Out of backend verification scope; viewer
already surfaces whatever the backend logs.

### Tests added

`backend/internal/integrationtest/employee_audit_trail_test.go`:
- `TestEmployeePatchFieldAuditTrailCoverage` — every `EmployeePatchReq` field, one-at-a-time
- `TestNationalIDBackfillAudited` — dedicated national_id path
- `TestFamilyMutationAudited` — create / patch / delete

## Open questions — resolved

- [x] Full inventory of editable employee fields across call sites vs. what's captured.
- [x] `position_history`-routed fields stay on that table (+ summary audit row); not a gap.
- [x] Frontend audit viewer exists and displays logged fields (spot-check; not changed this pass).
