# MOD-02 Task 07: Conflict Report & Shift Config (Frontend Micro-Tasks)

**Module:** MOD-02 Roster & Shift Management  
**Source Specification:** [`modules/MOD-02_Roster_Shift.md`](file:///Users/humnary/project/erp/hrms/modules/MOD-02_Roster_Shift.md) §3.1, §3.4, §6.3  
**Status:** Complete  
**Target Execution:** Micro-Tasks for `deep-gemma`  

---

## Overview

Task 07 covers the auxiliary tools and configuration views for Roster Management:
1. **Conflict & Gap Report Screen**: Automated detection and resolution of constraint violations, unassigned personnel, and understaffed shifts.
2. **Shift Types & Segments Configurator**: Defining work hours, night shift windows, OT thresholds, and premiums.
3. **Holiday Calendar Management**: National and company holiday configuration with plant-level applicability.

---

## Granular Micro-Tasks for `deep-gemma`

### Micro-Task 1: Conflict & Gap Report Screen
- **Target File**: `frontend/src/components/roster/RosterConflictReportScreen.tsx`
- **Specification**:
  - Filter by Week, Department, Severity (`🔴 High`, `🟡 Medium`, `🔵 Info`).
  - Categorized issue list:
    - `🔴 OT CAP`: Overtime exceeding weekly (8h) or monthly (24h) limits. Action: `[Adjust OT]` modal.
    - `🔴 REST GAP`: Shift change with < 11h rest between end and next start. Action: `[Fix Shift]`.
    - `🟡 UNASSIGNED`: Active employees with zero shifts assigned in the active week. Action: `[Assign Shift Now]`.
    - `🔵 UNDERSTAFFED`: Shift scheduled headcount less than line minimum. Action: `[Request Volunteer OT]`.
  - Resolution actions wire directly to `ShiftAssignmentModal` with pre-filled context.

### Micro-Task 2: Shift Types & Segments Configuration Modal
- **Target File**: `frontend/src/components/admin/ShiftTypeConfigModal.tsx`
- **Specification**:
  - List of shift segments grouped by parent shift policy (`tbl_shift`).
  - Form fields:
    - Code (`A1`, `B2`, `C3`, `MS-1`, `NS-1`).
    - Name (EN), Khmer Name (`other_name`), Chinese Name.
    - Day of week (0=Sun..6=Sat or all days).
    - Start Time & End Time pickers (automatic indicator if crosses midnight).
    - Night differential window start (`night_shift_start`).
    - Overtime thresholds (`overtime_1_5x_start`, `overtime_2x_start`).
    - Grace periods (`late_grace_minutes`, `early_leave_grace_minutes`).
    - Shift premium amount with currency selector.
    - Color picker badge (`color_hex`).

### Micro-Task 3: Holiday Calendar Management Catalog
- **Target File**: `frontend/src/components/admin/HolidayCalendarModal.tsx`
- **Specification**:
  - Year/Month calendar view + tabular catalog view.
  - Holiday Type tags: `NATIONAL` (red), `COMPANY` (blue), `OPTIONAL` (amber).
  - Add Holiday dialog: Date range (From -> To), Name, Khmer Name, Holiday Type, Applies to all plants checkbox or specific plant selector.
  - Overlap prevention feedback.

### Micro-Task 4: React Query Hooks & API Clients
- **Target Files**: `frontend/src/lib/api/shiftTypes.ts`, `frontend/src/lib/api/holidays.ts`, `frontend/src/hooks/useShiftTypes.ts`, `frontend/src/hooks/useHolidays.ts`
- **Specification**:
  - Full CRUD hooks for shift types and holiday calendar entries with cache invalidation.
