# MOD-02 Task 05: Shift Assignment & Bulk Wizard (Frontend Micro-Tasks)

**Module:** MOD-02 Roster & Shift Management  
**Source Specification:** [`modules/MOD-02_Roster_Shift.md`](file:///Users/humnary/project/erp/hrms/modules/MOD-02_Roster_Shift.md) §6.2  
**Status:** Complete  
**Target Execution:** Micro-Tasks for `deep-gemma`  

---

## Overview

Shift Assignment provides two distinct interfaces:
1. **Single-Employee Shift Assignment Modal**: Detailed configuration with date ranges, day-of-week checklists, and real-time CBA constraint compliance meters.
2. **Bulk Shift Assignment Wizard**: Step-by-step wizard for applying rotating shift patterns across teams, departments, or production lines.

---

## Granular Micro-Tasks for `deep-gemma`

### Micro-Task 1: CBA Constraint Real-time Meter Component
- **Target File**: `frontend/src/components/roster/CBAConstraintGauge.tsx`
- **Specification**:
  - Weekly OT Gauge: `X / 8.0 hrs` with visual progress bar (green < 6h, yellow 6-8h, red > 8h).
  - Monthly OT Gauge: `X / 24.0 hrs`.
  - Min Rest Gap Indicator: Computes rest gap between shifts (e.g. `✅ 14h clear` vs `🔴 8h gap violation`).
  - Consecutive Days Counter: `X / 6 max consecutive working days`.
  - Consecutive Night Shifts Counter: `X / 5 max night streak`.

### Micro-Task 2: Single-Employee Shift Assignment Modal
- **Target File**: `frontend/src/components/roster/ShiftAssignmentModal.tsx`
- **Specification**:
  - Employee header with photo/avatar, badge no, department, current shift policy.
  - Assignment Mode tabs: `Single Day`, `Date Range`, `Recurring Pattern`.
  - Date picker range + Day of week checkboxes (`[☑ Mon] [☑ Tue] ...`).
  - Shift Type radio selector (`A1`, `B2`, `C3`, `OT`, `OFF`).
  - OT fields when `OT` is selected: Hours input and Reason textarea.
  - Interactive Schedule Preview panel showing the generated 7-day schedule.
  - Real-time `CBAConstraintGauge` sidebar.

### Micro-Task 3: Bulk Shift Assignment Wizard
- **Target File**: `frontend/src/components/roster/BulkShiftAssignmentWizard.tsx`
- **Specification**:
  - **Step 1: Select Employees**: Multi-select table with filters by plant, department, production line, current shift.
  - **Step 2: Define Shift Pattern**: Rotating 3-shift pattern (A1 → B2 → C3) or static schedule, date range, off-day rule.
  - **Step 3: Conflict Pre-Check**: Pre-flight validation against CBA rules; lists potential conflicts with override options.
  - **Step 4: Execute & Summary**: Batch assignment progress bar and confirmation report.

### Micro-Task 4: TanStack Query Hooks for Bulk Operations
- **Target File**: `frontend/src/hooks/useBulkRosterAssignment.ts`
- **Specification**:
  - `useBulkAssignRosterMutation()` with toast notifications and grid invalidation.
  - `usePreflightCbaCheckMutation()` for non-persisting dry-run constraint evaluation.
