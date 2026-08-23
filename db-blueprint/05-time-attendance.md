# Module 3 — Time & Attendance

Source: [modules/MOD-03_Time_Attendance.md](../modules/MOD-03_Time_Attendance.md) · Depends on: [01-core-shared.md](01-core-shared.md), [03-workforce.md](03-workforce.md), [04-roster-shift.md](04-roster-shift.md)

Tables: CLOCK_EVENTS, CLOCK_SCAN_CORRECTION_REQUESTS, ATTENDANCE_RECORDS, ATTENDANCE_SEGMENTS, ATTENDANCE_INTERVALS, LEAVE_REQUESTS, LEAVE_REQUEST_LINES, PRODUCTION_TARGET_ACHIEVEMENTS, BIOMETRIC_DEVICES, ATTENDANCE_SETTING

```mermaid
erDiagram
    EMPLOYEES ||--o{ CLOCK_EVENTS : "punches"
    EMPLOYEES ||--o{ CLOCK_SCAN_CORRECTION_REQUESTS : "requests"
    CLOCK_EVENTS ||--o{ CLOCK_SCAN_CORRECTION_REQUESTS : "disputed by"
    CLOCK_SCAN_CORRECTION_REQUESTS |o--o| CLOCK_EVENTS : "produces on approval"
    EMPLOYEES ||--o{ ATTENDANCE_RECORDS : "has daily record"
    ATTENDANCE_RECORDS ||--o{ ATTENDANCE_SEGMENTS : "splits into"
    SHIFT_TYPES ||--o{ ATTENDANCE_SEGMENTS : "planned shift"
    ATTENDANCE_SEGMENTS ||--o{ ATTENDANCE_INTERVALS : "splits into"
    CLOCK_EVENTS ||--o| ATTENDANCE_INTERVALS : "resolves into (in/out)"
    EMPLOYEES ||--o{ LEAVE_REQUESTS : "requests"
    TBL_LEAVE_TYPE ||--o{ LEAVE_REQUESTS : "typed as"
    LEAVE_REQUESTS ||--o{ LEAVE_REQUEST_LINES : "spans days"
    PRODUCTION_LINES ||--o{ PRODUCTION_TARGET_ACHIEVEMENTS : "reports"
    PLANTS ||--o{ BIOMETRIC_DEVICES : "hosts"
    BIOMETRIC_DEVICES ||--o{ CLOCK_EVENTS : "emits"
    TENANTS ||--|| ATTENDANCE_SETTING : "configures"
```

## CLOCK_EVENTS

