# EL-HR-05 — Plant Payment Settings & Allowances Integration Blueprint
**Status:** [ ] TODO (Will be available when design 'Plant' payment setting)  
**Files:**
- `backend/internal/logic/settings/plant_payment_settings.go`
- `frontend/src/components/workforce/WorkforceTable.tsx`
- `frontend/src/components/workforce/TableColumnCustomizerModal.tsx`

---

## Background & Architecture
As specified by the requirements:
> `(Position Bonus, Skill Bonus, Performance Bonus, Transportation Allowance, Attendance Allowance, Seniority Bonus), will available when design 'Plant' payment setting`

These allowances and bonus categories are variable by manufacturing plant and subject to the Plant Payment Settings & Policy Group configuration.

---

## Data Model & Settings Association

1. **Position Bonus (`position_bonus`):**
   - Derived from `tbl_employee_payment_setting` where `setting_type = 'POSITION_BONUS'` or position default in `tbl_position.default_bonus`.
2. **Skill Bonus (`skill_bonus`):**
   - Derived from `tbl_employee_payment_setting` where `setting_type = 'SKILL_BONUS'` or skill competency rating.
3. **Performance Bonus (`performance_bonus`):**
   - Derived from monthly KPI target evaluation in `tbl_employee_payment_setting`.
4. **Transportation Allowance (`transportation_allowance`):**
   - Computed from `plant_transportation_allowance_setting` (`backend/internal/logic/workforce/plant_transportation_allowance_service.go`) based on employee distance / commuter route.
5. **Attendance Allowance (`attendance_allowance`):**
   - Fixed monthly perfect attendance incentive rule configured in Plant Policy Group (`attendance_allowance_payment_setting`).
6. **Seniority Bonus (`seniority_bonus`):**
   - Tiered calculation based on employee seniority tenure months and `seniority_bonus_setting` (with NBC exchange rates).

---

## Integration Plan when Plant Payment Setting is Active

### Step 1 — Backend Batch Allowance Aggregator
When `fields` query parameter requests allowance columns (e.g. `fields=...,position_bonus,transportation_allowance`), backend will perform a batch join with `tbl_employee_payment_setting` / `plant_transportation_allowance_setting` scoped to the employee's `plant_id`.

### Step 2 — Conditional Frontend Column Availability
In `WorkforceTable.tsx` and `TableColumnCustomizerModal.tsx`:
- When Plant payment settings are loaded, the `allowance` category options in `WORKFORCE_COLUMN_OPTIONS` will dynamically activate.
- Allowance cells will render formatted currency badges (e.g., `+$15.00` in soft emerald).

---

## Deliverables & Acceptance Criteria
- [ ] Plant Payment Settings design finalized in `MOD-01/Plant_Settings_Policy_Groups_backend.md`.
- [ ] Batch allowance loader implemented in employee registry service.
- [ ] Dynamic allowance columns enabled in `WORKFORCE_COLUMN_OPTIONS`.
