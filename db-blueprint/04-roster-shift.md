# Module 2 — Roster & Shift

Source: [modules/MOD-02_Roster_Shift.md](../modules/MOD-02_Roster_Shift.md) · Depends on: [03-workforce.md](03-workforce.md)

Tables: SHIFT_TYPES, ROSTER_ENTRIES, SHIFT_SWAP_REQUESTS, HOLIDAY_CALENDAR, HOLIDAY_SWAPS, OT_USAGE_SUMMARY (materialized view)

```mermaid
erDiagram
    EMPLOYEES ||--o{ ROSTER_ENTRIES : "scheduled"
    SHIFT_TYPES ||--o{ ROSTER_ENTRIES : "defines"
    TBL_SHIFT ||--o{ SHIFT_TYPES : "made up of segments"
    EMPLOYEES ||--o{ SHIFT_SWAP_REQUESTS : "requests (as requester)"
    EMPLOYEES ||--o{ SHIFT_SWAP_REQUESTS : "targeted (as target)"
    SHIFT_TYPES ||--o{ SHIFT_SWAP_REQUESTS : "involves"
    ROSTER_ENTRIES ||--o{ OT_USAGE_SUMMARY : "aggregates into"
    HOLIDAY_CALENDAR ||--o{ HOLIDAY_SWAPS : "substituted by"
    PLANTS ||--o{ HOLIDAY_SWAPS : "declared for"
    EMPLOYEES ||--o{ HOLIDAY_SWAPS : "individual override"
```

`TBL_SHIFT` (the employee-level shift policy, e.g. `MS`/`NS`) is defined in
[03-workforce.md](03-workforce.md); `SHIFT_TYPES` rows are the policy's constituent daily segments.

## SHIFT_TYPES

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| shift_id | UUID | FK → tbl_shift(id) (see [03-workforce.md](03-workforce.md)) — parent policy this segment belongs to |
| code | VARCHAR(5) | Segment code, e.g. MS-1 / MS-2 / NS-1 / NS-2; legacy single-segment codes A1 / B2 / C3 / OT / OFF / SICK / SUSP still valid |
| name | VARCHAR(60) | |
| day_of_week | SMALLINT | 0=Sunday..6=Saturday; NULL = applies every day. Lets a policy define different start/end per weekday |
| start_time / end_time | TIME | NULL for OFF/SICK; crosses midnight when `end_time < start_time` (e.g. C3 22:00→06:00+1) — computed, not stored |
| night_shift_start | TIME | Clock time the night-differential window opens; nullable if segment has none |
| overtime_1_5x_start | TIME | Clock time OT pay switches to 1.5x; nullable if shift isn't OT-eligible |
| overtime_2x_start | TIME | Clock time OT pay switches to 2x; nullable |
| late_grace_minutes | SMALLINT | Minutes after `start_time` a clock-in is still tolerated before counting as "late" (§TBL_SHIFT `total_limited_come_late_and_leave_early_per_month`) |
| early_leave_grace_minutes | SMALLINT | Minutes before `end_time` a clock-out is still tolerated before counting as "early leave" |
| shift_premium | DECIMAL(10,2) | Per-shift premium (e.g. night differential) |
| is_ot_eligible | BOOLEAN | |
| color_hex | VARCHAR(7) | UI display |
| is_active | BOOLEAN | |
| tenant_id | UUID | FK → tenants(id) |
| created_at | TIMESTAMPTZ | |

`night_shift_start`, `overtime_1_5x_start`, and `overtime_2x_start` are start-only by design — each
window's end is whichever of the other thresholds (or `end_time`) comes next in the day's sequence,
derived at read time rather than stored. Index: `shift_id`.

## ROSTER_ENTRIES

