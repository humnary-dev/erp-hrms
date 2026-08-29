# Add Employee Wizard — Merge Step 2/3, Gate Production Line on Department, Fix Shift Source, Wage Auto-Fill from Grade

**Source:** user request 2026-08-29, verbatim:

```
create task add employee merge page 2 & page 3, production-line list avaiable
after select department. shift list is no available right now. wage section
(basic_wage_monthly will automatically get from pay grade, position_bonus
will get from select position, skill bonus from selected skill.
```

**Status:** Not started

Follow-up on `MOD-01/Add_Employee_Wizard_Field_Set_And_Layout_Rework_backend_frontend.md`
(Done). All work is in
`frontend/src/components/workforce/wizards/AddEmployeeWizard.tsx`.

---

## 1. Merge Step 2 ("Assignment") + Step 3 ("Wage & Confirm") into one page

- Wizard becomes 2 steps: **1. Personal**, **2. Assignment & Wage**.
- Combine current `step === 2` block (badge, join date, plant, department,
  production line, position, grade, skill, shift, contract type) and
  `step === 3` block (basic wage, overtime wage, position bonus preview,
  skill bonus preview, live code preview, summary) into one panel.
- Update header `Step {step} of 3` → `Step {step} of 2`, the 3-pill step
  indicator (lines 301–307) → 2 pills, and `canAdvanceStep2`/step-3-only
  guard logic in the footer (`step < 3` → `step < 2`, merge
  `canAdvanceStep2` requirements with whatever must gate final submit).
- Keep `gridClass` 2-column layout; the wage/preview sub-section can stay
  visually grouped (e.g. its own bordered block within step 2) so the review
  summary doesn't get lost among the assignment fields.

## 2. Production line: require an explicit department pick, not the auto-defaulted one

Currently `effectiveDepartmentId = departmentId || departments[0]?.id` (line 99)
defaults to the first department in the list even before the user touches the
field, so the production-line query (line 101–105, gated on
`effectivePlantId && effectiveDepartmentId`) already fires on modal open —
production line is never actually gated on a real user selection today.

- Only enable/populate the Production Line select once `departmentId` (the
  raw state, not the defaulted `effectiveDepartmentId`) has been explicitly
  set by the user.
- Until then, render it disabled with a placeholder like "Select a
  department first".
- Decide whether Department itself should keep auto-defaulting to
  `departments[0]` for submission purposes, or require an explicit pick too
  (currently required implicitly via the default) — flag this as an open
  question if unclear; simplest fix is to gate the Production Line control
  specifically on `Boolean(departmentId)` while leaving `effectiveDepartmentId`
  as-is for submit.

## 3. Shift dropdown returns nothing — wired to the wrong source

Root cause confirmed in dev DB, not a missing feature:

- The wizard's Shift field uses `useShiftTypes()` (`src/hooks/useRoster.ts`)
  → `GET /api/v1/roster/shift-types` → `shift_types` table — this is the
  **Roster module's shift-pattern config** (created via
  `ShiftTypeConfigModal` / `roster/config` page). Dev DB has **0 rows** here.
- The `employees.shift_id` column is actually a foreign key into
  **`tbl_shift`**, the Core-Shared "Master Shifts" catalog — confirmed by
  `backend/internal/logic/workforce/org_structure_service.go` (`ShiftList`,
  served at `GET /api/v1/workforce/shifts`) and by both
  `employee_registry_mapping.go` and `position_compensation_positions.go`
  resolving `shift_id` against `tbl_shift`. Dev DB has **3 rows** in
  `tbl_shift`.
- Fix: switch the wizard's shift source from `useShiftTypes()`
  (roster shift-types) to the org-structure master shift list
  (`GET /api/v1/workforce/shifts`, `tbl_shift`) — same family as
  `usePlantsQuery`/`useDepartmentTreeQuery`/`useGradesQuery` in
  `@/hooks/useOrgStructure`. Add a `useShiftsQuery` there (or reuse an
  existing one if `useOrgStructure.ts` already has an unused shift query —
  check first) backed by a `fetchShifts` in `masterData.ts` or
  `useOrgStructure`'s own API module, matching the `RefBriefDTO`/`GradeDTO`
  pattern.
- No backend change expected — the `/shifts` endpoint and `tbl_shift` data
  already exist; this is purely a frontend wiring fix.

## 4. Wage section auto-fill

Position bonus and skill bonus previews are **already implemented**
(lines 147–150, 570–586) — read-only, sourced from
`positions?.default_position_bonus` / `skills?.default_skill_bonus` via
`masterData.ts`. No change needed there.

`basic_wage_monthly` is **not** currently tied to grade — it's a free
`NumericInput` defaulting to a hardcoded `250` (line 88). Needed:

- The wizard's grade dropdown currently uses `useGradesQuery()` →
  `@/hooks/useOrgStructure` → `fetchGrades` in `lib/api/employees.ts`, which
  returns bare `RefDTO` (id/name only — no wage default).
- `lib/api/masterData.ts` already has a **separate** `GradeDTO` +
  `fetchGrades()` (same file as `fetchPositions`/`fetchSkills`) with
  `default_basic_wage_monthly` and `default_overtime_basic_wage_monthly`
  fields already defined — just unused by the wizard. Switch the wizard's
  grade query to this one (mirrors how positions/skills are already fetched
  from `masterData.ts`, not `useOrgStructure`).
- On grade selection, populate `basicWage` (and optionally `overtimeWage`)
  from `selectedGrade.default_basic_wage_monthly` /
  `default_overtime_basic_wage_monthly`.
- Decide editability: position bonus / skill bonus are strict read-only
  previews. Basic wage is an actual negotiated starting wage per hire, so
  default recommendation is **pre-fill on grade change but keep it editable**
  (`NumericInput` as today, just seeded from the grade default instead of a
  literal `250`) rather than making it read-only like the bonus fields —
  flag if a fully-locked field is wanted instead.
- Only auto-fill when the user hasn't already hand-edited the value for the
  currently selected grade (e.g. re-populate on grade change, but don't fight
  the user if they've already typed something for a grade they haven't
  changed since).

## Explicitly Not Changing

- Step 1 (Personal) fields/layout/validation.
- Duplicate-detection logic, national ID / age / phone validation.
- Position bonus / skill bonus computation (already correct).
- Backend `EmployeeCreateReq` / create logic (no field or validation changes
  needed for this task).
