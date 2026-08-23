# Position Master Data + Employee Position Fix — Backend Task List

**Source of truth:** [db-blueprint/03-workforce.md](../db-blueprint/03-workforce.md) §TBL_POSITION, §TBL_GRADE, §TBL_SKILL, §POSITION_HISTORY, §EMPLOYEES.
Two distinct problems bundled here since they're both "Position" gaps found in the same pass:

1. **No management API for the Position/Grade/Skill master lists** — only read-only dropdowns exist today.
2. **An employee's *current* position is unreadable from the employee record itself** — confirmed bug in `ApplyPositionChange`, plus a schema gap: `employees` has no `position_id` column at all, unlike its sibling `plant_id`/`department_id`/`line_id`/`shift_id`/`grade_id`. This was flagged as an open design question earlier in this project's history and is now being closed.

## Phase 1 — Position/Grade/Skill Master Data Management

Today `GET /positions`, `GET /skills`, `GET /grades` (`api/v1/workforce/position_compensation.go` "Dropdown master lists" section, backed by `position_compensation_jobhistory.go`'s shared `listRefBriefs` helper) are **read-only** — `{id, name}` pairs for populating `<select>` inputs. There is no way for HR_ADMIN to add a new job title, skill, or grade — the tenant is stuck with whatever was seeded. `tbl_grade` in particular already has `other_name`/`point` columns (§TBL_GRADE) that aren't even selected by the dropdown query today, let alone editable.

- [ ] **`POST/PATCH/DELETE /positions`** — `tbl_position` is `{id, name, tenant_id}` only (§TBL_POSITION), simplest of the three. Delete should probably soft-fail (409) if any `position_history`/`tbl_employee_job_history` row references it, rather than a hard FK-constraint 500 — check whether a `deleted_at`/`is_active` column is even needed here or a straight delete is fine given nothing else marks these `is_active` today.
- [ ] **`POST/PATCH/DELETE /grades`** — `tbl_grade` is `{id, name, other_name, point, tenant_id}`. `point` (ranking/weight used to compare grades for promotion/demotion, per the blueprint note) needs validation — likely unique per tenant, or at least sensible ordering, since two grades with the same `point` breaks "compare grades" logic anywhere that reads it.
- [ ] **`POST/PATCH/DELETE /skills`** — `tbl_skill` is `{id, name, tenant_id}`, same shape as positions.
- [ ] **RBAC** — `HR_ADMIN`/`SYSTEM_ADMIN` only for writes (matches every other master-config write in this codebase — `PROFILE_SETTING`, `EMPLOYEE_CODE_CONFIG`); reads stay open to whichever roles already hit the existing dropdown endpoints.
- [ ] **Product/IA note**: these three tables are schema-owned by the Workforce module (`db-blueprint/03-workforce.md`), not Core & Shared (`01-core-shared.md`) — unlike `plants`/`departments`/`production_lines`/`cost_centers`. Don't move the tables. What changes is presentation: group Position/Grade/Skill management alongside the existing Org Structure screens as a "Master Data" section (see the frontend task list) since that's where an HR_ADMIN actually goes looking for this kind of tenant-wide config, even though the DB migration stays in the same file/number range as the rest of MOD-01's workforce tables.

## Phase 2 — Fix: Employee's Current Position Isn't Readable From the Employee Record

Confirmed while investigating: `POST /employees/:id/positions` (`position_compensation_positions.go`'s `PositionCreate`, via `ApplyPositionChange` in `effectivedating.go`) already **accepts** `position_id` and correctly writes it into the new `position_history` row (`effectivedating.go` line ~96). The gap is entirely on the read side:

- [ ] **Migration: add `employees.position_id UUID REFERENCES tbl_position(id)`** — matches the existing denormalization pattern for `plant_id`/`department_id`/`line_id`/`shift_id`/`grade_id`/`reports_to_id` (all "denormalized current value, source of truth is position_history" per `db-blueprint/03-workforce.md` §EMPLOYEES). Also update `db-blueprint/03-workforce.md`'s `EMPLOYEES` table to list it — the blueprint itself has this same gap (`position_id` is conspicuously the one field on `POSITION_HISTORY` that never made it onto `EMPLOYEES`'s denormalized-columns list).
- [ ] **Backfill migration** — existing employees' `position_id` set from their current (`valid_to IS NULL`) `position_history` row.
- [ ] **Fix `effectivedating.go`'s `ApplyPositionChange`** — its `employeeUpdate` map (line ~112-129) syncs `plant_id`/`department_id`/`line_id`/`shift_id`/`grade_id`/`reports_to_id` back onto `employees` on every position change, but **not `position_id`**, despite it being written into `position_history` two lines above in the same function. Add the missing line — this is the actual bug, a one-line fix once the column exists.
- [ ] **Expose `Position` on `EmployeeListItem`/`EmployeeDetail`** (`api/v1/workforce/employees.go`) — both already have `Department`/`Plant`/`Line`/`Shift`/`Grade` as `*RefBrief`; add `Position *RefBrief` alongside them, sourced the same way (`employee_registry_service.go`'s `List`/`Get` ref-resolution, whitelist the new column same as the others at line ~30-31).
- [ ] **Re-verify** against the same live-verification bar the rest of MOD-01 backend used (`todos/MOD-01_HRM_Workforce_backend.md`'s Phase 7/curl-verification convention) — create an employee, run a position change with a `position_id`, confirm `GET /employees/:id` now returns it.
