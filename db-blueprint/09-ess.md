# Module 7 — Employee Self-Service (ESS)

Source: [modules/MOD-07_ESS_SelfService.md](../modules/MOD-07_ESS_SelfService.md) · Depends on: [03-workforce.md](03-workforce.md), [04-roster-shift.md](04-roster-shift.md), [05-time-attendance.md](05-time-attendance.md), [06-payroll.md](06-payroll.md)

Tables: ESS_LEAVE_REQUESTS, ESS_LEAVE_REQUEST_LINES, LEAVE_BALANCES, ESS_NOTIFICATIONS, PROFILE_EDIT_REQUESTS

> Employee-facing layer. Every endpoint resolves `me` from the JWT — no `:employeeId` params
> anywhere, so there's no IDOR surface. `ess_leave_requests` is the request-of-record; MOD-03's
> `leave_requests` (05-time-attendance.md) is a read mirror kept in sync via events.

```mermaid
erDiagram
    EMPLOYEES ||--o{ ESS_LEAVE_REQUESTS : "submits"
    TBL_LEAVE_TYPE ||--o{ ESS_LEAVE_REQUESTS : "typed as"
    ESS_LEAVE_REQUESTS ||--o{ ESS_LEAVE_REQUEST_LINES : "spans days"
    EMPLOYEES ||--o{ LEAVE_BALANCES : "accrues"
    TBL_LEAVE_TYPE ||--o{ LEAVE_BALANCES : "typed as"
    EMPLOYEES ||--o{ ESS_NOTIFICATIONS : "receives"
    EMPLOYEES ||--o{ PROFILE_EDIT_REQUESTS : "requests"
```

## ESS_LEAVE_REQUESTS

> Header row for one leave episode — one `leave_type_id`, one approval, one `date_from`–`date_to`
> range. Per-day granularity (including partial-hour days) lives in `ESS_LEAVE_REQUEST_LINES`, e.g.
> 1 hour of Personal Leave on day 1 and a full day of Personal Leave on day 2, both under the same
> header/approval. `date_from`/`date_to`/`total_hours_requested` are maintained by the app whenever
> lines are added/removed — Postgres can't `GENERATED`-compute a column from child rows the way
> `total_available` below is computed within a single row. Splitting one date across two *different*
> leave types (e.g. Pregnancy Leave for the first half of a shift, Annual Leave for the second half)
> still means two separate header rows — a header's lines all share its `leave_type_id`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| leave_type_id | UUID | FK → tbl_leave_type(id) |
| date_from / date_to | DATE | MIN/MAX of this request's line dates — app-maintained |
| total_hours_requested | DECIMAL(6,2) | SUM of `ess_leave_request_lines.hours_requested` — app-maintained |
| reason | TEXT | |
| attachment_url | TEXT | e.g. doctor's note for sick leave |
| status | ENUM | PENDING / APPROVED / REJECTED / CANCELLED, default PENDING |
| approved_by / approved_at | UUID / TIMESTAMPTZ | approved_by FK → users(id) — the employee's supervisor |
| rejection_reason | TEXT | |
| ta_processed / ta_processed_at | BOOLEAN / TIMESTAMPTZ | Whether MOD-03's attendance matrix has picked this up |
| created_at / updated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(employee_id, status)`; `(status, date_from)` (partial, PENDING).

## ESS_LEAVE_REQUEST_LINES

> One row per calendar date covered by a request, each with its own `hours_requested` — this is
> what lets a single leave episode mix a 1-hour day with a full-day day. `employee_id` is
> denormalized from the header so attendance processing (MOD-03's
> [`attendance_segments`](05-time-attendance.md#attendance_segments), `resolution_type =
> LEAVE_APPLIED`) can look up "does this employee have approved leave on this date" without a join.
> `hours_requested` is capped at the employee's scheduled shift hours for `leave_date` (from
> `shift_types` / roster entry) — a "full day" is however many hours that shift runs, not a fixed 8.
> On a split-shift day (multiple `roster_entries` segments), the hours apply against whichever
> segment(s) the leave was approved for.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| leave_request_id | UUID | FK → ess_leave_requests(id) |
| employee_id | UUID | FK → employees(id) — denormalized from the header |
| leave_date | DATE | |
| hours_requested | DECIMAL(4,2) | e.g. 1.00, 4.00, 8.00 |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(leave_request_id, leave_date)` — one line per day within a request. No cross-request
uniqueness on `(employee_id, leave_date)`: two *different* headers (different `leave_type_id`, e.g.
Pregnancy Leave for the first half of a shift and Annual Leave for the second half) are allowed to
each hold a line on the same date, so overlap — lines from other PENDING/APPROVED requests summing
to more hours than the employee's shift that day — is checked at approval time, not by a DB
constraint.
Indexes: `(leave_request_id)`; `(employee_id, leave_date)` (partial, via requests with status IN PENDING/APPROVED) — speeds both the attendance lookup and the overlap check above.

