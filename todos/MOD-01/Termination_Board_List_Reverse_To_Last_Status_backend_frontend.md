# Termination Board — List View with Type/Period Filters + Reverse-Termination Action

**Source:** User, 2026-08-27: "create task to create termination board (easy to find termination
type, period filter, without notice)..termination list, if user wish remove termination record to
reverse back to last status (active, probation, perminent ....)". Task file only — no code changed
yet.

**Status:** Done

---

## Ask

1. A dedicated **Termination Board** page — a list/board of terminated employees that makes it easy
   to filter by:
   - **Termination type** (resigned / terminated / abandonment / redundant / etc.)
   - **Period** (date range on termination date)
   - **Without notice** (terminations that had no notice period)
2. From that list, an action to **remove a termination record**, reversing the employee back to
   their **last status before termination** (e.g. `ACTIVE`, `PROBATION`, ...) — not unconditionally
   to `ACTIVE`.

## Current state — confirmed by reading the code

**There is no termination list/board page today** — only a per-employee `TerminateModal.tsx` and
`ReinstateModal.tsx` reachable from `EmployeeDetailPage.tsx` (`frontend/src/components/workforce/
modals/`). The sidebar already anticipates this page: `frontend/src/components/layout/
Sidebar.tsx:63-64` has a "Terminations" section explicitly commented out — "omitted until real App
Router pages exist ... do not add dead `#` children." This board is exactly the page that comment is
waiting on.

**Backend termination logic** — `backend/internal/logic/workforce/termination.go`:
- `Terminate()` (line 42): sets `employees.employee_status = 'TERMINATED'` and inserts one row into
  `tbl_termination` (one-to-one with `employees`, per `000010_tbl_termination.up.sql`). Columns:
  `employee_id`, `notice_date` (nullable — a null `notice_date` is exactly the "without notice"
  signal the board's filter needs), `termination_date`, `termination_type`, `termination_reason`,
  `created_by`, `tenant_id`.
- `termination_type` enum (`termination.go:23-28`, DB check constraint in
  `000067_termination_type_add_redundant.up.sql`): `RESIGNED`, `TERMINATED`, `ABANDONMENT`,
  `REDUNDANT`.
- The employee list endpoint already supports filtering by `termination_type` when
  `employee_status=TERMINATED` (`backend/api/v1/workforce/employees.go:113-117`), and a
  `join_date_from`/`join_date_to` date-range filter pattern already exists on the same endpoint
  (`employees.go:131-132`) — the board's period filter should follow that same
  `termination_date_from`/`termination_date_to` param shape rather than inventing a new convention.
  No "without notice" filter param exists yet (`notice_date IS NULL`) — new.

**Reverse-termination gap — this is the real work, not just a list page.** `Reinstate()`
(`termination.go:96-125`) exists today but **unconditionally sets `employee_status = 'ACTIVE'`**
(line 106, and hardcoded again in the API response at
`backend/internal/logic/workforce/employee_registry_service.go:585`:
`&v1.EmployeeReinstateRes{ID: req.ID, EmployeeStatus: "ACTIVE"}`). It does not know, and cannot
currently know, what the employee's status was *before* termination:
- `Terminate()` overwrites `employee_status` directly with a plain `Update()` — the prior value is
  never captured anywhere (not on `tbl_termination`, not in the audit log).
- The audit entry `Terminate()` writes is `audit.LogRecordAction(ctx, ..., consts.AuditActionTerminate,
  ...)` (`termination.go:69`) — a whole-record action with `field_name`/`old_value`/`new_value` all
  null (see `employee_audit_log` schema, `000009_employee_audit_log.up.sql`). Nothing else in this
  path calls `audit.LogFieldChange` for `employee_status`, so there's no existing audit row to
  recover the prior value from either.
- **So today, `PROBATION` → terminate → reinstate silently produces `ACTIVE`, losing the probation
  state.** This is the concrete bug the user's "reverse back to last status" ask is describing, and
  the reason a plain "call Reinstate() from the new list" implementation would not satisfy the ask.

**Correction on status values named in the ask:** `employee_status` only has four values —
`ACTIVE`, `PROBATION`, `SUSPENDED`, `TERMINATED` (check constraint,
`000002_employees.up.sql:63`). **`PERMANENT` is not an `employee_status` value** — it's an
`employment_contract_types.code` (contract type, `000002_employees.up.sql:9`, e.g. PERMANENT,
PROBATION, FDC, TEMP, APPRENTICE, AGENCY). The user likely means "whatever `employee_status` the
employee had right before termination" (which in practice will be `ACTIVE`, `PROBATION`, or
`SUSPENDED`) — worth a quick confirmation before implementing, but not blocking: the fix is the
same either way (capture and restore the real prior `employee_status`), it just shouldn't be
mis-scoped as adding a `PERMANENT` employee_status.

**Existing permission to reuse:** `employees:reinstate` already gates the Reinstate action
(`EmployeeDetailPage.tsx:100`, `canReinstate`). The board's reverse action should reuse this same
permission rather than introducing a new one, per [[rbac_route_permission_pattern]] — keep GET
(board list) and POST (reverse) symmetric for whatever resource/permission this ends up under.

