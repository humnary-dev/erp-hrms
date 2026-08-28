# Position & Compensation List — Board with Period + Position/Skill/Grade Filters, Export & Report

**Source:** User, 2026-08-28, via `temp.md`: "create task create position & compensaction list with
filter period (this month, last month, last 15 days) and filter by position, skill, and grade, can
export and report." Task file only — no code changed yet.

**Status:** Done

---

## Ask

A cross-employee list/board of position & compensation data, filterable by:
- **Period** (this month / last month / last 15 days)
- **Position**, **skill**, and **grade**

...with **export** and **report** capability.

## Current state — confirmed by reading the code

**No tenant-wide Position & Compensation list/board exists today.** Everything under
`position_compensation_*.go` and `CompensationHistoryTab.tsx` is **per-employee** — a tab inside
`EmployeeDetailPage.tsx`, driven by `GET /employees/:id/positions`. There is no
`frontend/src/app/**/position*` or `**/compensation*` route, and no
`PositionCompensationList`/`PositionCompensationBoard` component anywhere in `frontend/src`. The
closest structural template for a new cross-employee board is
`frontend/src/components/workforce/contracts/ContractEvaluationBoard.tsx` (filters + list + row
actions + modals) — worth following its layout conventions since nothing position/comp-specific
exists yet.

**Related todos are further along than their checkbox state suggests** — re-verify current dev DB
state before assuming these are still open:
- `todos/MOD-01/Position_Management_backend.md` and `_frontend.md` (Position/Grade/Skill master CRUD,
  `employees.position_id`) — both fully implemented (`position_compensation.go:497-582`,
  `position_compensation_jobhistory.go:236-410`, `MasterDataManagementModal.tsx`).
- `todos/MOD-01/Employee_Pay_Grade_and_Skill_Bonus_Compensation_backend_frontend.md` — marked
  Complete.
- `todos/MOD-01/Position_Skill_Bonus_Zero_Not_Persisted_backend_frontend.md` — marked "Partially
  addressed": the loud-failure fix landed, but `tbl_payment_setting` seeding for the
  `POSITION_BONUS`/`SKILL_BONUS` codes was still an open item as of that doc. **Re-check this before
  building bonus columns into the new board** — if that seeding is still missing in the current dev
  DB, every bonus column on the new list would render `0` for everyone, which would look like a bug
  in the new board when it's actually this pre-existing gap.

**Data model — three separate master tables, joined through two different link tables, not a flat
record:**
- `tbl_position` (`id, name, other_name, default_position_bonus, evaluation_score_standard,
  display_order_no, tenant_id`).
- `tbl_grade` (`id, name, other_name, point, display_order_no, default_basic_wage_monthly,
  default_overtime_wage_per_hour, tenant_id`) — owns wage defaults.
- `tbl_skill` (`id, name, other_name, default_skill_bonus, display_order_no, tenant_id`).
- `employees` denormalizes only the **current** `position_id`/`grade_id` — **no `employees.skill_id`
  column exists at all.**
- Source of truth for history is the effective-dated `position_history` table
  (`plant_id, department_id, line_id, shift_id, grade_id, position_id, reports_to_id,
  basic_wage_monthly, overtime_basic_wage_monthly, valid_from, valid_to, change_reason` —
  `000004_position_history.up.sql`).
- Bonuses (including skill bonus) live in a *third* table, `tbl_employee_payment_setting`
  (effective-dated `employee_id, payment_setting_id, value, valid_from, valid_to`), joined to the
  `tbl_payment_setting` catalog by `code = 'SKILL_BONUS'`/`'POSITION_BONUS'`
  (see `loadActiveBonuses`, `backend/internal/logic/workforce/position_compensation_positions.go:126-145`).
  **A "filter by skill" query is a 3-table join** (skill master → payment-setting catalog →
  employee's currently-active payment-setting row), not a simple column filter.

**Open design gap worth flagging, not assuming an answer to:** `PositionHistoryCreateReq.SkillID`
(`backend/api/v1/workforce/position_compensation.go:47`) accepts a skill ID on write, but there is
**no column anywhere (`employees`, `position_history`) that actually stores "this employee's
assigned skill"** — skill only shows up indirectly via the active `SKILL_BONUS` payment-setting
line. So "filter by skill" for this board could mean either (a) "employees with an active
SKILL_BONUS bonus row for skill X" (the only thing actually queryable today), or (b) a first-class
skill assignment that isn't modeled at all yet. Confirm which is intended before implementing —
option (b) would require new schema, not just a new list page.

**Period filter — no backend bucket concept; "last 15 days" is new.** There's no server-side
named-period enum anywhere (checked `EmployeeListReq` and siblings) — every list endpoint just takes
a generic inclusive `_from`/`_to` date-range pair (e.g. `join_date_from`/`join_date_to`,
`backend/api/v1/workforce/employees.go:131-132`). All bucket semantics ("this month," "last month,"
etc.) are computed **client-side** and translated into that from/to pair —
`joinedFilterToRange()` (`frontend/src/components/workforce/WorkforceTable.tsx:56-80`) is the
pattern to copy, with a precedent for numeric buckets in the same file
(`ageBucketToRange()`, lines 39-52). No existing bucket set includes "last 15 days" — this is new
client-side logic (`from = today - 14 days`), needing no new backend param since the endpoint
already accepts an arbitrary from/to pair. Note this list's requested bucket set (this month / last
month / last 15 days) differs from the 5-day/10-day buckets used elsewhere in the app — confirm
that's intentional for this page specifically.

