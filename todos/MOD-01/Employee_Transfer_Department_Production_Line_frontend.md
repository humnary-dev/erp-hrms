# Employee Transfer to Department / Production Line — No UI to Actually Change Them

**Source:** User, 2026-08-24: "create task employee transfer to department/production line."

**Status:** Open — not yet built.

---

## Ask

Let HR actually transfer an employee to a different department and/or production line — the
"TRANSFER" change reason already exists as an option in the UI, but selecting it doesn't do
anything to the employee's department or line today.

## Current state — confirmed by reading the code, not guessing

- **Backend is already fully capable of a real transfer, no changes needed there.**
  `ApplyPositionChange` (`backend/internal/logic/workforce/effectivedating.go:61-227`) takes
  `PlantID`/`DepartmentID`/`LineID` on every call, closes the employee's current open
  `position_history` row, inserts the new snapshot, mirrors it onto `employees`' denormalized
  columns, audits it, publishes `EMPLOYEE_POSITION_CHANGED` (old/new dept, line, plant), sends a
  notification, and — specifically when `line_id` actually changed from the previous row — calls
  `RegenerateOnLineTransfer` to regenerate `emp_code` (line 220-227). `ChangeReasonTransfer =
  "TRANSFER"` is already a defined constant (line 25). The `POST /employees/:id/positions` handler
  (`position_compensation_positions.go:157-201`, `PositionCreate`) passes every field straight
  through from the request — it imposes no same-department/same-plant restriction.
- **The only existing UI entry point hardcodes the employee's *current* department/plant/line —
  it never lets the user pick a new one.** `frontend/src/components/workforce/tabs/
  CompensationHistoryTab.tsx`'s "Adjust Grade & Compensation" modal has a `changeReason` dropdown
  that includes `TRANSFER (Department/Plant Transfer)` (line 365), but the submit payload
  (lines 130-148) sets `plant_id: employee.plantId`, `department_id: employee.deptId`,
  `line_id: employee.lineId` unconditionally — always the employee's existing values, with no
  input field anywhere in the modal to change them. Picking "TRANSFER" from the dropdown today only
  changes the label stored on the history row; the employee's actual department/line is
  unchanged. Every other field in that modal (position, grade, skill, wages) is a real editable
  input — department/plant/line are the only ones missing.
- **The building blocks to fix this already exist elsewhere in the codebase — nothing new to
  fetch from the backend:**
  - `useDepartmentTreeQuery()` + `flattenDepartmentTree()` (`frontend/src/hooks/
    useOrgStructure.ts:20-88`) already give a flat, indented department picker list; used today by
    `AddEmployeeWizard.tsx` and `core-shared/page.tsx`.
  - `fetchProductionLines(plantId?, departmentId?)` (`frontend/src/lib/api/lines.ts:17-24`) already
    supports cascading by department, so a line dropdown can filter to just the lines under
    whatever department is selected.
  - `usePlantsQuery()` (`useOrgStructure.ts:16-18`) covers the plant side if cross-plant transfer
    is in scope.
- **Notably, even `AddEmployeeWizard.tsx` (initial hire) never sets `line_id`** — grepped for
  "line"/"Line" in that file, zero matches. So this same gap (no line picker) may also mean newly
  hired employees never get a `line_id` at creation time, only ever via a position-history update.
  Worth confirming as part of this task rather than assuming it's transfer-only.

## Recommended approach (not yet built)

1. In `CompensationHistoryTab.tsx`'s change modal, add Plant / Department / Line select inputs,
   defaulting to the employee's current values, editable like the other fields. Wire Department
   through `useDepartmentTreeQuery()` + `flattenDepartmentTree()`, and Line through
   `fetchProductionLines(plantId, departmentId)` re-fetched whenever plant/department changes
   (cascading, same pattern other cascading pickers in this repo already use).
2. Decide whether department/line pickers should always be visible (so any change reason can also
   move the employee), or only shown/required when `changeReason === "TRANSFER"` — leaning toward
   "always visible, TRANSFER just makes the change meaningful," since the backend already treats
   plant/department/line as normal fields on every position-history row regardless of reason.
3. Confirm whether this modal is the right home for transfers at all, or whether a dedicated
   "Transfer Employee" action (e.g., a button on `EmployeeDetailPage.tsx`'s header, separate from
   the compensation/grade-focused "Adjust Grade & Compensation" modal) would be clearer for HR —
   the current modal's title and framing ("Update Pay Grade & Compensation") don't read as a place
   to look for a department/line move today.
4. Once department/line become editable, re-verify `RegenerateOnLineTransfer`'s emp_code
   regeneration end-to-end from the UI (it's already implemented backend-side but has presumably
   never been exercised through this modal since line_id could never actually change from it).

## Open questions

- [ ] Same modal with new fields, or a separate dedicated "Transfer" action/wizard?
- [ ] Should cross-plant transfer be in scope now, or department/line-only within the same plant
      for this pass?
- [ ] Does `AddEmployeeWizard.tsx`'s missing line picker belong in this task, or is that a
      separate gap to file on its own?
- [ ] Any approval/workflow requirement for transfers (e.g., manager sign-off) or is this a direct
      HR_ADMIN/HR_OFFICER self-service action like the other position-history changes today?
