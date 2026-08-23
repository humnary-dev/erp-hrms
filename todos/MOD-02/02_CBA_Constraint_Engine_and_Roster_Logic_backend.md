# MOD-02 Task 02: CBA Constraint Engine & Roster Logic (Backend)

**Module:** MOD-02 Roster & Shift Management  
**Source Specification:** [`modules/MOD-02_Roster_Shift.md`](file:///Users/humnary/project/erp/hrms/modules/MOD-02_Roster_Shift.md) §5  
**Status:** Planned  

---

## 1. Objectives

Implement the core Go business logic for MOD-02:
1. **CBA Constraint Validation Engine** executing 5 strict manufacturing rules.
2. **Roster Grid Generation & Entry Management** (single entry, batch generation, policy auto-jump).
3. **Publishing Lifecycle** (DRAFT → PUBLISHED → LOCKED).
4. **Conflict & Gap Detection Service**.

---

## 2. CBA Constraint Rules Implementation

The constraint validator must evaluate every proposed shift assignment or edit:

| Rule Code | Limit | Validation Logic | Violation Action |
|---|---|---|---|
| `CONSTRAINT_OT_WEEKLY` | Max 8 hours/week | `ot_usage_summary.weekly_ot_hours + new_ot_hours > 8.0` | Hard Reject (HTTP 422) |
| `CONSTRAINT_OT_MONTHLY` | Max 24 hours/month | `monthly_ot_hours + new_ot_hours > 24.0` | Hard Reject (HTTP 422) |
| `CONSTRAINT_REST_GAP` | Min 11 hours rest | `previous_shift.end_time + 11h > new_shift.start_time` | Hard Reject (HTTP 422) |
| `CONSTRAINT_NIGHT_STREAK` | Max 5 nights | 6th consecutive night shift (`C3` or `night_shift_start != null`) | Warning / Override flag required |
| `CONSTRAINT_MAX_CONSECUTIVE` | Max 6 days | 7th consecutive non-OFF day without rest day | Hard Reject (HTTP 422) |

---

## 3. Roster Services & Logic

### 3.1 Roster Generator (`roster_generator_service.go`)
- Generates DRAFT roster entries for a date range and employee/department pool.
- Assigns default shift from `employees.shift_id` (MOD-01).
- **Auto-Jump Logic (§5.6)**: If date falls on weekend/holiday and policy has `tbl_shift.weekend_holiday_alternate_shift_id`, assign the alternate shift.
- **Weekly Rest Day Logic (§5.7)**: Assign `OFF` on the date matching employee's `tbl_shift.off_day` (default Sunday).

### 3.2 Roster Publishing (`roster_publishing_service.go`)
- `POST /roster/publish`: Validates that no unresolved hard constraints exist in the selected range, then updates `status = 'PUBLISHED'`, sets `published_at` and `published_by`, and emits `ROSTER_PUBLISHED` event to the outbox.

### 3.3 Conflict Detection (`roster_conflict_service.go`)
- Detects:
  - Unassigned employees in active departments.
  - Overtime cap violations.
  - Insufficient rest gaps.
  - Understaffed shifts (actual headcount < minimum required per line/shift).

---

## 4. Implementation Checklist

- [x] Create `backend/internal/logic/roster/cba_validator.go` with unit tests for all 5 rules.
- [x] Create `backend/internal/logic/roster/roster_generator_service.go` (integrated in `roster_service.go`).
- [x] Create `backend/internal/logic/roster/roster_entry_service.go` (CRUD, pagination, grid aggregator in `roster_service.go`).
- [x] Create `backend/internal/logic/roster/roster_publishing_service.go` (integrated in `roster_service.go`).
- [x] Create `backend/internal/logic/roster/roster_conflict_service.go` (integrated in `roster_service.go`).
- [x] Write comprehensive unit tests in `backend/internal/logic/roster/cba_validator_test.go`.
