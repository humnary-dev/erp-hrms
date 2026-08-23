# MOD-02 Task 03: OT Authorization & Shift Swap Workflow (Backend)

**Module:** MOD-02 Roster & Shift Management  
**Source Specification:** [`modules/MOD-02_Roster_Shift.md`](file:///Users/humnary/project/erp/hrms/modules/MOD-02_Roster_Shift.md) §4, §5  
**Status:** Complete  

---

## 1. Objectives

Implement the approval workflows, swap execution engine, and holiday management APIs:
1. **OT Pre-Authorization Queue & Approval API**.
2. **Employee Shift Swap Workflow** (Request → Peer Accept → Supervisor Approve).
3. **Holiday Calendar & Holiday Substitution Swap Engine**.
4. **Outbox Domain Event Publishing** (`ROSTER_PUBLISHED`, `SHIFT_SWAPPED`, `OT_AUTHORIZED`).

---

## 2. Workflows & State Machines

### 2.1 OT Authorization Workflow
- Entry status starts as `DRAFT` with `ot_hours > 0`.
- Supervisor can authorize up to 2.0h/day; Plant Manager / HR Admin can authorize up to 4.0h/day.
- Endpoint: `POST /api/v1/roster/ot/requests/:id/authorize`
- Upon authorization, updates `ot_authorized_by`, `ot_authorized_at`, and emits `OT_AUTHORIZED` event for payroll computation (MOD-04).

### 2.2 Shift Swap State Machine
```mermaid
stateDiagram-v2
    [*] --> PENDING : Employee A creates swap request
    PENDING --> CANCELLED : Requester cancels
    PENDING --> REJECTED : Target rejects or Supervisor rejects
    PENDING --> ACCEPTED : Employee B accepts
    ACCEPTED --> APPROVED : Supervisor approves
    APPROVED --> [*] : Atomic roster entry swap executed + SHIFT_SWAPPED emitted
```
- Before approval, the CBA engine tests constraint compliance for **both** employees on the swapped dates.
- On approval, the database transaction swaps `shift_type_id` on both entries atomically.

### 2.3 Holiday Substitution Swaps (§3.5)
- Converts a holiday/Sunday (`original_date`) into a working day and grants a weekday (`swapped_date`) off.
- Scoped to `PLANT` (entire unit) or `EMPLOYEE` (individual exception).
- On `APPROVED`, updates affected roster entries atomically.

---

## 3. Implementation Checklist

- [x] Create `backend/internal/logic/roster/ot_service.go` (queue listing, authorization, cap tracking in `roster_service.go`).
- [x] Create `backend/internal/logic/roster/swap_service.go` (peer request, acceptance, supervisor approval in `roster_service.go`).
- [x] Create `backend/internal/logic/roster/holiday_service.go` (calendar CRUD, substitution swaps in `roster_service.go`).
- [x] Implement GoFrame HTTP controllers in `backend/internal/controller/roster/roster_v1.go`.
- [x] Integrate outbox events for `ROSTER_PUBLISHED`, `SHIFT_SWAPPED`, and `OT_AUTHORIZED`.
- [x] Add RBAC checks matching `SUPERVISOR`, `PLANT_MANAGER`, `HR_ADMIN`, `EMPLOYEE`.
