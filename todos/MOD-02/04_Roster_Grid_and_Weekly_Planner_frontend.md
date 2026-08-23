# MOD-02 Task 04: Roster Grid & Weekly Planner (Frontend Micro-Tasks)

**Module:** MOD-02 Roster & Shift Management  
**Source Specification:** [`modules/MOD-02_Roster_Shift.md`](file:///Users/humnary/project/erp/hrms/modules/MOD-02_Roster_Shift.md) §4.4, §6.1  
**Status:** Complete  
**Target Execution:** Micro-Tasks for `deep-gemma`  

---

## Overview & Architecture

The **Roster Grid** is the primary manufacturing dashboard where supervisors and HR managers view, assign, and balance weekly shift schedules across factory departments.

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ ROSTER · Fabrication Dept   [< Prev Week]  21–27 Jul 2026  [Next Week >]  [📥 Export]  │
│ [View: Grid ●|List|Calendar]  [Dept ▾: Fabrication]  [Shift ▾: All]  [+ Bulk Assign]  │
├────────────────────────┬───────┬───────┬───────┬───────┬───────┬───────┬───────┬────────┤
│ EMPLOYEE               │ MON   │ TUE   │ WED   │ THU   │ FRI   │ SAT   │ SUN   │ OT/wk  │
│                        │ 21    │ 22    │ 23    │ 24    │ 25    │ 26    │ 27    │        │
├────────────────────────┼───────┼───────┼───────┼───────┼───────┼───────┼───────┼────────┤
│ EMP-00412 Budi W.      │ [A1]  │ [A1]  │ [A1]  │ [OFF] │ [A1]  │ [A1]  │ [A1]  │ 2h     │
│ EMP-00587 Siti R.      │ [B2]  │ [B2]  │ [OT]  │ [B2]  │ [B2]  │ [OFF] │ [B2]  │ 4h ⚠  │
│ EMP-00093 Ahmad H.     │ [C3]  │ [C3]  │ [C3]  │ [C3]  │ [C3]  │ [C3]  │ [OFF] │ 0h     │
│ EMP-00731 Dewi N.      │[SUSP] │[SUSP] │[SUSP] │[SUSP] │[SUSP] │[SUSP] │[SUSP] │ —      │
│ EMP-00213 Nita S.      │  —    │  —    │  —    │  —    │  —    │  —    │  —    │ ⚠ UNASSIGNED│
├────────────────────────┼───────┼───────┼───────┼───────┼───────┼───────┼───────┼────────┤
│ A1 count               │  12   │  12   │  12   │  10   │  12   │  11   │  12   │        │
│ B2 count               │  11   │  11   │  12   │  11   │  11   │  10   │  11   │        │
│ C3 count               │  10   │  10   │  10   │  10   │  10   │  10   │   9   │        │
├────────────────────────┴───────┴───────┴───────┴───────┴───────┴───────┴───────┴────────┤
│ ⚠ 1 constraint violation · 1 unassigned employee   [Review Conflicts]  [Publish Week]  │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## Granular Micro-Tasks for `deep-gemma`

### Micro-Task 1: DTOs, API Client & TanStack React Query Hooks
- **Target Files**: `frontend/src/lib/api/types.ts`, `frontend/src/lib/api/roster.ts`, `frontend/src/hooks/useRoster.ts`, `frontend/src/lib/api/queryKeys.ts`
- **Specification**:
  - Define `RosterGridResponse`, `RosterEmployeeGridItem`, `RosterShiftCellDTO`, `RosterConflictDTO`, `RosterPublishReq`, `RosterEntryUpsertReq`.
  - Implement API client functions: `fetchRosterGrid(params)`, `upsertRosterEntry(req)`, `deleteRosterEntry(id)`, `publishRoster(req)`.
  - Create TanStack Query hooks: `useRosterGridQuery()`, `useUpsertRosterEntryMutation()`, `usePublishRosterMutation()`.

### Micro-Task 2: Roster Toolbar & Week Navigation Header
- **Target File**: `frontend/src/components/roster/RosterToolbar.tsx`
- **Specification**:
  - Week switcher (`< Prev Week`, `Next Week >`, `Today`, Date picker popover).
  - Department selector (searchable tree-select reusing `DepartmentTreeNodeDTO`).
  - Plant & Shift Type quick filter pills.
  - View mode toggle (`Grid`, `List`, `Calendar`).
  - Action buttons: `[+ Bulk Assign]`, `[📥 Export]`, `[Publish Week]`.

### Micro-Task 3: Interactive Shift Cell Component & Quick-Edit Popover
- **Target File**: `frontend/src/components/roster/RosterShiftCell.tsx`
- **Specification**:
  - Visual badges: `A1` (amber/morning), `B2` (blue/afternoon), `C3` (indigo/night), `OT` (purple/overtime with hours badge), `OFF` (slate/rest day), `SUSP` (rose/suspended), `UNASSIGNED` (dashed amber alert).
  - Hover tooltip showing shift start/end time, night window, OT hours, and locked status.
  - Click-to-edit dropdown popover allowing instant shift replacement or OT hour adjustment.

### Micro-Task 4: Roster Grid Matrix Table Component
- **Target File**: `frontend/src/components/roster/RosterGridTable.tsx`
- **Specification**:
  - Sticky employee column (Badge No, Employee Name, Department).
  - 7 date columns (Mon..Sun) with day of month and weekend highlighting.
  - Weekly OT total column (`OT/wk`) with warning icon `⚠` if approaching 8h cap.
  - Shift summary footer rows calculating total daily staff count per shift (`A1 count`, `B2 count`, `C3 count`).

### Micro-Task 5: Roster Conflict Summary Banner & Publishing Dialog
- **Target Files**: `frontend/src/components/roster/RosterPublishModal.tsx`, `frontend/src/components/roster/RosterConflictBanner.tsx`
- **Specification**:
  - Floating bottom banner showing count of constraint violations and unassigned employees.
  - Publish modal showing summary of draft entries to be published, warning if conflicts exist, and confirmation button.

### Micro-Task 6: Main Dashboard Page Assembly
- **Target File**: `frontend/src/app/(dashboard)/roster/page.tsx`
- **Specification**:
  - URL query synchronization (`?dept=xxx&week=2026-07-21&view=grid`).
  - Integration of toolbar, matrix table, conflict banner, and modals.
  - Full Tailwind dark mode and theme accent color support.
