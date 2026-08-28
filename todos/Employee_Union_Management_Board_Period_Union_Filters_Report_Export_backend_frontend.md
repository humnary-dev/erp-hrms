# Employee Union Management — Board with Period + Union Filters, Export & Report

**Source:** User, 2026-08-28: "create task for management employee union with (period filter,
union selection filter) and export and report." Task file only — no code changed yet. Must follow
the two standing template rules already in memory ([[feedback_reports_need_templates]],
[[feedback_exports_need_templates]]) — Report and Export both need to be template-backed from day
one.

**Status:** Open

---

## Ask

A management view of employee union memberships, filterable by:
- **Period** (membership joined-date range)
- **Union** (which labor union)

...with **Export** and **Report** capability.

## Current state — confirmed by reading the code

**The data model and per-employee CRUD API already exist — but there is zero frontend UI for any
of it, not even a per-employee tab.** This is a bigger gap than the other boards, which at least
had a working single-employee UI to extend into a board.

- **Schema** (`backend/manifest/sql/migrations/000012_tbl_union.up.sql`): `tbl_union` (master —
  `id, name, other_name, local_no, contribute_fee, tenant_id`) and `tbl_employee_union` (many-to-
  many — `id, employee_id, union_id, date_of_joined, dis_active, tenant_id`, indexed on both
  `employee_id` and `union_id`). The migration's own comment: "replaces old
  employees.union_member/union_local_no" — this is deliberately a proper many-to-many table, not a
  single `employees.union_id` column, so one employee can belong to more than one union over time.
  Note the boolean column is literally named `dis_active` (not `is_active`) — `true` means active
  membership, per the column comment; the API layer already normalizes this to `is_active` in its
  JSON (see below), so only the raw SQL needs the `dis_active` name.
- **Backend API — read/write for per-employee membership, read-only for the union master list**
  (`backend/api/v1/workforce/position_compensation.go:317-373`,
  `backend/internal/logic/workforce/position_compensation_unions.go`):
  - `GET/POST /employees/:id/unions`, `PATCH /employees/:id/unions/:membershipId` (activate/
    deactivate a membership) — full per-employee CRUD exists and works.
  - `GET /unions` — lists the tenant's unions for dropdowns. **There is no `POST`/`PATCH` for the
    union master table itself** — confirmed via `rbac.go:72-75`, only `GET .../unions` (plural,
    tenant-wide) and the per-employee routes have RBAC entries; no create/edit-union-org route
    exists anywhere. An HR admin cannot create a new union (e.g. "Free Trade Union of Cambodia
    Local #12") through the app today — that master data would have to be inserted directly in
    the database.
  - **No seed data**: grepped `backend/manifest/sql/seed/dev_seed.sql` for `tbl_union` — zero
    rows. A fresh dev environment has no unions to select at all until either the missing
    master-CRUD route is built or rows are inserted by hand.
  - **No cross-employee list/board endpoint exists** — same gap as every other board before it was
    built. `service.Disciplinary()`/`service.PositionCompensation()`-style "list across all
    employees, not scoped to one" method needs to be added new.
- **Frontend — nothing exists at all.** Grepped `frontend/src` broadly for `union`/`Union`; the
  only hits are an unrelated `union_id?` leftover field reference in
  `frontend/src/lib/api/types.ts:569` and TypeScript-language "union type" comments in
  `mappers.ts`/`types.ts` — neither is this feature. There is no `UnionListItem`/`EmployeeUnionItem`
  type defined anywhere in the frontend, no `fetchUnions`/`useUnions` hook, and no tab on
  `EmployeeDetailPage` showing a given employee's union memberships (compare to how Family Members,
  Job History, etc. each have their own tab component). **This todo therefore needs a per-employee
  union tab/section too, not just the board** — the board can't sensibly exist as the only way to
  see/manage union membership if there's no way to add a membership from an employee's own profile
  either. (Or: confirm whether the board's own "add/edit membership" UI is meant to be the only
  entry point, replacing the need for a profile tab — worth a decision before building either.)

## Recommended solution shape

1. **Union master data**: decide whether to build `POST/PATCH /unions` (create/edit union orgs) in
   this same pass — needed for the union filter/selector to have anything real to show in a fresh
   tenant. If out of scope, at minimum seed a few `tbl_union` rows in `dev_seed.sql` so the board
   is testable, and flag master-CRUD as a following task.
2. **Backend board list endpoint**: new `GET /employee-unions` (or similar — confirm naming),
   mirroring `termination_board.go`'s shape: `dbkit.Model(ctx, "tbl_employee_union"
   eu").InnerJoin("employees e", "e.id = eu.employee_id")`, filtered by `union_id` and a
   `date_of_joined` period range, `LookupRefs(ctx, "tbl_union", "name", "", ...)` for union names
   plus the usual department/plant lookups for the employee columns.
3. **Report**: new `EMPLOYEE_UNION_REPORT` `tbl_template` type, wired through the already-proven
   `board_report_templates.go` mechanism (`renderBoardReportHTML()`), adding a
   `buildEmployeeUnionReportData`/`fallbackEmployeeUnionReportHTML` pair alongside the four that
   already exist there (Position & Compensation / Transfer / Termination / — soon — Disciplinary,
   per the sibling todo).
4. **Export**: same open dependency as the Disciplinary Board todo — reuse the Excel-template
   mechanism once it lands (see
   `todos/Position_Compensation_And_Transfer_Report_And_Export_Templates_backend_frontend.md`'s
   still-open "Export side"), or build the first instance of it here.
5. **Frontend**: new `/workforce/unions` (or similar) page + board component, cloning
   `TerminationBoard.tsx`'s RBAC-gated Export/Report structure. Union filter as a plain `<select>`
   fed by a new `useUnionsQuery()`/`fetchUnions()` (mirrors `fetchPositions()`'s shape — flat
   master-data list, no tree/cascade needed). Period filter on `date_of_joined` following the
   established `this_month/last_month/last_15_days/custom` bucket convention. Plus, if in scope
   per open question below, a per-employee Union tab (`EmployeeUnionsTab.tsx` or similar) so
   memberships can be added/edited from an employee's own profile, not only from the board.
6. New sidebar nav entry and i18n labels, same as every prior board.

## Open questions

- [ ] Should union **master data CRUD** (create/edit the unions themselves) be built as part of
      this task, or is that explicitly out of scope (assume unions are seeded/managed elsewhere)?
      Directly affects whether the "union selection filter" has anything to select in a fresh
      tenant.
- [ ] Is a per-employee "Union" tab on the Employee Detail page in scope here too, or is the board
      itself (with its own add/edit-membership actions) meant to be the only UI surface for this
      feature?
- [ ] Exact route naming: `/employee-unions`, `/unions/board`, `/union-management`, etc.
- [ ] Should the board filter/display active memberships only (`dis_active = true`) by default,
      with an option to include inactive/historical ones, similar to how the Termination Board
      defaults to showing everything but offers a "without notice" toggle?
- [ ] Same Export-sequencing question as the Disciplinary Board todo — build the first
      template-driven Excel export here, or wait for the sibling todo's mechanism to land first?
