# Org Chart Tab Redesign — Transfer Action, Transfer History, Real Lateral Peers

**Source:** User, 2026-08-24: "create task to redesign Org Chat [Chart] tab, remove direct
supervisor, line & department hierarchy move to top and add transfer at right corner, transfer
history after it. transfer history similar position transfer detail with (date, plant,
department, production-line) together direct supervisor right anchor. First transfer, auto add
old (plant, department, production-line). Note design similar position history. lateral peers
(same line) replace small avatar with event click employee modal prompt (sample employee
information)."

**Status:** Open — not yet built. This directly answers the open question in
[[Employee_Transfer_Department_Production_Line_frontend]] about whether transfer belongs in
Position & Comp or a dedicated action — the user's direction here is a dedicated **Transfer**
action, hosted on the Org Chart tab.

---

## Ask

Redesign the "5. Org Chart" employee-detail tab (`OrgChartTab.tsx`):

1. Remove the "Direct Supervisor" card entirely.
2. Move "Line & Department Hierarchy" to the top of the tab.
3. Add a **Transfer** button anchored to the top-right corner (of the hierarchy section).
4. Below that, add a **Transfer History** section — visually modeled on the Position & Comp tab's
   history timeline — where each row shows **date + plant + department + production-line**
   grouped together, with the **direct supervisor anchored to the right** of the same row.
5. The **first-ever transfer entry** should auto-populate the "old" plant/department/line values
   rather than leaving them blank.
6. **Lateral Peers (same line)**: replace the current list with small employee avatars; clicking
   one opens an employee-preview modal showing that employee's basic information.

## Current state — confirmed by reading the code, not guessing

- **`OrgChartTab.tsx` (66 lines total) is currently a static placeholder**, not wired to any real
  data beyond what's already on the `Employee` object passed in:
  - The "Direct Supervisor" card (lines 10-27) reads `employee.supervisorName`, but its "Reassign"
    button (line 23-25) has no `onClick` — dead button.
  - "Line & Department Hierarchy" (lines 29-41) is a read-only breadcrumb of
    `employee.plantName`/`deptName`/`lineName` — currently the *last* section, needs to move to
    the top per the ask.
  - "Lateral Peers" (lines 43-62) is **hardcoded fake data** — two literal `<div>`s naming
    "Binh Tran (EMP-00415)" and "Anh Le (EMP-00413)" — not fetched from any API at all.
