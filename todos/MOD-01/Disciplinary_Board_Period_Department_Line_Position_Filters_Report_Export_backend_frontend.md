# Disciplinary Board — Period + Department/Line/Position Filters, Report & Excel Export

**Source:** User, 2026-08-28: "create task to create disciplinary records with period filter of
department, production-line, and position. it is together with report and exel export." Task file
only — no code changed yet. Must follow the two standing template rules already in memory
([[feedback_reports_need_templates]], [[feedback_exports_need_templates]]) — Report and Export
both need to be template-backed from day one, not hardcoded like the first three boards initially
were.

**Status:** Done

---

## Ask

A cross-employee board of disciplinary records, filterable by:
- **Period** (incident date range)
- **Department**, **production line**, **position**

...with **Report** (PDF) and **Excel Export** capability.

## Current state — confirmed by reading the code

**No cross-employee disciplinary board/list exists — everything today is per-employee only.**
`backend/api/v1/workforce/disciplinary.go` only has employee-scoped routes: `GET/POST
/employees/:id/disciplinary-records`, `GET/PATCH /employees/:id/disciplinary-records/:recordId`,
`.../approve`, `.../scan`, `.../scan/:docId/download`, `.../print` — every one of them requires an
`:id` (employee) path segment. `DisciplinaryController`
(`backend/internal/controller/workforce/disciplinary.go`) and `service.Disciplinary()`
(`backend/internal/logic/workforce/disciplinary_service.go`) have no list-across-employees method.
This is a new endpoint, same shape as the three boards already built (Termination, Position &
Compensation, Transfer).

**Table schema** (`employee_disciplinary_records`,
`backend/manifest/sql/migrations/000008_employee_disciplinary_records.up.sql`, plus
`000080_disciplinary_approval.up.sql`): `id, employee_id, record_type (VERBAL_WARNING /
WRITTEN_WARNING / SHOW_CAUSE_NOTICE / SUSPENSION / TERMINATION_NOTICE), severity (LOW/MEDIUM/
HIGH/CRITICAL), reference_no, incident_date, violation_summary, description, issued_by, issued_at,
acknowledged_by_employee, acknowledged_at, status (OPEN/UNDER_INVESTIGATION/CLOSED/APPEALED/
RESCINDED), resolution_notes, resolved_by, resolved_at, approved_by, approved_at, expiry_date,
tenant_id`. Indexed on `(employee_id, incident_date DESC)` and partially on `status`.

**Important: no `department_id`/`line_id`/`position_id` columns exist on this table at all.**
`DisciplinaryCreateReq.DepartmentID` (`disciplinary.go:33-40`) is required at creation time, but
it's only used to pick the right department-scoped counter row in
`disciplinary_reference_counters` (`000023_disciplinary_reference_counters.up.sql`, for generating
`reference_no` like `SP/2026/ASM3/0044`) — it is **not persisted onto the disciplinary record
itself**. Grepped the full column list above; confirmed absent. So the board's
department/line/position filters cannot join to columns stored on the record — they need to join
to the employee's own `department_id`/`line_id`/`position_id` on the `employees` table instead
(the employee's **current** assignment, not their assignment at the time of the incident). This is
the exact same simplification the Termination Board already made (`termination_board.go` joins
`e.department_id`/`e.plant_id` off `employees`, not an effective-dated snapshot) — follow that
precedent rather than trying to reconstruct historical position_history for this board too.

**A single-record, per-employee template mechanism already exists and should NOT be reused
directly for the board.** `disciplinaryService.PrintPdf`
(`backend/internal/logic/workforce/disciplinary_service.go:279+`) already looks up a
`DISCIPLINARY`-type `tbl_template` (mailmerge single-record ODT, same
`printSingleEmployeeReport`-style pattern as ID Card/NSSF/Labor Ministry). That's for printing
*one* disciplinary record. The new board Report is a **filtered list of many records** — same
"many rows" problem the Position & Compensation/Transfer/Termination board reports just solved via
`board_report_templates.go`'s `renderBoardReportHTML()` (Go `html/template` with `{{range .Rows}}`,
looked up from a new `tbl_template` type, falling back to hardcoded HTML only when no template is
uploaded — see `todos/Position_Compensation_And_Transfer_Report_And_Export_Templates_backend_frontend.md`
for the full writeup of why this pattern, not the ODT mailmerge one, is right for "many rows"). The
disciplinary board Report should follow that exact same, already-proven mechanism with a new type
(e.g. `DISCIPLINARY_BOARD_REPORT`), not the single-record `DISCIPLINARY` type or its mailmerge
path.