> One row per employee per planned shift segment per day — usually one, but an employee can hold
> more than one on the same `shift_date` for a split shift (e.g. `MS-1` in the morning, `NS-1` in
> the afternoon). This is the planned schedule MOD-03 compares actual punches against — see
> [`attendance_segments`](05-time-attendance.md#attendance_segments), which mirrors this same split.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| shift_date | DATE | |
| shift_type_id | UUID | FK → shift_types(id) |
| ot_hours | DECIMAL(4,2) | Pre-authorized OT hours; populated only when shift_type is OT |
| ot_authorized_by / ot_authorized_at | UUID / TIMESTAMPTZ | ot_authorized_by FK → users(id) |
| ot_reason | TEXT | |
| status | ENUM | DRAFT / PUBLISHED / LOCKED, default DRAFT |
| published_at / published_by | TIMESTAMPTZ / UUID | published_by FK → users(id) |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(employee_id, shift_date, shift_type_id)` — relaxed from a single shift per day so one
employee can hold multiple planned segments on the same date; each row is already self-contained
(its own `shift_type_id`, `ot_hours`, etc.) so no header/line split was needed here.
`LOCKED` entries become immutable once MOD-03 confirms attendance for that date.
Indexes: `(employee_id, shift_date)`; `(shift_date, tenant_id)`; `(status, shift_date)`.

## SHIFT_SWAP_REQUESTS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| requester_id | UUID | FK → employees(id) |
| target_id | UUID | FK → employees(id), nullable — NULL = open request (broadcast to eligible peers) |
| requester_date / target_date | DATE | The two dates being swapped |
| requester_shift_id / target_shift_id | UUID | FK → shift_types(id) each |
| reason | TEXT | |
| status | ENUM | PENDING / ACCEPTED / REJECTED / CANCELLED / APPROVED, default PENDING |
| approved_by / approved_at | UUID / TIMESTAMPTZ | approved_by FK → users(id) — supervisor final approval |
| rejection_reason | TEXT | |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

Both employees must be in the same plant; CBA constraints (§5.1) are re-checked for both after the proposed swap. Approval updates both `roster_entries` rows atomically.
Indexes: `(requester_id, status)`; `(target_id, status)`.

## HOLIDAY_CALENDAR

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| holiday_from | DATE | |
| holiday_to | DATE | >= holiday_from; single-day holidays have holiday_to = holiday_from |
| name | VARCHAR(100) | |
| holiday_type | ENUM | NATIONAL / COMPANY / OPTIONAL |
| applies_to_all | BOOLEAN | Default true |
| plant_ids | UUID[] | NULL = all plants; array of plants(id) when scoped |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

Every date in `[holiday_from, holiday_to]` counts as a holiday. No two rows for the same tenant may have overlapping ranges. OT on national holidays calculates at 200% (rate logic lives in MOD-04).

## HOLIDAY_SWAPS

> Substitutes a holiday or the weekly off day (Sunday, or whatever `tbl_shift.off_day` resolves to) with an
> ordinary working day: `original_date` flips to a working day and `swapped_date` becomes the day off
> instead. Distinct from `SHIFT_SWAP_REQUESTS`, which trades shifts between two employees on their existing
> roster — this changes what a date *is* (holiday/rest day vs. working day), either plant-wide or for one
> employee.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| swap_type | ENUM | HOLIDAY / WEEKLY_OFF — which kind of non-working day `original_date` is |
| original_date | DATE | The holiday or weekly-off date being converted to a working day |
| holiday_id | UUID | FK → holiday_calendar(id), nullable — set when swap_type = HOLIDAY, NULL for WEEKLY_OFF |
| swapped_date | DATE | The ordinary weekday (Mon–Sat, or any non-off day) that becomes the day off instead |
| scope | ENUM | PLANT / EMPLOYEE |
| plant_id | UUID | FK → plants(id), nullable — required when scope = PLANT; NULL = all plants |
| employee_id | UUID | FK → employees(id), nullable — required when scope = EMPLOYEE |
| reason | TEXT | |
| status | ENUM | DRAFT / PENDING / APPROVED / REJECTED / CANCELLED, default PENDING |
| approved_by / approved_at | UUID / TIMESTAMPTZ | approved_by FK → users(id) |
| rejection_reason | TEXT | |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

`swapped_date` must not itself already be a holiday, an existing weekly off, or the target of another
active swap. On `APPROVED`, roster generation flips `roster_entries` for every affected employee (scope =
PLANT: all employees at `plant_id`, or all plants when NULL; scope = EMPLOYEE: just `employee_id`) —
`original_date` gets each employee's normal scheduled shift in place of OFF, and `swapped_date` gets OFF in
place of their normal shift — atomically, the same way `SHIFT_SWAP_REQUESTS` approval flips both sides.
An EMPLOYEE-scoped row layered on top of a PLANT-scoped row for the same `original_date` is an individual
exception (e.g. one employee's compensatory day off lands on a different date than the rest of the plant).
MOD-04's OT/holiday pay-rate logic must check for an active swap covering a date before applying the 200%
holiday rate from `holiday_calendar` — a swapped `original_date` pays as a normal working day, not a
holiday.
Indexes: `(original_date, plant_id)`; `(original_date, employee_id)`; `(swapped_date)`.

## OT_USAGE_SUMMARY *(materialized view)*

> Aggregates `roster_entries` for weekly/monthly OT-cap constraint checks (§5.1). Refreshed on roster write.

| Column | Type | Notes |
|---|---|---|
| employee_id | UUID | FK → employees(id) |
| week_start | DATE | `date_trunc('week', shift_date)` |
| month_start | DATE | `date_trunc('month', shift_date)` |
| weekly_ot_hours | DECIMAL | SUM(ot_hours) for OT-eligible, non-DRAFT entries |
| ot_days | INTEGER | COUNT of OT entries |

Unique index on `(employee_id, week_start)`.

---

### CBA / Constraint Rules Encoded Here (§1.4, §5.1)

| Rule | Limit | Enforced via |
|---|---|---|
| Max OT per week | 8h | `ot_usage_summary.weekly_ot_hours` |
| Max OT per month | 24h | `ot_usage_summary` monthly aggregate |
| Min rest between shifts | 11h | Prev shift end + 11h ≤ new shift start |
| Consecutive night shifts | Max 5 | Count of consecutive C3 in `roster_entries` |
| Max consecutive working days | 6 | Count of consecutive non-OFF days |

### Auto-Roster Shift Jump (§5.6)

Auto-generated DRAFT entries default an employee to their `employees.shift_id` policy. If the date is a
weekend or in `holiday_calendar` and that policy has `tbl_shift.weekend_holiday_alternate_shift_id` set
(e.g. `MS` → `NS`), the alternate policy is assigned for that date instead, reverting on the next
non-weekend, non-holiday date. Policies with a null alternate never auto-jump. Manual overrides by a
supervisor always win.

### Weekly Rest Day (§5.7)

Auto-generation assigns `OFF` on each date whose weekday matches `tbl_shift.off_day` (default Sunday,
same 0=Sunday..6=Saturday convention as `shift_types.day_of_week`) — this is how the "Rest days per
week: min 1 day" constraint (§1.4) is actually satisfied. A supervisor can shift an employee's off day
for a given week, but the CBA engine still requires at least one `OFF` per calendar week.

---

*Prev: ← [03-workforce.md](03-workforce.md) · Next: → [05-time-attendance.md](05-time-attendance.md)*
