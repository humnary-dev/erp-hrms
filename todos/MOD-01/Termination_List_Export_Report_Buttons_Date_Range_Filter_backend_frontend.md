# Termination List — Export & Report Buttons, Custom Date Range Filter

**Source:** User, 2026-08-28, direct chat message (not via `temp.md` this time): "create task
termination list, export and report button, and period filter add (last date range, which visible
date range control and date range picker)." Task file only — no code changed yet.

**Status:** Done

---

## Ask

On the existing Termination Board/List:
- Add an **Export** button.
- Add a **Report** button.
- Extend the **period filter**: add a "last [N] days"-style range option, plus a **visible date
  range control** — i.e. a real calendar/date-range picker the user can see and set explicitly,
  not just fixed presets.

## Current state — confirmed by reading the code

**This list already exists and is further along than the other two sibling tasks
(`Employee_Transfer_List_...md`, `Position_Compensation_List_...md`) — this is an
enhancement, not a build-from-zero.**

- **Page:** `frontend/src/app/(dashboard)/workforce/terminations/page.tsx` →
  `frontend/src/components/workforce/terminations/TerminationBoard.tsx`. Backed by
  `useTerminationsQuery()` (`frontend/src/hooks/useTerminations.ts`) →
  `fetchTerminations()` (`frontend/src/lib/api/terminations.ts`) → `GET /terminations`.
- **Backend:** `GET /terminations` (`backend/api/v1/workforce/terminations.go`), implemented in
  `backend/internal/logic/workforce/termination_board.go`. Already supports
  `termination_type`, `without_notice`, `search`, and — importantly —
  **`termination_date_from`/`termination_date_to` query params already exist and work**
  (`termination_board.go:44-49`). The date-range filter is **not new backend work**; it's already
  wired end-to-end for an explicit from/to pair. What's missing is purely the frontend control to
  let a user pick an arbitrary from/to instead of only the fixed presets below.
- **Period filter today is preset-only, no custom range.** `TerminationBoard.tsx:22,37-61`
  (`PeriodBucket` type + `terminationPeriodToRange()`) only offers `ALL / this_month / last_month /
  last_5_days / last_10_days` via a plain `<select>` (`TerminationBoard.tsx:197-210`) — there is no
  way today to pick an arbitrary start/end date, and no calendar UI backs it.
- **No date range picker component exists anywhere in this frontend.** Grepped
  `frontend/src` for `daterange`/`DateRangePicker`/`react-day-picker`/`DatePicker` — zero matches.
  This would be genuinely new UI, not a reuse of an existing picker. Worth deciding whether to pull
  in a small headless date-range library (e.g. `react-day-picker`, already a common Next.js
  companion) vs. two plain `<input type="date">` fields styled as a "from/to" pair — the ask's
  "visible date range control" (something that shows the currently-selected range, not just two
  blank inputs) leans toward the former.
- **No Export or Report button exists on this page at all** — `TerminationBoard.tsx` has no export
  UI, only a "Refresh" button (`TerminationBoard.tsx:135-142`) and, per-row, a "Reverse" (reinstate)
  action gated by `employees:reinstate` (`TerminationBoard.tsx:66`, `hasPermission`).
- **Export — a real, shipped pattern exists and should be reused, not reinvented, but it's
  employee-registry-shaped and can't be pointed at terminations as-is.**
  `POST/GET /employees/export` (`backend/api/v1/workforce/employees.go:359-377`,
  `employeeRegistryService.Export()` in `backend/internal/logic/workforce/employee_registry_export.go`)
  takes `reason_code` (required), optional `employee_ids`, `plant_id`/`department_id`/
  `employee_status`, and `format` (xlsx/csv via `excelize/v2`) — its filters and its
  `defaultExportColumns` (`employee_registry_export.go:25-28`, e.g. `emp_code, full_name,
  employee_status, join_date, department, ...`) are employee-registry fields, not termination
  fields (`termination_type`, `termination_date`, `notice_date`, `previous_status`,
  `termination_reason`). Route is HR_ADMIN-only + reason-code-audited
  (`backend/internal/consts/rbac.go:32,40`, `AuditActionDataExport`). Frontend counterpart:
  `ExportEmployeesModal.tsx` + `useExportEmployeesMutation()`
  (`frontend/src/hooks/useEmployeeMutations.ts`). **The termination list needs its own export
  endpoint** (e.g. `POST/GET /terminations/export`) following this exact same shape — reason-code
  modal → xlsx/csv → presigned URL → audited — adapted to termination columns and the
  `termination_type`/`without_notice`/date-range filters the list already has.
- **"Report" is ambiguous here too — same open flag as the sibling transfer-list todo.** A
  separate, still-open todo
  (`todos/MOD-01/Employee_List_Selected_Actions_Report_Dropdown_backend_frontend.md`) covers a
  4-report Actions dropdown (ID Card / Labor Ministry / NSSF / Last Contract) — none of those is a
  termination report, and none of the 4 generation endpoints exist yet regardless (only
  `tbl_template` type enums + upload UI for some). If "report" here means a printable termination
  letter/certificate or an HR summary report (headcount attrition by period/type), that's new
  template + generation work, not something to reuse from that dropdown as-is.

## Recommended solution shape

1. **Frontend period filter:** add a `custom` bucket alongside the existing presets in
   `terminationPeriodToRange()`/`PeriodBucket` (`TerminationBoard.tsx:22,37-61`), backed by a real
   date-range picker component (new — no existing one to reuse) that shows the selected from/to
   visibly and feeds `termination_date_from`/`termination_date_to` — the backend param names are
   already correct and don't need to change. Consider also adding a `last_15_days` bucket to match
   the bucket convention used in the sibling transfer/position-comp todos, if this list should stay
   consistent with those.
2. **Backend export:** new `POST/GET /terminations/export` endpoint mirroring
   `employee_registry_export.go`'s shape (reason-code required, HR_ADMIN-gated, audited,
   xlsx/csv via `excelize/v2`, presigned URL response) but selecting termination columns
   (`emp_code, full_name, department, plant, termination_type, termination_date, notice_date,
   previous_status, termination_reason`) and accepting the same filters the list view already has
   (`termination_type`, `without_notice`, date range, `search`).
3. **Frontend export:** new export modal (near-clone of `ExportEmployeesModal.tsx`) + mutation hook,
   wired to a new "Export" button next to the existing "Refresh" button in `TerminationBoard.tsx`.
4. **Report:** blocked on the same open question flagged in the transfer-list todo — needs a
   decision on what "report" means before any implementation.

## Open questions

- [ ] What should "Report" produce for a termination — a printable per-employee termination
      letter/certificate, an aggregate attrition report (counts by type/period/department), or
      something else? Same unresolved question as the transfer-list and position/comp-list
      siblings; worth resolving once for all three rather than three times.
- [ ] Date-range picker: pull in a library (e.g. `react-day-picker`) for a real calendar UI, or is a
      styled pair of `<input type="date">` "from"/"to" fields with a visible summary chip
      (e.g. "Aug 1 – Aug 28, 2026") sufficient for "visible date range control"?
- [ ] Should the new `last_15_days` bucket be added here to match the other two list tasks' bucket
      set, or does the termination board's period filter stay independent of that convention?
- [ ] Does the export need row-level selection (like `ExportEmployeesModal`'s optional
      `employee_ids`) or is it always "export the current filtered result set"?
