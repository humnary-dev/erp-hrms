# MOD-02 Task 06: OT Authorization & Shift Swap Queues (Frontend Micro-Tasks)

**Module:** MOD-02 Roster & Shift Management  
**Source Specification:** [`modules/MOD-02_Roster_Shift.md`](file:///Users/humnary/project/erp/hrms/modules/MOD-02_Roster_Shift.md) §3.3, §3.5, §4.2  
**Status:** Complete  
**Target Execution:** Micro-Tasks for `deep-gemma`  

---

## Overview

MOD-02 includes two operational queues:
1. **OT Pre-Authorization Queue**: For supervisors and plant managers to authorize scheduled overtime before shifts begin.
2. **Shift Swap Management Queue**: For reviewing, accepting, and approving shift trades between factory workers.
3. **Holiday & Rest Day Swap Interface**: For managing factory-wide or employee-specific substitution days.

---

## Granular Micro-Tasks for `deep-gemma`

### Micro-Task 1: OT Authorization Queue Dashboard & Table
- **Target File**: `frontend/src/components/roster/OTAuthorizationQueue.tsx`
- **Specification**:
  - Filter by date range, department, supervisor, authorization status (`PENDING`, `AUTHORIZED`, `REJECTED`).
  - Table columns: Employee Name/Badge, Shift Date, Shift Code, Requested OT Hours, Authorizer Level, Reason, Cap Status (Weekly/Monthly OT meters), Actions.
  - Action buttons: Quick "Authorize" (with 1-click), "Reject" (prompts reason modal), and Batch Authorize selected rows.
  - RBAC gating: Supervisor can authorize ≤ 2h; Plant Manager / HR Admin can authorize ≤ 4h.

### Micro-Task 2: Shift Swap Request Modal & Management Screen
- **Target Files**: `frontend/src/components/roster/ShiftSwapModal.tsx`, `frontend/src/components/roster/ShiftSwapQueue.tsx`
- **Specification**:
  - **Employee View (Request Swap)**: Pick date, pick target employee (or open post), select proposed trade shift, reason textarea.
  - **Swap Card / Table Item**: Visual comparison card showing Requester schedule before/after vs Target schedule before/after.
  - **CBA Pre-Check Matrix**: Displays whether the proposed swap passes rest gaps and weekly OT caps for both workers.
  - **Supervisor Approval Action**: 1-click approve / reject with automatic roster updates.

### Micro-Task 3: Holiday & Weekly-Off Substitution Manager
- **Target File**: `frontend/src/components/roster/HolidaySwapManagerModal.tsx`
- **Specification**:
  - Form to create substitution swap:
    - Scope toggle: `PLANT` (all workers at plant) vs `EMPLOYEE` (individual).
    - Swap Type: `HOLIDAY` vs `WEEKLY_OFF`.
    - Original Date (the non-working day converted to work).
    - Swapped Date (the weekday converted to off day).
    - Reason field.
  - Swap history list with status badges (`PENDING`, `APPROVED`, `CANCELLED`).

### Micro-Task 4: API Client & Query Hooks
- **Target Files**: `frontend/src/lib/api/rosterSwaps.ts`, `frontend/src/hooks/useRosterSwaps.ts`
- **Specification**:
  - `usePendingOtRequestsQuery()`, `useAuthorizeOtMutation()`, `useRejectOtMutation()`.
  - `useShiftSwapsQuery()`, `useCreateSwapMutation()`, `useAcceptSwapMutation()`, `useApproveSwapMutation()`.
  - `useHolidaySwapsQuery()`, `useCreateHolidaySwapMutation()`.