## LEAVE_BALANCES

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| leave_type_id | UUID | FK → tbl_leave_type(id) |
| year | INTEGER | |
| entitled_days | DECIMAL(5,1) | Accrues monthly — the applicable tier's `annual_leave_amount_per_year ÷ 12`, looked up from [`annual_leave_entitle_setting`](02-setting.md#annual_leave_entitle_setting) by the employee's completed years of service (statutory default: 18/year from `start_year = 0`); see that table's open conflict note on whether a separate 12-month usage-eligibility gate still applies on top of accrual |
| carried_over | DECIMAL(5,1) | Max 6 days from prior year, forfeits 31 March |
| total_available | DECIMAL(5,1) | GENERATED — entitled_days + carried_over |
| days_used | DECIMAL(5,1) | |
| days_pending | DECIMAL(5,1) | Approved but date_from hasn't passed yet |
| days_remaining | DECIMAL(5,1) | GENERATED — total_available − days_used − days_pending |
| last_accrual_month | VARCHAR(7) | |
| updated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(employee_id, leave_type_id, year)`. Deduction happens at approval time (moves to days_pending), not at date_from, to prevent over-booking (§5.3). Balances stay day-denominated: each `ess_leave_request_lines.hours_requested` is converted to a day-fraction (hours ÷ that date's scheduled shift hours) and summed into `days_used`/`days_pending`.

## ESS_NOTIFICATIONS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| type | VARCHAR(40) | LEAVE_APPROVED / LEAVE_REJECTED / PAYSLIP_READY / CERT_EXPIRING / SHIFT_CHANGED / ANOMALY_FLAGGED |
| title / body | VARCHAR(120) / TEXT | |
| link | TEXT | Deep link within the ESS app |
| is_read / read_at | BOOLEAN / TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

Content must be non-sensitive — no salary figures in push notification bodies (§8).
Index: `(employee_id, is_read, created_at DESC)`.

## PROFILE_EDIT_REQUESTS

> Employee-initiated changes to their own contact details — routed to HR_ADMIN (not their supervisor, for PII sensitivity) before being applied to MOD-01's `employees` table.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| field_name | VARCHAR(40) | mobile_primary / personal_email / emergency_contact_* only — national_id, bank account, grade, salary are not editable via ESS |
| current_value / requested_value | TEXT | |
| reason | TEXT | |
| status | ENUM | PENDING / APPROVED / REJECTED, default PENDING |
| reviewed_by / reviewed_at / rejection_note | UUID / TIMESTAMPTZ / TEXT | reviewed_by FK → users(id) |
| applied_at | TIMESTAMPTZ | When pushed to MOD-01 |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

---

### Leave Entitlement Reference (§1.3)

> Seed rows for [`tbl_leave_type`](03-workforce.md#tbl_leave_type) — `Type` maps to `abbreviation`/`name`.

| Type | Days/Year | Carryover |
|---|---|---|
| ANNUAL | 12 | Max 6 |
| SICK | Unlimited (w/ doctor's note) | No |
| MATERNITY | 90 | No |
| PATERNITY | 2 | No |
| EMERGENCY | 2 | No |
| MARRIAGE | 3 | No |
| UNPAID | By agreement | No |

---

*Prev: ← [08-analytics.md](08-analytics.md) · Next: none (terminal module) · Root: [03-workforce.md](03-workforce.md)*