- **The data for "Transfer History" already exists and is already fetched elsewhere — no new
  backend work needed for this part.** `GET /employees/:id/positions`
  (`position_compensation_positions.go`'s `PositionList`, lines 20-119) already returns, per
  `position_history` row: `valid_from`, `Plant`/`Department`/`Line` refs, and — critically —
  `ReportsTo` (line 108, sourced from `reports_to_id` via `LookupRefs` against `employees`,
  lines 55-59). This is the exact (date, plant, department, line, supervisor) tuple the ask wants.
  `CompensationHistoryTab.tsx` already calls this same endpoint via `useEmployeePositionsQuery`
  (`useEmployeeSubResources.ts:30-37`) and renders plant/dept/line/date from it today — Transfer
  History just needs the same data source, laid out differently (supervisor added, wage/grade
  dropped).
- **The gap: `reports_to` is silently dropped on the way from backend DTO to frontend record.**
  `PositionHistoryItemDTO` (`frontend/src/lib/api/types.ts:115-133`) declares `reports_to?:
  RefDTO` (line 126) — the field is there. But `mapPositionHistory`
  (`frontend/src/lib/api/mappers.ts:212-230`) never reads it, and `PositionHistoryRecord`
  (`frontend/src/types/workforce.ts:18-37`) has no `reportsToName`/`reportsToId` field at all. This
  needs a one-field addition to both the type and the mapper — the backend already sends
  everything required.
- **Lateral peers can be made real with existing, already-used APIs — no new endpoint needed.**
  The employee list query (`EmployeeListQuery`, `frontend/src/lib/api/types.ts:457-475`) already
  supports `line_ids` and `shift_id` as filters (used today by the workforce table/treeview), so
  "same line" (or "same line & shift," matching the current placeholder's own heading) peers can be
  fetched by filtering on `employee.lineId` (and optionally `employee.shiftId`), excluding the
  current employee's own id.
- **No existing "employee preview modal" component to reuse for the avatar click.** There's a
  shared `Modal.tsx` wrapper (`frontend/src/components/ui/Modal.tsx`) used by many feature modals,
  and `fetchEmployee(id)` (`frontend/src/lib/api/employees.ts:80`) already returns a full
  `Employee` record, and `EmployeePhotoAvatar` (`frontend/src/components/workforce/
  EmployeePhotoAvatar.tsx`) already renders a presigned-URL photo given an `Employee` — but nothing
  today composes those into a lightweight read-only "quick view" modal. This is new, small
  component work, not a missing API.
- **Reusable for the Transfer button's picker fields:** [[Employee_Transfer_Department_Production_Line_frontend]]
  already identified `useDepartmentTreeQuery()` + `flattenDepartmentTree()`
  (`useOrgStructure.ts:20-88`), `fetchProductionLines(plantId?, departmentId?)`
  (`lib/api/lines.ts:17-24`), and `usePlantsQuery()` as the reusable pickers, and confirmed the
  backend (`POST /employees/:id/positions` → `ApplyPositionChange`) already accepts plant/
  department/line changes end-to-end (audit, notification, `emp_code` regen on line change) under
  `change_reason: "TRANSFER"`. This task's Transfer button is a second, dedicated UI entry point
  onto that same backend call — see Open Questions on whether it should be a lighter-weight modal
  than the Position & Comp one (no wage/grade/bonus fields, since a pure org-placement move
  shouldn't require touching compensation).

## Recommended approach (not yet built)

1. **Reorder `OrgChartTab.tsx`**: delete the Direct Supervisor card; move Line & Department
   Hierarchy to the top; add a `Transfer` button in that section's header row, right-aligned.
2. **Transfer modal**: a new, focused modal (date, plant, department, line, reports-to — no
   wage/grade/bonus) submitting `POST /employees/:id/positions` with `change_reason: "TRANSFER"`,
   using the same picker hooks identified above (cascading plant → department → line, same pattern
   as other cascading pickers in this repo).
3. **Transfer History section**: reuse `useEmployeePositionsQuery(employee.id)` (already fetched by
   `CompensationHistoryTab`, so likely no extra network call if both tabs are mounted — confirm
   React Query cache sharing via `workforceKeys.positions(employeeId)`); render each row styled
   like `CompensationHistoryTab`'s timeline cards (rounded card, "CURRENT ACTIVE" badge on index 0,
   `formatDate`), but with date+plant+department+line grouped left and supervisor name anchored
   right. Requires the `reportsToName` mapper/type fix described above.
4. **First-transfer "old" values**: needs a concrete design decision (see Open Questions) — most
   likely, since every `position_history` row is a full snapshot (not a diff), rendering "old →
   new" per row just means reading row *N* alongside row *N+1* (the previous row) from the same
   already-fetched list; the true edge case is the employee's very first-ever row (initial hire),
   which has no row before it to diff against.
5. **Lateral Peers**: fetch via the employee list API filtered by `line_ids: employee.lineId`
   (and `shift_id: employee.shiftId` if "same line & shift" is kept), excluding
   `employee.id`; render each as a small `EmployeePhotoAvatar` (`size="sm"`); clicking opens the
   new preview modal fetching `fetchEmployee(peer.id)` and showing summary fields.

## Open questions

- [ ] **Transfer modal scope**: minimal (date/plant/department/line/reports-to only), or should it
      also allow wage/grade changes like the existing "Adjust Grade & Compensation" modal? If
      minimal, should [[Employee_Transfer_Department_Production_Line_frontend]]'s plan to add
      plant/department/line pickers *inside* `CompensationHistoryTab` be dropped in favor of this
      dedicated button, or kept as a second path to the same backend call?
- [ ] **"First transfer, auto add old (plant, department, production-line)"** — need a concrete
      example from the user of what should display for an employee's very first transfer entry
      (e.g., does "old" mean the employee's original hire-time plant/dept/line, shown as a
      synthetic "before" row even though no `position_history` row before it exists?).
- [ ] **Employee preview modal content** — exact "sample employee information" fields wanted:
      photo, name, `emp_code`, position, department, plant, line, status, contact info? Confirm
      minimum set before building.
- [ ] **Peer scope**: user wrote "lateral peers (same line)" — drop the shift filter and the
      "& Shift" wording from the section heading, or keep matching on shift too (as the current
      placeholder heading already claims)?
- [ ] Any role/permission gating on who can click "Transfer" (e.g., HR_ADMIN/HR_OFFICER only, or
      also SUPERVISOR/PLANT_MANAGER for their own reports)?