> Raw ingest from biometric devices, plus HR/supervisor-approved manual punches
> (`source = MANUAL`) — still append-only, never edited after insert either way.
> `attendance_records` is the derived/validated layer. A `MANUAL` row can only be inserted by the
> app as the side effect of a [`CLOCK_SCAN_CORRECTION_REQUESTS`](#clock_scan_correction_requests)
> row reaching `APPROVED` — there's no direct-insert path, so every manual punch is traceable back
> to the request (and its approver) that authorized it.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| badge_no | VARCHAR(8) | Matches employees.badge_no; NULL when `source = MANUAL` (no badge involved) |
| employee_id | UUID | FK → employees(id), nullable — resolved on ingest; NULL if badge unrecognized |
| event_time | TIMESTAMPTZ | |
| direction | ENUM | IN / OUT |
| source | ENUM | DEVICE / MANUAL, default DEVICE |
| device_id | VARCHAR(40) | Nullable — NULL when `source = MANUAL` |
| device_location | VARCHAR(80) | e.g. "Gate A", "Fabrication Floor"; nullable, NULL when `source = MANUAL` |
| is_valid | BOOLEAN | Default true; false if badge blocked |
| raw_payload | JSONB | Original device packet, for debugging; for `source = MANUAL`, holds `{correction_request_id}` instead |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(badge_no, event_time DESC)`; `(employee_id, event_time DESC)`; `(device_id, event_time DESC)`.

## CLOCK_SCAN_CORRECTION_REQUESTS

> Approval front door for a missed or mis-recorded punch — "employee forgot to scan" (no device
> event exists for that in/out at all) or "error scan" (a device event exists but at the wrong
> time, e.g. badge misread, device clock drift). Either way this table only ever *proposes* a
> corrected punch; nothing in `clock_events` or downstream `attendance_intervals` changes until
> `status` reaches `APPROVED`, at which point the app inserts one new `clock_events` row with
> `source = MANUAL` at `requested_time` and re-runs that employee/date through the normal §5.1
> ingest pipeline ([modules/MOD-03_Time_Attendance.md](../modules/MOD-03_Time_Attendance.md)) —
> the same pairing/anomaly logic that processes a device punch. The regenerated
> [`attendance_segments`](#attendance_segments) row lands on `resolution_type = OVERRIDE`,
> `resolved_by` set to the approver, same as a direct HR override — this table just adds a
> request/approve step in front of that existing resolution type rather than replacing it.
> Same as any other post-lock change, a request against an already-`is_locked` attendance record
> needs the SYSTEM_ADMIN override + escalation audit event described under `attendance_records`
> below (§5.3) — ordinary SUPERVISOR/HR_ADMIN approval isn't enough once the month is locked.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| attendance_date | DATE | The day the punch belongs to |
| direction | ENUM | IN / OUT |
| requested_time | TIMESTAMPTZ | The corrected/added punch time being proposed |
| disputed_clock_event_id | UUID | FK → clock_events(id), nullable — the erroneous device punch this replaces ("error scan"); NULL when no punch was recorded at all ("forgot to scan") |
| reason_code | ENUM | FORGOT_SCAN / DEVICE_ERROR / SYSTEM_DOWNTIME / OTHER |
| reason_note | TEXT | |
| attachment_url | TEXT | Nullable — supporting evidence (gate log photo, supervisor confirmation) |
| status | ENUM | PENDING / APPROVED / REJECTED / CANCELLED, default PENDING |
| requested_by | UUID | FK → users(id) — the employee (self) or a supervisor filing on their behalf |
| approved_by / approved_at | UUID / TIMESTAMPTZ | approved_by FK → users(id) — must hold SUPERVISOR (own team, §1.5) or HR_ADMIN |
| rejection_reason | TEXT | |
| resulting_clock_event_id | UUID | FK → clock_events(id), nullable — the `source = MANUAL` row created on approval; NULL until then |
| created_at / updated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(employee_id, attendance_date, direction)` partial, `WHERE status = 'PENDING'` — only one
open request per punch slot at a time.
Indexes: `(employee_id, attendance_date DESC)`; `(status, attendance_date)` partial, `PENDING` — the
approval queue.

## ATTENDANCE_RECORDS

> One row per employee per day — the validated attendance ledger payroll reads from. Per-shift-segment
> detail (clock times, hours, anomalies) lives in `ATTENDANCE_SEGMENTS`; a split shift (e.g. `MS-1` in
> the morning, `NS-1` in the afternoon — mirroring the split now allowed on
> [`roster_entries`](04-roster-shift.md#roster_entries)) produces multiple segments under one header.
> `status`/`has_anomaly` here are the day's rollup, app-maintained from that day's segments — Postgres
> can't `GENERATED`-compute a column from child rows, the same limitation noted on `leave_requests`.
> `ot_hour_part1`/`ot_hour_part2` live here rather than on `ATTENDANCE_SEGMENTS` because Cambodia's
> daily OT cap (8h normal + 2h OT = 10h/day, per §Overtime Compliance below) is scoped to
> `(employee_id, attendance_date)` — not per shift. Capping OT per segment instead would let a
> split-shift day (`MS-1` + `NS-1`) sneak through with up to 2h "legal" OT on *each* segment.
> `ot_hours_dayoff`/`ot_hours_holiday` are a third and fourth, mutually exclusive OT bucket for a
> day the employee wasn't scheduled to work at all (`status = 'OFF'` — weekly rest day, e.g. Sunday
> — vs. `status = 'H'` — public holiday) — the whole day is premium OT, not split into a
> normal-vs-legal tier, so `ot_hour_part1`/`ot_hour_part2` stay 0 on such a day and vice versa.
> Kept as two separate columns rather than one, because Cambodia pays them at different rates —
> rest-day OT at 200% (×2.0), public-holiday OT at 100% (×1.0) on top of that day's already-paid
> holiday wage (§OT_SETTLEMENT_LINES, [06b-ot-settlement.md](06b-ot-settlement.md)) — not the tiered
> weekend/holiday formula this doc inherited from its Indonesian starting point (§Calculation
> Reference "OT weekend/holiday" is that leftover placeholder, not what Cambodia's OT_SETTLEMENT
> actually uses). A public holiday landing on the employee's weekly rest day is an open edge case —
> which column wins isn't specified yet.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| attendance_date | DATE | |
| status | ENUM | P (present) / L (late) / A (absent) / S (sick) / C (annual leave) / H (holiday) / OFF / OT / SUSP, default A — rollup of the day's segments |
| has_anomaly | BOOLEAN | Default false — true if any segment has an unresolved anomaly |
| ot_hour_part1 | DECIMAL(4,2) | App-maintained — `LEAST(SUM of that day's attendance_segments.ot_hours, 2)`. Cambodia's legal daily OT allowance. 0 when `status IN ('OFF','H')` |
| ot_hour_part2 | DECIMAL(5,2) | App-maintained — day's total confirmed OT minus `ot_hour_part1`. OT beyond the legal daily cap. 0 when `status IN ('OFF','H')` |
| ot_hours_dayoff | DECIMAL(5,2) | App-maintained — SUM of that day's `attendance_segments` worked hours (`regular_hours + ot_hours`) when `status = 'OFF'` (weekly rest day); 0 otherwise |
| ot_hours_holiday | DECIMAL(5,2) | Same, but for `status = 'H'` (public holiday). Distinct from the pre-existing `pay_lines.ot_hours_holiday` (§06-payroll.md), which is planned/authorized OT from MOD-02, not actual confirmed attendance, and doesn't distinguish rest-day from public-holiday OT at all — open reconciliation item, same category as `ot_hour_part1`/`ot_hour_part2` having superseded a simpler original model |
| exceeds_legal_ot | BOOLEAN | GENERATED — `ot_hour_part2 > 0`. Same-row computation, unlike the two sums above |
| ot_part2_settled_pay_line_id | UUID | Back-reference to `pay_lines.id` — deferred FK, not enforced at the DB level: MOD-04 Payroll is built after MOD-03 Attendance (see `leave_requests.ess_request_id` for the same forward-reference pattern). NULL until a `REGULAR` run pays this day's `ot_hour_part2` as part of its monthly aggregate. Settlement via an off-cycle `OT_SETTLEMENT_RUNS` batch does **not** stamp this column — that path dedupes itself via `(employee_id, attendance_date)` matched against `ot_settlement_lines` joined through to its parent `OT_SETTLEMENTS.employee_id` (§06b-ot-settlement.md) — app-enforced rather than a DB constraint, since `ot_settlement_lines` stores no `employee_id` and holds no relationship back to `attendance_records` at all. A `REGULAR` run's aggregation query must itself exclude any day already matched that way, in addition to filtering `ot_part2_settled_pay_line_id IS NULL` — the two checks together are what prevent double payment across all three paths |
| dayoff_settled_pay_line_id | UUID | Same purpose and same two-path caveat as `ot_part2_settled_pay_line_id` above, but for `ot_hours_dayoff` |
| holiday_settled_pay_line_id | UUID | Same, but for `ot_hours_holiday` |
| is_locked | BOOLEAN | Default false — set true after payroll run; disables further edits to this record and its segments |
| locked_at / locked_by | TIMESTAMPTZ / UUID | locked_by FK → users(id) |
| created_at / updated_at / updated_by | TIMESTAMPTZ / TIMESTAMPTZ / UUID | updated_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(employee_id, attendance_date)`. Post-lock corrections require SYSTEM_ADMIN override + escalation audit event (§5.3).
Indexes: `(employee_id, attendance_date DESC)`; `(attendance_date, tenant_id)`; `has_anomaly` (partial); `(status, attendance_date)`; `(ot_part2_settled_pay_line_id)` (partial, `exceeds_legal_ot = true AND ot_part2_settled_pay_line_id IS NULL`) — the unsettled-OT worklist a `REGULAR` run's aggregation (still excluding rows already in `ot_settlement_lines`) pulls from; `(dayoff_settled_pay_line_id)` (partial, `ot_hours_dayoff > 0 AND dayoff_settled_pay_line_id IS NULL`) and `(holiday_settled_pay_line_id)` (partial, `ot_hours_holiday > 0 AND holiday_settled_pay_line_id IS NULL`) — same worklist pattern for each of the two day-type buckets.

### Overtime Compliance (Cambodia Labor Law)

Cambodia caps daily working time at 10 hours — 8 normal + 2 overtime — so `ot_hour_part1` *is* the
legal OT allowance and `ot_hour_part2` is, by definition, OT beyond the standard limit. This isn't
enforced as a hard block (factories do run over it and still need to pay for it), but it's meant to
be visible and auditable: `exceeds_legal_ot` is the query hook for compliance reporting, and pairs
with [`roster_entries`](04-roster-shift.md#roster_entries)'s existing `ot_authorized_by`/`ot_reason`
— any planned `ot_hours > 2` there should carry a reason, giving every day that pushes past the legal
cap a documented justification on file. Not yet reflected in the source
`modules/MOD-03_Time_Attendance.md` doc — flag it there if/when this blueprint gets reconciled back.

## ATTENDANCE_SEGMENTS

> One row per shift worked (or scheduled but missed) that day — one for a normal day, two or more for
> a split shift. Punch detail lives in `ATTENDANCE_INTERVALS` below: a segment can hold more than one
> punch pair if the employee stepped away mid-shift (e.g. scanned 7:00–9:00, took 1 hour of leave,
> scanned again 10:00–11:00 — all still one `MS-1` segment). `regular_hours` here is an
> app-maintained sum of the segment's intervals — Postgres can't `GENERATED`-compute across child
> rows, the same limitation as `attendance_records.status` above. `late_minutes` compares the first
> interval's `clock_in_time` against shift start; `early_depart_min` compares the last interval's
> `clock_out_time` against shift end. A segment still carries its own anomaly independently of other
> segments that day: on a split-shift day, `MS-1` can be on time while `NS-1` runs late.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| attendance_record_id | UUID | FK → attendance_records(id) |
| employee_id | UUID | FK → employees(id) — denormalized from the header |
| planned_shift_id | UUID | FK → shift_types(id) — from the matching `roster_entries` segment |
| late_minutes / early_depart_min | INTEGER | Default 0 |
| regular_hours | DECIMAL(5,2) | SUM of `attendance_intervals.worked_hours` — except when `resolution_type = PRODUCTION_TARGET_MET`, where it's credited as the segment's full planned shift hours regardless of actual worked hours (§ Production-Target Early Release below) |
| ot_hours | DECIMAL(5,2) | Confirmed OT for this segment (from MOD-02 pre-authorization). The legal daily OT tiering (`ot_hour_part1`/`ot_hour_part2`) applies across all of the day's segments together, not per segment — see `attendance_records` above |
| has_anomaly | BOOLEAN | Default false |
| anomaly_type | VARCHAR(40) | LATE / ABSENT / EARLY_DEPART / NO_CLOCK_OUT / UNPLANNED_OT / MID_SHIFT_GAP — the last for a gap between two intervals not covered by an approved leave line |
| anomaly_resolved | BOOLEAN | Default false |
| resolution_type | VARCHAR(40) | APPROVED / LEAVE_APPLIED / OVERRIDE / AUTO / PRODUCTION_TARGET_MET — `OVERRIDE` reached either directly (HR corrects clock times in the Anomaly Workbench) or via an approved [`clock_scan_correction_requests`](#clock_scan_correction_requests) row |
| resolved_by / resolved_at / resolution_note | UUID / TIMESTAMPTZ / TEXT | resolved_by FK → users(id) |
| created_at / updated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(attendance_record_id, planned_shift_id)` — one segment per shift per day.
Indexes: `(attendance_record_id)`; `has_anomaly`/`anomaly_resolved` (partial).

## ATTENDANCE_INTERVALS

> One row per punch pair within a segment — one for a normal shift, two or more when the employee
> clocks out and back in mid-shift (a leave-covered gap, an errand, a break the badge system tracks).
> `worked_hours` is a same-row `GENERATED` column (unlike the sums on `ATTENDANCE_SEGMENTS` and
> `ATTENDANCE_RECORDS` above, this one only depends on its own two timestamps, so Postgres can
> compute it directly) — `NULL` while `clock_out_time` is still `NULL` (open punch, i.e. the
> `NO_CLOCK_OUT` anomaly case). The gap between one interval's `clock_out_time` and the next
> interval's `clock_in_time` reconciles against [`leave_request_lines`](#leave_request_lines) the
> same way a whole missed segment does: an approved line whose `hours_requested` covers the gap
> clears it; otherwise the segment gets flagged `MID_SHIFT_GAP`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| attendance_segment_id | UUID | FK → attendance_segments(id) |
| clock_in_time / clock_out_time | TIMESTAMPTZ | clock_out_time nullable — NULL while the punch is still open |
| clock_in_event_id / clock_out_event_id | UUID | FK → clock_events(id) each; clock_out_event_id nullable |
| worked_hours | DECIMAL(5,2) | GENERATED — `clock_out_time − clock_in_time`, NULL if clock_out_time is NULL |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(attendance_segment_id, clock_in_time)`.

### Protected Early-Leave Accommodations (§5.9)

Before flagging a segment's `anomaly_type = EARLY_DEPART`, the calc checks for an `ACTIVE`
[`employee_work_accommodations`](03-workforce.md#employee_work_accommodations) row for the employee
covering the parent `attendance_records.attendance_date`. If one exists, its `early_leave_minutes` is
added to the segment's `shift_types.early_leave_grace_minutes` before comparing against the segment's
last interval's `clock_out_time` — so a pregnancy or disability accommodation absorbs the first 15
minutes of early departure beyond the normal grace period, and a post-maternity accommodation absorbs
30, without either counting as that segment's `late_minutes`/`early_depart_min` anomaly or feeding
into disciplinary escalation (§EMPLOYEE_DISCIPLINARY_RECORDS). Multiple accommodations can't stack —
only one `ACTIVE` row per employee per `accommodation_type`, and if an employee somehow qualifies
under more than one type the calc takes the larger allowance. On a split-shift day, the same
accommodation applies independently to whichever segment ends early.

### Production-Target Early Release

> Not yet reflected in the source `modules/MOD-03_Time_Attendance.md` doc — flag it there if/when
> this blueprint gets reconciled back.

Before flagging a segment's `anomaly_type = EARLY_DEPART`, the calc also checks whether the
employee's production line (`employees.line_id`) has a `PRODUCTION_TARGET_ACHIEVEMENTS` row for the
segment's date with `target_met_at` at or before the segment's last interval's `clock_out_time`. If
so, the departure isn't flagged, `resolution_type` is set to `PRODUCTION_TARGET_MET`, and —
unlike the accommodation case above, which only absorbs a grace window of minutes — `regular_hours`
is credited as the segment's full planned shift hours (its `shift_types` start/end duration) rather
than the actual sum of `attendance_intervals.worked_hours`: the employee is paid the roster-planned
day even though they left once the line hit target. This only applies to `EARLY_DEPART`; it doesn't
excuse a `LATE` arrival or a `MID_SHIFT_GAP` earlier in the same segment.

## PRODUCTION_TARGET_ACHIEVEMENTS

> Thin signal table, not a production-tracking system — this HRMS doesn't own units/quotas, which
> are manufacturing-execution (MES) territory. A row here just records *that* a production line's
> daily target was confirmed met and *when*, mirrored in via an inbound event the same way
> `leave_requests` mirrors `ess_leave_requests`, per this blueprint's convention that cross-domain
> facts integrate via events rather than owned tables (see [00-overview.md](00-overview.md) §Module
> Dependency Order). `production_line_id` FKs to
> [`production_lines`](01-core-shared.md#production_lines); an employee's line comes from
> `employees.line_id`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| production_line_id | UUID | FK → production_lines(id) |
| achievement_date | DATE | |
| target_met_at | TIMESTAMPTZ | When the line's daily production target was confirmed met |
| source_system | VARCHAR(40) | e.g. `MES` — external system that emitted the event |
| source_ref | VARCHAR(80) | External record reference, nullable — for tracing back to the source event |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(production_line_id, achievement_date)` — one achievement per line per day.
Indexes: `(production_line_id, achievement_date DESC)`.

## LEAVE_REQUESTS

> Header mirror of MOD-07's `ess_leave_requests`, sourced via event, stored here for
> attendance-side processing. Per-day detail (including partial-hour days) mirrors into
> `LEAVE_REQUEST_LINES` the same way.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| leave_type_id | UUID | FK → tbl_leave_type(id) |
| date_from / date_to | DATE | Mirrors `ess_leave_requests.date_from`/`date_to` |
| total_hours_requested | DECIMAL(6,2) | Mirrors `ess_leave_requests.total_hours_requested` |
| reason | TEXT | |
| status | ENUM | PENDING / APPROVED / REJECTED / CANCELLED, default PENDING |
| approved_by / approved_at | UUID / TIMESTAMPTZ | approved_by FK → users(id) |
| rejection_reason | TEXT | |
| source_module | VARCHAR(10) | ESS / HR_DIRECT, default ESS |
| ess_request_id | UUID | Back-reference to MOD-07 `ess_leave_requests.id` |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(employee_id, date_from)`; `(status, date_from)` (partial, PENDING).

## LEAVE_REQUEST_LINES

> Mirror of MOD-07's `ess_leave_request_lines`. This is what `resolution_type = LEAVE_APPLIED` on
> `ATTENDANCE_SEGMENTS` actually reads: for a given `(employee_id, leave_date)`, an approved line
> here with `hours_requested` equal to that segment's scheduled shift hours clears the segment's
> anomaly outright; a partial-hour line (e.g. 1 hour) either offsets `late_minutes`/`early_depart_min`
> at the edges of the segment, or covers a gap between two [`attendance_intervals`](#attendance_intervals)
> mid-shift (clearing what would otherwise be a `MID_SHIFT_GAP` anomaly) — before any uncovered
> remainder is still flagged. On a split-shift day with multiple segments, the line's hours apply
> against whichever segment(s) they were approved for.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| leave_request_id | UUID | FK → leave_requests(id) |
| employee_id | UUID | FK → employees(id) — denormalized from the header |
| leave_date | DATE | |
| hours_requested | DECIMAL(4,2) | Mirrors `ess_leave_request_lines.hours_requested` |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(leave_request_id, leave_date)`.
Indexes: `(leave_request_id)`; `(employee_id, leave_date)`.

## BIOMETRIC_DEVICES

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| device_code | VARCHAR(40) | UNIQUE |
| location | VARCHAR(80) | |
| plant_id | UUID | FK → plants(id) |
| model | VARCHAR(60) | e.g. "ZKTeco F22" |
| ip_address | INET | |
| last_heartbeat | TIMESTAMPTZ | |
| is_online | BOOLEAN | Default false |
| tenant_id | UUID | FK → tenants(id) |

## ATTENDANCE_SETTING

> One row per tenant — same one-row-per-tenant pattern as
> [`profile_setting`](02-setting.md#profile_setting) and
> [`contract_severance_setting`](02-setting.md#contract_severance_setting): tenant-wide attendance
> policy toggles that don't belong to any single table above.
>
> **`flexible_shift`** — default false. When false (the default), an employee's daily schedule always
> follows their assigned `employees.shift_id` policy the way
> [Auto-Roster Shift Jump](04-roster-shift.md#auto-roster-shift-jump-56) already generates it —
> `roster_entries` stays the source of truth [`attendance_segments.planned_shift_id`](#attendance_segments)
> compares actual punches against. **Open item**: what `true` changes isn't modeled yet — presumably an
> employee stops being pinned to a fixed `shift_types` window (flexi-time, no late/early tolerance
> against a fixed `start_time`/`end_time`) — but neither `roster_entries` nor `attendance_segments` has
> an alternate code path for it today. **Flag before shipping `true` as a real option.**
>
> **`compliance_flag_normal_day` / `compliance_flag_sunday` / `compliance_flag_holiday`** — three
> independent booleans (default true) gating whether
> [Overtime Compliance](#overtime-compliance-cambodia-labor-law)'s `exceeds_legal_ot` reporting hook
> surfaces that day type — `normal_day` for an ordinary `attendance_records.status` day
> (`ot_hour_part1`/`ot_hour_part2`), `sunday` for `status = 'OFF'` (`ot_hours_dayoff`), `holiday` for
> `status = 'H'` (`ot_hours_holiday`). Turning one off only mutes that bucket from compliance
> reporting — it doesn't touch the underlying OT hours or pay.
>
> **`employee_accommodations_can_calculate_overtime`** — default false. Gates whether an `ACTIVE`
> [`employee_work_accommodations`](03-workforce.md#employee_work_accommodations) row
> (§[Protected Early-Leave Accommodations](#protected-early-leave-accommodations-59)) also counts
> toward that segment's `ot_hours`, on top of the early-departure grace it already absorbs — when
> false, an accommodation only ever shortens the shift without generating OT for the shortened time.
>
> **`second_day_becomes_first_if_month_starts_on_day_off_or_holiday`** — default false. When true, and
> the 1st calendar day of a month falls on a weekly rest day (`status = 'OFF'`) or a
> [`holiday_calendar`](04-roster-shift.md#holiday_calendar) entry, the attendance/compliance cycle
> treats the 2nd as that month's effective first day instead. **Open item**: which cycle this actually
> shifts — `ot_usage_summary.month_start` (§04-roster-shift.md), a payroll period boundary in
> `pay_runs` (§06-payroll.md), or purely a compliance-reporting label — isn't specified yet. **Flag for
> whoever owns the monthly-cycle boundary rule before this toggle does anything concrete.**
>
> **`auto_clear_attendance_log_after_download`** — default false. When true, after a
> [`biometric_devices`](#biometric_devices) sync successfully ingests its pending punches into
> `clock_events`, the app issues a device-side command to clear that device's onboard log — freeing
> device storage rather than leaving completed punches to accumulate on the terminal. `clock_events`
> itself is unaffected either way; this only controls the source device's own retention.
>
> **`allowance_employee_used_annual_leave_over_annual_leave_balance`** — default false. Gates whether
> an [`ess_leave_request_lines`](09-ess.md#ess_leave_request_lines)/`leave_request_lines` approval for
> a leave type with [`tbl_leave_type.deduct_from_annual_leave_entitle`](03-workforce.md#tbl_leave_type)
> `= true` may still go through when it would push
> [`leave_balances.days_remaining`](09-ess.md#leave_balances) negative — overriding, for that leave
> type only, the over-booking prevention `leave_balances`' own note already describes (§5.3,
> [09-ess.md](09-ess.md#leave_balances)). When false (the default), such a request is rejected at
> approval time the same as today; when true, it's allowed to post `days_used`/`days_pending` past
> `total_available`, letting an employee run an annual-leave balance negative (borrowing against future
> accrual) rather than being blocked outright. Leave types with `deduct_from_annual_leave_entitle =
> false` are unaffected either way — they were never checked against this balance to begin with.

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) — one config row per tenant |
| flexible_shift | BOOLEAN | Default false — false: roster follows the employee's assigned shift policy; see table note above |
| compliance_flag_normal_day | BOOLEAN | Default true — surface ordinary-day `exceeds_legal_ot` on compliance reporting |
| compliance_flag_sunday | BOOLEAN | Default true — surface weekly-rest-day (`ot_hours_dayoff`) OT on compliance reporting |
| compliance_flag_holiday | BOOLEAN | Default true — surface public-holiday (`ot_hours_holiday`) OT on compliance reporting |
| employee_accommodations_can_calculate_overtime | BOOLEAN | Default false — let an active work accommodation's shortened time also generate `ot_hours`; see table note above |
| second_day_becomes_first_if_month_starts_on_day_off_or_holiday | BOOLEAN | Default false — shift the monthly cycle's effective first day when the 1st is OFF/holiday; see table note above, which cycle it moves isn't resolved yet |
| auto_clear_attendance_log_after_download | BOOLEAN | Default false — clear a biometric device's onboard log after its punches are ingested into `clock_events` |
| allowance_employee_used_annual_leave_over_annual_leave_balance | BOOLEAN | Default false — allow an annual-leave-entitlement request to be approved past `leave_balances.days_remaining` instead of being blocked; see table note above |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

---

*Prev: ← [04-roster-shift.md](04-roster-shift.md) · Next: → [06-payroll.md](06-payroll.md)*