**Additional gaps confirmed by a second pass:**
- `tbl_termination.employee_id` has a **`UNIQUE` constraint** — it's a 1:1 table, not a history
  table (`000010_tbl_termination.up.sql:5,15`). If an employee is terminated, reversed, then
  terminated again later, this schema has no way to hold two termination facts — the second
  `Terminate()` insert would violate the unique constraint. This needs a decision (upsert/overwrite
  vs. move to a real history table) as part of this work, not just the list page.
- There is **no un-suspend/reactivate action anywhere** for `SUSPENDED` employees either — `Reinstate()`
  only reverses `TERMINATED`. Confirms this "restore prior status" capability is genuinely greenfield,
  not an existing pattern being extended.
- `TerminateModal.tsx`'s termination-type `<select>` and `frontend/src/lib/api/types.ts:633-635`
  are both missing `REDUNDANT` from the backend's 4-value enum (`RESIGNED`, `TERMINATED`,
  `ABANDONMENT`, `REDUNDANT`) — a pre-existing inconsistency. The board's type filter should include
  all 4 values, and this is a good time to fix the create-modal/type omission too.
- Reusable **period-filter convention**: `frontend/src/components/workforce/WorkforceTable.tsx:54-75`
  (`joinedFilterToRange()`) already converts preset buckets ("this_month", "last_month",
  "last_5_days", "last_10_days", "ALL") into `{ _from, _to }` params — the board's period filter
  should reuse this preset-bucket + explicit-date-range pattern rather than building a new one.
- Board structural reference is `frontend/src/components/workforce/contracts/ContractEvaluationBoard.tsx`
  (used from `frontend/src/app/(dashboard)/workforce/contracts/page.tsx`) — filters + list + row
  actions + modals, a reasonable template to follow.

## Recommended solution shape

1. **Backend: capture prior status at termination time.**
   - Add a `previous_status` column to `tbl_termination` (nullable-safe since it's set at insert
     time in the same transaction as the status flip), populated from `employees.employee_status`
     immediately before `Terminate()` overwrites it.
   - Update `Reinstate()` to accept the employee ID, look up `tbl_termination.previous_status` for
     that employee, and restore `employee_status` to that value instead of hardcoding `ACTIVE`
     (`termination.go:106`) — also fix the hardcoded `EmployeeStatus: "ACTIVE"` in
     `employee_registry_service.go:585` to reflect the real restored value.
   - Decide what "remove a termination record" means precisely: does reinstating also delete the
     `tbl_termination` row (undoing the historical fact), or does it stay (current `Reinstate()`
     comment at `termination.go:93-95` explicitly says reinstatement is "a new fact layered on top
     of the old one" and the historical row should survive)? The user's phrasing ("remove
     termination record to reverse back") suggests deletion, which conflicts with that existing
     design decision — **flag this as an open question**, don't silently pick one.

2. **Backend: list endpoint for the board.**
   - Either extend the existing employee list endpoint's `TERMINATED`-status path with the new
     `termination_date_from`/`termination_date_to` and `without_notice` (boolean, `notice_date IS
     NULL`) filters, or add a dedicated `/terminations` list endpoint joined against
     `tbl_termination` — follow whichever convention keeps parity with `TerminationType` filtering
     already on `employees.go:117`.

3. **Frontend: new Termination Board page.**
   - New route (e.g. `/workforce/terminations`), unblocking the sidebar's commented-out
     "Terminations" nav item (`Sidebar.tsx:64`).
   - Filter bar: termination type dropdown, period (date range) filter, "without notice" toggle —
     can follow the layout conventions of the existing Contract Evaluation Board
     (`frontend/src/components/workforce/ContractEvaluationBoard.tsx`) for metric-card +
     filterable-table structure.
   - Per-row action: "Reverse termination" — reuses `employees:reinstate` permission, likely a
     variant of `ReinstateModal.tsx` that surfaces what status the employee will be restored to
     (read from the new `previous_status`) rather than the current modal's implicit "back to
     Active" framing.

## Open questions

- [ ] **Does "remove termination record" mean delete the `tbl_termination` row, or just flip
      `employee_status` back (keeping history)?** Current `Reinstate()` design deliberately keeps
      the row for audit purposes (`termination.go:93-95`) — confirm before implementing, since it's
      a real behavior change either way.
- [ ] Confirm the "last status" concept only needs to cover `ACTIVE`/`PROBATION`/`SUSPENDED` (real
      `employee_status` values), not `PERMANENT` (which is a contract type, not a status) — see
      correction above.
- [ ] New dedicated `/terminations` endpoint vs. extending the existing employee-list endpoint's
      `TERMINATED` filters — pick one convention before implementing both backend and frontend.
- [ ] Is a `previous_status` column the right storage choice, or should this be reconstructed from
      an `employee_status` field-level audit entry (`audit.LogFieldChange`) written at
      termination time instead of a new column? Either works; the column is simpler and matches
      how `tbl_termination` already stores termination-time facts (`notice_date`, `termination_type`).
- [ ] `tbl_termination.employee_id` is currently `UNIQUE` (one row per employee, ever). Does this
      feature need to support terminate → reverse → terminate again for the same employee? If yes,
      the schema needs to change (drop the uniqueness, or move to a proper history table) — this is
      a bigger change than just adding `previous_status` and should be scoped explicitly.