**Export/report — both patterns exist and are directly reusable, not greenfield:**
- **Excel export**: `POST /employees/export`
  (`backend/api/v1/workforce/employees.go:363-373`, `EmployeeExportReq{ReasonCode, EmployeeIDs,
  PlantID, DepartmentID, EmployeeStatus, Format}`) → `Export()` in
  `backend/internal/logic/workforce/employee_registry_export.go:39-245`. Uses `excelize/v2`,
  supports CSV/XLSX, tries a tenant `tbl_template` (`type='EMPLOYEE_LIST'`) first then falls back to
  a built-in sheet (`defaultExportColumns`, already includes `grade` and `position`), uploads to S3,
  returns a presigned URL, and writes one `AuditActionDataExport` row per record (reason-code
  required — PII compliance). Frontend: `ExportEmployeesModal.tsx`, wired from `RegistryToolbar.tsx`'s
  "Export Selected" button.
- **Report generation**: `SelectedActionsDropdown.tsx` + `PdfViewerModal` already wires 4 real
  report endpoints (Last Contract, ID Card, Labor Ministry, NSSF) through mutation hooks in
  `useEmployeeSubResources.ts`, falling back to HTML→LibreOffice PDF conversion
  (`pdfconvert.ToPDF`) when no per-employee template merge applies.
- The new board's export/report actions should follow this exact 3-piece shape: (a) a
  `*ExportReq`/`*PrintPdfReq` DTO in `api/v1/workforce/`, (b) an excelize sheet builder or
  HTML→LibreOffice PDF builder in `internal/logic/workforce/` uploading via `utility/storage`, (c) a
  frontend dropdown/modal following `SelectedActionsDropdown.tsx`/`ExportEmployeesModal.tsx`. A
  dedicated "position & compensation" report/export column set (position, grade, skill, wages,
  bonuses) would be new, but the plumbing is copy-adapt, not new architecture.

## Recommended solution shape

1. **Backend:** new list endpoint joining `employees`/`position_history` → `tbl_position`/`tbl_grade`
   → `tbl_employee_payment_setting`/`tbl_payment_setting` (for skill/position bonuses), with
   `position_id`, `grade_id`, `skill_id` (pending the open design question above), and
   `effective_date_from`/`effective_date_to` query params.
2. **Frontend:** new page (e.g. `/workforce/positions-compensation`), modeled on
   `ContractEvaluationBoard.tsx`'s filter/list/action layout, with a `joinedFilterToRange()`-style
   bucket selector (adding `"last_15_days"`) for the period filter and simple selects for
   position/grade (skill pending the design question).
3. **Export/report:** adapt the `Export()` / `SelectedActionsDropdown.tsx` patterns rather than
   building new generation plumbing.
4. **Before shipping bonus columns:** re-verify `tbl_payment_setting` seeding for
   `POSITION_BONUS`/`SKILL_BONUS` in the current dev DB per
   `Position_Skill_Bonus_Zero_Not_Persisted_backend_frontend.md`.

## Open questions

- [ ] What does "filter by skill" mean given there's no first-class skill-assignment column —
      "has an active SKILL_BONUS payment-setting row for skill X" (queryable today), or a real
      assignment concept that needs new schema?
- [ ] Is "position/grade/skill" meant as three independent filters (AND'd), or is this list actually
      one row per position-history entry (so "position" narrows which snapshot rows show, not which
      employees show)?
- [ ] Should this list show current state only (denormalized `employees.position_id`/`grade_id`), or
      full history (every `position_history` row, filterable by effective/period date) — the "period"
      filter only makes sense as a meaningful filter if it's the latter.
- [ ] What does "report" mean here specifically — an export file (reuse `Export()`), a printable
      document (new template type, following the `SelectedActionsDropdown.tsx` pattern), or
      something else?