**Excel Export has no proven template mechanism to copy yet — this is genuinely new ground,
shared with the still-open Export half of the todo above.** The only working precedent for a
template-driven Excel export is `EMPLOYEE_LIST` (`employee_registry_export.go`'s `Export()`,
header-row column-name matching via `normalizeColName`/`resolveEmployeeField`). None of
Termination/Position & Compensation/Transfer's exports use it yet either — they're still
hardcoded-column, per the sibling todo's still-open "Export side" section. **This board's Export
should either wait for that mechanism to land and reuse it, or be the first board to build it** —
worth resolving as one decision across both todos rather than building two divergent
"first attempt at a template-driven export" implementations in parallel.

**Reusable frontend filter building blocks already exist and are the ones to reuse (not
`DepartmentLineTreeview`, which is a multi-select tree hard-wired to the global
`useWorkforceStore`, wrong fit for a scoped board filter — same conclusion as the Transfer Board
todo):**
- Department: `useDepartmentTreeQuery()` + `flattenDepartmentTree()`
  (`frontend/src/hooks/useOrgStructure.ts`) → flat `<select>`.
- Production line: `fetchProductionLines(undefined, departmentId)`
  (`frontend/src/lib/api/lines.ts`), cascading off the selected department.
- Position: `fetchPositions()` (`frontend/src/lib/api/masterData.ts:40`) → flat `<select>`, same
  as the Position & Compensation Board's `positionsQuery` (`PositionCompensationBoard.tsx`).

**RBAC precedent for disciplinary routes** (`backend/internal/consts/rbac.go:104-110`):
`GET .../disciplinary-records` is `{HR_ADMIN, HR_OFFICER, SUPERVISOR}` — notably **broader** than
the other boards (includes SUPERVISOR, per §8's "own team, summary fields only, no scan access"
rule baked into `DisciplinaryListItem` already being summary-only, no `description`/scan list).
`.../print` is `{HR_ADMIN, HR_OFFICER}`. A new board list/export/report route needs its own RBAC
decision — probably narrower than the per-employee list (SUPERVISOR seeing "own team" summary
makes sense per-employee, less obviously so for a tenant-wide disciplinary board), but flagged as
an open question rather than assumed.

## Recommended solution shape

1. **Backend list endpoint**: new `GET /disciplinary-board` (or similar — confirm naming),
   `backend/api/v1/workforce/disciplinary_board.go` + `backend/internal/logic/workforce/
   disciplinary_board.go`, mirroring `termination_board.go`'s shape: `dbkit.Model(ctx,
   "employee_disciplinary_records d").InnerJoin("employees e", "e.id = d.employee_id")`, filters on
   `d.incident_date` (period), `e.department_id`, `e.line_id`, `e.position_id`, plus `record_type`/
   `severity`/`status` if useful. `LookupRefs` for department/line/position names, same as every
   other board.
2. **Report**: new `DISCIPLINARY_BOARD_REPORT` `tbl_template` type (migration extending
   `tbl_template_type_check`, same pattern as `000091`), wired through
   `board_report_templates.go`'s `renderBoardReportHTML()` — add a `buildDisciplinaryBoardReportData`/
   `fallbackDisciplinaryBoardReportHTML` pair alongside the three that already exist there.
3. **Export**: depends on the sibling todo's resolution — either reuse its new Excel-template
   mechanism once built, or build the first instance of it here (header-row column matching
   mirroring `EMPLOYEE_LIST`'s approach), with a corresponding new `tbl_template` type (e.g.
   `DISCIPLINARY_BOARD_EXPORT`).
4. **Frontend**: new `/workforce/disciplinary` page + `DisciplinaryBoard.tsx`, cloning
   `TerminationBoard.tsx`'s RBAC-gated Export/Report button structure (not Position &
   Compensation's ungated one), period bucket + custom range (matching the `last_15_days`+custom
   convention already established), department/line/position filters per the reuse list above.
   New sidebar nav entry (likely under the "Organization" section added for Transfers, or its own
   section — decide during implementation) and i18n labels.

## Open questions

- [ ] Should department/line/position filtering use the employee's **current** assignment (simple,
      matches Termination Board's precedent) or the employee's assignment **at incident_date** via
      `position_history` (more accurate, more complex — mirrors Position & Compensation Board's
      effective-dated joins)? Recommend current-assignment for consistency with the majority
      precedent, unless there's a specific compliance reason to want historical accuracy.
- [ ] Exact route path/naming: `/disciplinary-board`, `/disciplinary/board`, or something else —
      confirm before wiring RBAC entries.
- [ ] RBAC role set for the new board routes — should SUPERVISOR see a "own team" scoped version
      like the per-employee list does, or is this board HR/Admin-only?
- [ ] Should Export here wait on the sibling Export-template todo landing first, or build the
      first version of that mechanism as part of this task? Affects sequencing of the two todos.
- [ ] Any additional filters worth adding now (record_type, severity, status) given they're free —
      the ask only named period/department/line/position, but severity/status seem likely useful
      for an HR board view.
