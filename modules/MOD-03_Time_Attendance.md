# MOD-03 · Time & Attendance Module
**System:** Factory HRMS · Manufacturing-Grade  
**Module ID:** MOD-03  
**Module Name:** Time & Attendance (T&A)  
**Version:** 1.0  
**Status:** Blueprint · Ready for Development  
**Depends on:** MOD-01 (employee master, badge numbers) · MOD-02 (planned schedule)  
**Consumed by:** MOD-04 Payroll · MOD-06 Analytics · MOD-07 ESS

---

## 1. MODULE OVERVIEW

### 1.1 Purpose

MOD-03 is the **attendance ledger** of the factory. It ingests raw clock-in / clock-out events from biometric devices, compares them against the planned roster from MOD-02, and produces a validated daily attendance record per employee. Anomalies — late arrivals, early departures, absences, overtime overruns — are surfaced to supervisors for review and resolution before payroll locks the month.

### 1.2 Scope

| In Scope | Out of Scope |
|---|---|
| Biometric clock-in/out event ingestion | Biometric device firmware management |
| Anomaly detection vs. planned schedule | Shift planning (→ MOD-02) |
| Daily attendance status per employee | Leave balance deduction (→ MOD-07) |
| Leave request queue (approval trigger) | OT pay rate calculation (→ MOD-04) |
| Monthly attendance matrix per employee | Payslip generation (→ MOD-04) |
| Supervisor workbench for anomaly resolution | Safety incident tracking (→ MOD-05) |
| Attendance export for payroll input | |

### 1.3 Attendance Status Codes

| Code | Label | Meaning |
|---|---|---|
| P | Hadir | Present — clocked in within grace period |
| L | Terlambat | Late — clocked in after grace period (default 15 min) |
| A | Alpha | Absent — no clock-in, no approved leave |
| S | Sakit | Sick — approved sick leave from MOD-07 |
| C | Cuti | Annual leave — approved from MOD-07 |
| H | Libur | Holiday — national or company holiday |
| OFF | Istirahat | Rest day per roster |
| OT | Lembur | OT hours confirmed on top of regular shift |
| SUSP | Suspend | Employee suspended (from MOD-01) |

### 1.4 Grace Period Rules
- Standard late grace: 15 minutes (configurable per plant)
- 3 late arrivals in a calendar month = 1 absence equivalent (for PPh21 days-present calculation)
- Early departure < 30 min before shift end = "Early" warning (not full absence)
- Early departure ≥ 30 min before shift end = counted as half-absent

### 1.5 User Roles

| Role | Access | Can Do |
|---|---|---|
| HR_ADMIN | Full | All anomaly resolution, config, bulk correction |
| SUPERVISOR | Own team | Resolve anomalies for own team, approve leave |
| PAYROLL_MANAGER | Read-only | View confirmed attendance for payroll |
| EMPLOYEE | Own only | View own attendance, submit leave request |

---

## 2. INFORMATION ARCHITECTURE

### 2.1 Navigation Tree

- ⏱ **T&A** `[Alt+3]`
  - **Daily Overview** — default landing; today's status board
    - Present / Late / Absent / On Leave count cards
    - Real-time clock-in feed (last 20 events)
    - Filter by department / shift / status
  - **Anomaly Workbench**
    - All unresolved anomalies for current pay period
    - Bulk resolve: select anomalies → apply resolution
    - Resolution types: Approve absence, Convert to leave, Manual override
  - **Leave Queue**
    - Pending leave requests from ESS (MOD-07 feed)
    - Approve / Reject with comment
    - Auto-update attendance matrix on approval
  - **Monthly Attendance Matrix**
    - Employee × Day grid for selected month
    - Color-coded status cells
    - Download as Excel for payroll input
  - **Clock Event Log**
    - Raw biometric events (device, timestamp, badge, direction)
    - Used for debugging mismatches
  - **Settings**
    - Grace period config per plant/dept
    - Biometric device registration
    - Attendance rule configuration

---

## 3. DATA MODEL

### 3.1 Clock Events: `clock_events`

```sql
CREATE TABLE clock_events (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  badge_no        VARCHAR(8),                              -- matches employees.badge_no; null when source = MANUAL
  employee_id     UUID         REFERENCES employees(id),   -- resolved on ingest; null if badge unrecognized
  event_time      TIMESTAMPTZ  NOT NULL,
  direction       VARCHAR(3)   NOT NULL CHECK (direction IN ('IN','OUT')),
  source          VARCHAR(10)  NOT NULL DEFAULT 'DEVICE' CHECK (source IN ('DEVICE','MANUAL')),
  device_id       VARCHAR(40),                             -- null when source = MANUAL
  device_location VARCHAR(80),                             -- Gate A, Fabrication Floor, etc.; null when source = MANUAL
  is_valid        BOOLEAN      NOT NULL DEFAULT TRUE,       -- false if badge blocked
  raw_payload     JSONB,                                   -- original device packet (debugging); for source = MANUAL, holds {correction_request_id} instead
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_clock_badge_time    ON clock_events(badge_no, event_time DESC);
CREATE INDEX idx_clock_employee_time ON clock_events(employee_id, event_time DESC);
CREATE INDEX idx_clock_device        ON clock_events(device_id, event_time DESC);
```

> Raw ingest from biometric devices, plus HR/supervisor-approved manual punches (`source = MANUAL`) —
> still append-only, never edited after insert either way. `attendance_records` is the derived/
> validated layer. A `MANUAL` row is only ever inserted by the app as the side effect of a
> `clock_scan_correction_requests` row (§3.2) reaching `APPROVED` — there's no direct-insert path, so
> every manual punch is traceable back to the request and approver that authorized it.

### 3.2 Clock Scan Correction Requests: `clock_scan_correction_requests`

```sql
CREATE TABLE clock_scan_correction_requests (
  id                       UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id              UUID         NOT NULL REFERENCES employees(id),
  attendance_date          DATE         NOT NULL,           -- the day the punch belongs to
  direction                VARCHAR(3)   NOT NULL CHECK (direction IN ('IN','OUT')),
  requested_time           TIMESTAMPTZ  NOT NULL,           -- the corrected/added punch time being proposed
  disputed_clock_event_id  UUID         REFERENCES clock_events(id),  -- the erroneous device punch this replaces ("error scan"); null when no punch was recorded at all ("forgot to scan")
  reason_code              VARCHAR(20)  NOT NULL CHECK (reason_code IN ('FORGOT_SCAN','DEVICE_ERROR','SYSTEM_DOWNTIME','OTHER')),
  reason_note              TEXT,
  attachment_url           TEXT,                            -- supporting evidence (gate log photo, supervisor confirmation)
  status                   VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                           CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  requested_by             UUID         NOT NULL REFERENCES users(id),  -- the employee (self) or a supervisor filing on their behalf
  approved_by              UUID         REFERENCES users(id),           -- must hold SUPERVISOR (own team, §1.5) or HR_ADMIN
  approved_at              TIMESTAMPTZ,
  rejection_reason         TEXT,
  resulting_clock_event_id UUID         REFERENCES clock_events(id),   -- the source = MANUAL row created on approval; null until then
  created_at               TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id                UUID         NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_correction_open_slot ON clock_scan_correction_requests(employee_id, attendance_date, direction) WHERE status = 'PENDING';
CREATE INDEX idx_correction_employee_date    ON clock_scan_correction_requests(employee_id, attendance_date DESC);
CREATE INDEX idx_correction_queue            ON clock_scan_correction_requests(status, attendance_date) WHERE status = 'PENDING';
```

> Approval front door for a missed or mis-recorded punch — "forgot to scan" (no device event exists
> for that in/out at all) or "error scan" (a device event exists but at the wrong time, e.g. badge
> misread, device clock drift). This table only ever *proposes* a corrected punch; nothing in
> `clock_events` or downstream `attendance_intervals` changes until `status` reaches `APPROVED`, at
> which point the app inserts one new `clock_events` row with `source = MANUAL` at `requested_time` and
> re-runs that employee/date through the normal §5.1 ingest pipeline. The regenerated
> `attendance_segments` row lands on `resolution_type = OVERRIDE`, `resolved_by` set to the approver,
> same as a direct HR override — this table just adds a request/approve step in front of that
> resolution type. A request against an already-`is_locked` attendance record needs the same
> SYSTEM_ADMIN override + escalation audit event as any other post-lock change (§5.3) — ordinary
> SUPERVISOR/HR_ADMIN approval isn't enough once the month is locked.

### 3.3 Daily Attendance Records: `attendance_records`

```sql
CREATE TABLE attendance_records (
  id                            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id                   UUID         NOT NULL REFERENCES employees(id),
  attendance_date               DATE         NOT NULL,

  -- Rollup (app-maintained from this day's attendance_segments; Postgres can't
  -- GENERATED-compute a column from child rows)
  status                        VARCHAR(10)  NOT NULL DEFAULT 'A'
                                CHECK (status IN ('P','L','A','S','C','H','OFF','OT','SUSP')),
  has_anomaly                   BOOLEAN      NOT NULL DEFAULT FALSE,

  -- Overtime (Cambodia daily cap: 8h normal + 2h OT = 10h/day, scoped to employee_id +
  -- attendance_date, not per segment -- see Overtime Compliance note below)
  ot_hour_part1                 NUMERIC(4,2) NOT NULL DEFAULT 0,  -- LEAST(SUM of the day's attendance_segments.ot_hours, 2); legal daily OT allowance; 0 when status IN ('OFF','H')
  ot_hour_part2                 NUMERIC(5,2) NOT NULL DEFAULT 0,  -- day's total confirmed OT minus ot_hour_part1; OT beyond the legal daily cap; 0 when status IN ('OFF','H')
  ot_hours_dayoff                NUMERIC(5,2) NOT NULL DEFAULT 0,  -- SUM of that day's worked hours when status = 'OFF' (weekly rest day); paid at 200%; 0 otherwise
  ot_hours_holiday                NUMERIC(5,2) NOT NULL DEFAULT 0,  -- same, for status = 'H' (public holiday); paid at 100% on top of the day's holiday wage
  exceeds_legal_ot                BOOLEAN      GENERATED ALWAYS AS (ot_hour_part2 > 0) STORED,

  -- Settlement back-references (deferred FK -- MOD-04 Payroll not yet built; app-enforced dedupe,
  -- see table note below)
  ot_part2_settled_pay_line_id    UUID,        -- back-ref to pay_lines.id; null until a REGULAR run pays this day's ot_hour_part2
  dayoff_settled_pay_line_id      UUID,        -- same, for ot_hours_dayoff
  holiday_settled_pay_line_id     UUID,        -- same, for ot_hours_holiday

  -- Lock
  is_locked                       BOOLEAN      NOT NULL DEFAULT FALSE,  -- true after payroll run; disables further edits to this record and its segments
  locked_at                       TIMESTAMPTZ,
  locked_by                       UUID         REFERENCES users(id),

  -- Audit
  created_at                      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at                      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by                      UUID         REFERENCES users(id),
  tenant_id                       UUID         NOT NULL REFERENCES tenants(id),

  UNIQUE (employee_id, attendance_date)
);

CREATE INDEX idx_att_employee_date     ON attendance_records(employee_id, attendance_date DESC);
CREATE INDEX idx_att_date_dept         ON attendance_records(attendance_date, tenant_id);
CREATE INDEX idx_att_anomaly           ON attendance_records(has_anomaly) WHERE has_anomaly = TRUE;
CREATE INDEX idx_att_status            ON attendance_records(status, attendance_date);
CREATE INDEX idx_att_ot_unsettled      ON attendance_records(ot_part2_settled_pay_line_id) WHERE exceeds_legal_ot = TRUE AND ot_part2_settled_pay_line_id IS NULL;
CREATE INDEX idx_att_dayoff_unsettled  ON attendance_records(dayoff_settled_pay_line_id) WHERE ot_hours_dayoff > 0 AND dayoff_settled_pay_line_id IS NULL;
CREATE INDEX idx_att_holiday_unsettled ON attendance_records(holiday_settled_pay_line_id) WHERE ot_hours_holiday > 0 AND holiday_settled_pay_line_id IS NULL;
```

> One row per employee per day — the validated attendance ledger payroll reads from. Per-shift-segment
> detail (clock times, hours, anomalies) now lives in `attendance_segments` (§3.4); a split shift (e.g.
> `MS-1` in the morning, `NS-1` in the afternoon) produces multiple segments under one header.
> `ot_hours_dayoff`/`ot_hours_holiday` are a separate, mutually exclusive pair of OT buckets for a day
> the employee wasn't scheduled to work at all — the whole day is premium OT, paid at different rates
> (200% rest-day, 100% holiday on top of the day's paid holiday wage) rather than the tiered
> weekend/holiday formula referenced under §Calculation Reference elsewhere in this doc, which is a
> stale carryover and not what's actually implemented. A public holiday landing on an employee's weekly
> rest day is an open edge case — which bucket wins isn't specified yet.
>
> **Overtime Compliance (Cambodia Labor Law):** Cambodia caps daily working time at 10 hours (8 normal
> + 2 overtime), so `ot_hour_part1` *is* the legal OT allowance and `ot_hour_part2` is, by definition,
> OT beyond the standard limit. This isn't enforced as a hard block — factories do run over it and
> still need to pay for it — but `exceeds_legal_ot` is a query hook for compliance reporting, and pairs
> with `roster_entries.ot_authorized_by`/`ot_reason` (MOD-02 §3.2) so any planned `ot_hours > 2` there
> carries a documented justification.

### 3.4 Attendance Segments: `attendance_segments`

```sql
CREATE TABLE attendance_segments (
  id                    UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_record_id  UUID         NOT NULL REFERENCES attendance_records(id),
  employee_id           UUID         NOT NULL REFERENCES employees(id),  -- denormalized from the header
  planned_shift_id      UUID         REFERENCES shift_types(id),         -- from the matching roster_entries segment

  late_minutes          INTEGER      NOT NULL DEFAULT 0,
  early_depart_min      INTEGER      NOT NULL DEFAULT 0,
  regular_hours         NUMERIC(5,2) NOT NULL DEFAULT 0,  -- SUM of attendance_intervals.worked_hours, except when resolution_type = PRODUCTION_TARGET_MET, where it's credited as the segment's full planned shift hours
  ot_hours              NUMERIC(5,2) NOT NULL DEFAULT 0,  -- confirmed OT for this segment (from MOD-02 pre-authorization)

  has_anomaly           BOOLEAN      NOT NULL DEFAULT FALSE,
  anomaly_type          VARCHAR(40),   -- LATE | ABSENT | EARLY_DEPART | NO_CLOCK_OUT | UNPLANNED_OT | MID_SHIFT_GAP
  anomaly_resolved      BOOLEAN      NOT NULL DEFAULT FALSE,
  resolution_type       VARCHAR(40),   -- APPROVED | LEAVE_APPLIED | OVERRIDE | AUTO | PRODUCTION_TARGET_MET
  resolved_by           UUID         REFERENCES users(id),
  resolved_at           TIMESTAMPTZ,
  resolution_note       TEXT,

  created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id             UUID         NOT NULL REFERENCES tenants(id),

  UNIQUE (attendance_record_id, planned_shift_id)
);

CREATE INDEX idx_seg_record  ON attendance_segments(attendance_record_id);
CREATE INDEX idx_seg_anomaly ON attendance_segments(has_anomaly, anomaly_resolved) WHERE has_anomaly = TRUE;
```

> One row per shift worked (or scheduled but missed) that day — one for a normal day, two or more for
> a split shift (mirroring the split now allowed on `roster_entries`, MOD-02 §3.2). Punch detail lives
> in `attendance_intervals` (§3.5): a segment can hold more than one punch pair if the employee stepped
> away mid-shift (e.g. scanned 7:00–9:00, took 1 hour of leave, scanned again 10:00–11:00 — all still
> one `MS-1` segment). `regular_hours` here is an app-maintained sum of the segment's intervals —
> Postgres can't `GENERATED`-compute across child rows, the same limitation as `attendance_records.status`
> above. `late_minutes` compares the first interval's `clock_in_time` against shift start;
> `early_depart_min` compares the last interval's `clock_out_time` against shift end. A segment still
> carries its own anomaly independently of other segments that day: on a split-shift day, `MS-1` can be
> on time while `NS-1` runs late.

### 3.5 Attendance Intervals: `attendance_intervals`

```sql
CREATE TABLE attendance_intervals (
  id                    UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_segment_id UUID         NOT NULL REFERENCES attendance_segments(id),
  clock_in_time         TIMESTAMPTZ  NOT NULL,
  clock_out_time        TIMESTAMPTZ,                        -- null while the punch is still open
  clock_in_event_id     UUID         REFERENCES clock_events(id),
  clock_out_event_id    UUID         REFERENCES clock_events(id),
  worked_hours          NUMERIC(5,2) GENERATED ALWAYS AS
                        (EXTRACT(EPOCH FROM (clock_out_time - clock_in_time)) / 3600.0) STORED,  -- null if clock_out_time is null
  tenant_id             UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_interval_segment ON attendance_intervals(attendance_segment_id, clock_in_time);
```

> One row per punch pair within a segment — one for a normal shift, two or more when the employee
> clocks out and back in mid-shift (a leave-covered gap, an errand, a break the badge system tracks).
> `worked_hours` is a same-row `GENERATED` column (unlike the sums on `attendance_segments` and
> `attendance_records` above, this one only depends on its own two timestamps, so Postgres can compute
> it directly) — `NULL` while `clock_out_time` is still `NULL` (open punch, the `NO_CLOCK_OUT` anomaly
> case). The gap between one interval's `clock_out_time` and the next interval's `clock_in_time`
> reconciles against `leave_request_lines` (§3.8) the same way a whole missed segment does: an approved
> line whose `hours_requested` covers the gap clears it; otherwise the segment gets flagged
> `MID_SHIFT_GAP`.
>
> **Protected Early-Leave Accommodations (§5.9):** before flagging a segment's `anomaly_type =
> EARLY_DEPART`, the calc checks for an `ACTIVE` `employee_work_accommodations` row (MOD-01) for the
> employee covering the parent `attendance_records.attendance_date`. If one exists, its
> `early_leave_minutes` is added to the segment's `shift_types.early_leave_grace_minutes` before
> comparing against the segment's last interval's `clock_out_time` — so a pregnancy or disability
> accommodation absorbs extra early-departure time without counting as that segment's anomaly or
> feeding into disciplinary escalation. Accommodations don't stack — only one `ACTIVE` row per employee
> per `accommodation_type`, and the calc takes the larger allowance if more than one type qualifies.
>
> **Production-Target Early Release:** before flagging `EARLY_DEPART`, the calc also checks whether the
> employee's production line (`employees.line_id`) has a `production_target_achievements` row (§3.6)
> for the segment's date with `target_met_at` at or before the segment's last interval's
> `clock_out_time`. If so, the departure isn't flagged, `resolution_type` is set to
> `PRODUCTION_TARGET_MET`, and — unlike the accommodation case above, which only absorbs a grace window
> of minutes — `regular_hours` is credited as the segment's full planned shift hours rather than the
> actual sum of worked hours. This only applies to `EARLY_DEPART`; it doesn't excuse a `LATE` arrival
> or a `MID_SHIFT_GAP` earlier in the same segment.

### 3.6 Production Target Achievements: `production_target_achievements`

```sql
CREATE TABLE production_target_achievements (
  id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  production_line_id  UUID         NOT NULL REFERENCES production_lines(id),
  achievement_date    DATE         NOT NULL,
  target_met_at       TIMESTAMPTZ  NOT NULL,     -- when the line's daily production target was confirmed met
  source_system       VARCHAR(40)  NOT NULL,     -- e.g. MES -- external system that emitted the event
  source_ref          VARCHAR(80),               -- external record reference, for tracing back to the source event
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id           UUID         NOT NULL REFERENCES tenants(id),

  UNIQUE (production_line_id, achievement_date)
);

CREATE INDEX idx_prod_target_line_date ON production_target_achievements(production_line_id, achievement_date DESC);
```

> Thin signal table, not a production-tracking system — this HRMS doesn't own units/quotas, which are
> manufacturing-execution (MES) territory. A row here just records *that* a production line's daily
> target was confirmed met and *when*, mirrored in via an inbound event the same way `leave_requests`
> mirrors MOD-07's `ess_leave_requests` below. `production_line_id` FKs to `production_lines`
> (MOD-01); an employee's line comes from `employees.line_id`.

### 3.7 Leave Requests (Mirror): `leave_requests`

```sql
-- Header mirror of MOD-07's ess_leave_requests, sourced via event; stored here for attendance processing
CREATE TABLE leave_requests (
  id                     UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id            UUID         NOT NULL REFERENCES employees(id),
  leave_type_id          UUID         NOT NULL REFERENCES tbl_leave_type(id),
  date_from              DATE         NOT NULL,             -- mirrors ess_leave_requests.date_from
  date_to                DATE         NOT NULL,              -- mirrors ess_leave_requests.date_to
  total_hours_requested  NUMERIC(6,2) NOT NULL,               -- mirrors ess_leave_requests.total_hours_requested
  reason                 TEXT,
  status                 VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                         CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  approved_by            UUID         REFERENCES users(id),
  approved_at            TIMESTAMPTZ,
  rejection_reason       TEXT,
  source_module          VARCHAR(10)  NOT NULL DEFAULT 'ESS',   -- ESS | HR_DIRECT
  ess_request_id         UUID,                                   -- back-ref to MOD-07 ess_leave_requests.id
  created_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id              UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_leave_employee   ON leave_requests(employee_id, date_from);
CREATE INDEX idx_leave_pending    ON leave_requests(status, date_from) WHERE status = 'PENDING';
```

> Per-day detail (including partial-hour days) mirrors into `leave_request_lines` (§3.8) the same way.
> `leave_type_id` now references MOD-01's `tbl_leave_type` rather than a fixed enum, and
> `total_hours_requested` replaces the previous whole-day `days_count`, so a leave request can span
> partial-hour days rather than only whole days.

### 3.8 Leave Request Lines: `leave_request_lines`

```sql
-- Mirror of MOD-07's ess_leave_request_lines
CREATE TABLE leave_request_lines (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_request_id  UUID         NOT NULL REFERENCES leave_requests(id),
  employee_id       UUID         NOT NULL REFERENCES employees(id),  -- denormalized from the header
  leave_date        DATE         NOT NULL,
  hours_requested   NUMERIC(4,2) NOT NULL,   -- mirrors ess_leave_request_lines.hours_requested
  tenant_id         UUID         NOT NULL REFERENCES tenants(id),

  UNIQUE (leave_request_id, leave_date)
);

CREATE INDEX idx_leave_lines_request  ON leave_request_lines(leave_request_id);
CREATE INDEX idx_leave_lines_employee ON leave_request_lines(employee_id, leave_date);
```

> This is what `resolution_type = LEAVE_APPLIED` on `attendance_segments` (§3.4) actually reads: for a
> given `(employee_id, leave_date)`, an approved line here with `hours_requested` equal to that
> segment's scheduled shift hours clears the segment's anomaly outright; a partial-hour line (e.g. 1
> hour) either offsets `late_minutes`/`early_depart_min` at the edges of the segment, or covers a gap
> between two `attendance_intervals` mid-shift (clearing what would otherwise be a `MID_SHIFT_GAP`
> anomaly) — before any uncovered remainder is still flagged. On a split-shift day with multiple
> segments, the line's hours apply against whichever segment(s) they were approved for.

### 3.9 Device Registry: `biometric_devices`

```sql
CREATE TABLE biometric_devices (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  device_code     VARCHAR(40)  NOT NULL UNIQUE,
  location        VARCHAR(80)  NOT NULL,
  plant_id        UUID         REFERENCES plants(id),
  model           VARCHAR(60),                            -- ZKTeco F22, etc.
  ip_address      INET,
  last_heartbeat  TIMESTAMPTZ,
  is_online       BOOLEAN      NOT NULL DEFAULT FALSE,
  tenant_id       UUID         NOT NULL REFERENCES tenants(id)
);
```

### 3.10 Attendance Settings: `attendance_setting`

```sql
CREATE TABLE attendance_setting (
  tenant_id                                                        UUID         PRIMARY KEY REFERENCES tenants(id),  -- one config row per tenant
  flexible_shift                                                   BOOLEAN      NOT NULL DEFAULT FALSE,  -- false: employee's schedule follows their assigned shift_id policy (see table note)
  compliance_flag_normal_day                                       BOOLEAN      NOT NULL DEFAULT TRUE,   -- surface ordinary-day exceeds_legal_ot on compliance reporting
  compliance_flag_sunday                                           BOOLEAN      NOT NULL DEFAULT TRUE,   -- surface weekly-rest-day (ot_hours_dayoff) OT on compliance reporting
  compliance_flag_holiday                                          BOOLEAN      NOT NULL DEFAULT TRUE,   -- surface public-holiday (ot_hours_holiday) OT on compliance reporting
  employee_accommodations_can_calculate_overtime                   BOOLEAN      NOT NULL DEFAULT FALSE,  -- let an active work accommodation's shortened time also count toward ot_hours
  second_day_becomes_first_if_month_starts_on_day_off_or_holiday    BOOLEAN      NOT NULL DEFAULT FALSE,  -- shift the monthly cycle's effective first day when the 1st is OFF/holiday (see table note)
  auto_clear_attendance_log_after_download                         BOOLEAN      NOT NULL DEFAULT FALSE,  -- clear a biometric device's onboard log after its punches are ingested into clock_events
  allowance_employee_used_annual_leave_over_annual_leave_balance   BOOLEAN      NOT NULL DEFAULT FALSE,  -- allow an annual-leave-entitled request to post past leave_balances.days_remaining instead of being blocked
  updated_at                                                       TIMESTAMPTZ,
  updated_by                                                       UUID         REFERENCES users(id)
);
```

> One row per tenant — tenant-wide attendance policy toggles that don't belong to any single table
> above. `flexible_shift = true` isn't implemented yet: neither `roster_entries` nor
> `attendance_segments` has an alternate code path for flexi-time (no late/early tolerance against a
> fixed `shift_types` window) — flag before shipping `true` as a real option.
> `second_day_becomes_first_if_month_starts_on_day_off_or_holiday` is a similarly open item: which
> monthly cycle it actually shifts (`ot_usage_summary.month_start`, a payroll period boundary, or just
> a compliance-reporting label) isn't specified yet.
> `allowance_employee_used_annual_leave_over_annual_leave_balance` overrides, for annual-leave-entitled
> leave types only, the over-booking prevention MOD-07's `leave_balances` otherwise enforces at
> approval time.

---

## 4. API CONTRACT

### 4.1 Base URL
```
/api/v1/attendance
```

### 4.2 Endpoints

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/daily` | Today's attendance summary (counts + live feed) | SUPERVISOR+, HR_ADMIN |
| `GET` | `/records` | Attendance records, filterable by date, dept, status | SUPERVISOR+, PAYROLL_MGR |
| `GET` | `/records/:employeeId` | Single employee monthly attendance | SUPERVISOR (own), EMPLOYEE (own) |
| `GET` | `/anomalies` | All unresolved anomalies for pay period | SUPERVISOR+, HR_ADMIN |
| `PATCH` | `/anomalies/:recordId/resolve` | Resolve anomaly (approve, apply leave, override) | SUPERVISOR, HR_ADMIN |
| `POST` | `/anomalies/bulk-resolve` | Bulk resolve selection | HR_ADMIN |
| `GET` | `/matrix/:month` | Monthly attendance matrix (YYYY-MM) | SUPERVISOR+, PAYROLL_MGR |
| `GET` | `/leave-queue` | Pending leave requests | SUPERVISOR, HR_ADMIN |
| `POST` | `/leave-queue/:id/approve` | Approve leave request | SUPERVISOR, HR_ADMIN |
| `POST` | `/leave-queue/:id/reject` | Reject leave request | SUPERVISOR, HR_ADMIN |
| `GET` | `/clock-events` | Raw clock event log (filterable) | HR_ADMIN |
| `POST` | `/clock-events/ingest` | Ingest batch of clock events from device | DEVICE (API key) |
| `GET` | `/devices` | Biometric device list and status | HR_ADMIN |
| `PATCH` | `/devices/:id` | Update device config | HR_ADMIN |
| `POST` | `/lock` | Lock attendance for pay period (pre-payroll) | PAYROLL_MGR, HR_ADMIN |

### 4.3 Response Shape: `GET /matrix/:month`

```json
{
  "month": "2026-07",
  "department": "Fabrication",
  "working_days": 23,
  "employees": [
    {
      "employee_id": "uuid",
      "emp_code": "EMP-00412",
      "full_name": "Budi Wicaksono",
      "days": {
        "2026-07-01": { "status": "P", "hours": 8.0, "ot_hours": 0 },
        "2026-07-02": { "status": "L", "hours": 7.75, "late_min": 25 },
        "2026-07-03": { "status": "A", "anomaly": true },
        "2026-07-04": { "status": "H" },
        "2026-07-05": { "status": "P", "hours": 8.0, "ot_hours": 2.0 }
      },
      "summary": {
        "present": 18, "late": 2, "absent": 1, "sick": 1,
        "holiday": 1, "off": 4, "ot_total": 6.0,
        "regular_hours": 144.0
      }
    }
  ]
}
```

---

## 5. BUSINESS RULES

### 5.1 Clock Event Processing Pipeline
1. Device POSTs raw events to `/clock-events/ingest` (batched, up to 500 events/batch)
2. System resolves `badge_no` → `employee_id` (error if badge deactivated)
3. Pairs IN/OUT events: first IN = clock_in, last OUT = clock_out for that date
4. Computes `late_minutes`: clock_in − planned_shift_start (if > grace period)
5. Computes `regular_hours` and `ot_hours` based on planned shift and actual out
6. Sets `has_anomaly = TRUE` for: LATE, ABSENT (no IN), NO_CLOCK_OUT, EARLY_DEPART, UNPLANNED_OT
7. Persists to `attendance_records` (upsert by employee_id + attendance_date)

### 5.2 Anomaly Resolution Types

| Resolution | Effect |
|---|---|
| `APPROVED` | Marks absence as approved (HR discretion), no leave balance deducted |
| `LEAVE_APPLIED` | Links to approved leave request, deducts balance in MOD-07 |
| `OVERRIDE` | HR manually corrects clock times (requires note) |
| `AUTO` | System-resolved: holiday, suspension, approved leave already confirmed |

### 5.3 Payroll Lock
- `POST /lock` for a pay period marks all `attendance_records` for that month as `is_locked = TRUE`
- Locked records cannot be modified (anomaly resolution disabled)
- Any post-lock corrections require SYSTEM_ADMIN override and generate an escalation audit event
- Lock triggers `ATTENDANCE_LOCKED` event consumed by MOD-04 to begin payroll calculation

### 5.4 Late Accumulation Rule
- System tracks monthly late count per employee
- On 3rd late in calendar month: auto-creates an `ABSENCE_EQUIVALENT` note on the 3rd record
- This equivalent is passed in the attendance summary to MOD-04 for PPh21 day-present calculation

---

## 6. SCREEN WIREFRAMES

### 6.1 Screen: Daily Overview

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ T&A · DAILY OVERVIEW · 24 Jul 2026 · Shift A1 (06:00)              🔴 LIVE FEED        │
├──────────────┬──────────────┬──────────────┬──────────────┬──────────────────────────────┤
│  HADIR        │  TERLAMBAT   │  ALPHA       │  ON LEAVE    │  RECENT EVENTS               │
│  ████ 412    │  ██  18      │  ■ 3         │  ── 12       │  06:02 Budi W.   A1 ● IN    │
│  of 445 A1   │  > 15 min    │  ⚠ unresolved│  S+C         │  06:03 Ahmad H.  C3 ● OUT   │
└──────────────┴──────────────┴──────────────┴──────────────┤  06:04 Siti R.   B2 ● IN    │
│ DEPT FILTER: [All ▾] [Fabrication ▾] [Status ▾]           │  06:05 Rizky K.  B2 ● IN    │
├────────────────────────────────────────────────────────────┤  06:07 Faisal A. A1 ● IN    │
│ EMP ID     NAME           SHIFT  IN       OUT    STATUS    │  06:08 Nita S.   A1 ● IN    │
│ EMP-00412  Budi Wicaksono A1     06:02    —      ● Hadir   │  06:09 Dewi N.   [SUSP]     │
│ EMP-00587  Siti Rahayu    B2     —        —      OFF       │  06:12 Mega P.   A1 ● IN    │
│ EMP-00093  Ahmad Hidayat  C3     —       06:03   ✓ Pulang  │  06:14 Heri S.   A1 ⚠ LATE │
│ EMP-00213  Nita Sari      A1     06:08    —      ⚠ Late    │  06:18 Bowo T.   A1 ● IN    │
│ EMP-00731  Dewi Ningrum   SUSP   —        —      SUSP      │  06:22 Andi P.   A1 ⚠ LATE │
│ EMP-01102  Rizky Kurniawan B2    06:05    —      OFF       │                              │
├────────────────────────────────────────────────────────────┤  [View All Events]           │
│ ⚠ 3 Alpha (unresolved)  18 Late  [Go to Anomaly Workbench]│                              │
└─────────────────────────────────────────────────────────────┴──────────────────────────────┘
```

### 6.2 Screen: Anomaly Workbench

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ ANOMALY WORKBENCH · Jul 2026 · 37 Unresolved                [Bulk Resolve ▾] [Export]  │
│ Filter: [All Types ▾] [All Depts ▾]  Sort: [Date ▾]                                    │
├──────┬────────────────┬──────┬──────┬───────────────────────────────────────────────────┤
│  ☐   │ EMPLOYEE       │ DATE │ TYPE │ DETAIL / RESOLUTION                               │
├──────┼────────────────┼──────┼──────┼───────────────────────────────────────────────────┤
│  ☐   │EMP-00412 Budi W│23 Jul│ALPHA │ No clock-in detected · Planned: A1 06:00–14:00    │
│      │                │      │      │ [✓ Approve] [📋 Apply Leave] [✏ Override] [📋 Note]│
├──────┼────────────────┼──────┼──────┼───────────────────────────────────────────────────┤
│  ☐   │EMP-00587 Siti R│22 Jul│LATE  │ Clock-in: 06:47 · 47 min late (grace: 15 min)     │
│      │                │      │      │ Late count this month: 2 of 3 threshold             │
│      │                │      │      │ [✓ Approve] [📋 Apply Leave] [✏ Override]           │
├──────┼────────────────┼──────┼──────┼───────────────────────────────────────────────────┤
│  ☐   │EMP-00093 Ahmad │21 Jul│NO OUT│ Clock-in: 22:01 · No clock-out detected             │
│      │                │      │      │ [✏ Manual clock-out: [14:00▾]] [📋 Note]            │
├──────┼────────────────┼──────┼──────┼───────────────────────────────────────────────────┤
│  ☐   │EMP-01102 Rizky │20 Jul│EARLY │ Clock-out: 11:30 · 2.5h before shift end (14:00)   │
│      │                │      │      │ [✓ Approve half-day] [📋 Apply Leave] [✏ Override] │
└──────┴────────────────┴──────┴──────┴───────────────────────────────────────────────────┘
```

### 6.3 Screen: Monthly Matrix (Jul 2026)

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ ATTENDANCE MATRIX · Fabrication Dept · Jul 2026      [📥 Export Excel]  [🔒 Lock Month] │
│ P=Hadir  L=Late  A=Alpha  S=Sakit  C=Cuti  H=Libur  OFF=Istirahat                      │
├────────────────────┬───┬───┬───┬───┬───┬───┬───┬───┬───┬────┬────┬────┬──────┬─────────┤
│ EMPLOYEE           │ 1 │ 2 │ 3 │ 4 │ 5 │ 6 │ 7 │ 8 │ 9 │ 10 │ 11 │ 12 │  … 31│ SUMMARY │
├────────────────────┼───┼───┼───┼───┼───┼───┼───┼───┼───┼────┼────┼────┼──────┼─────────┤
│ Budi Wicaksono     │ P │ P │ P │ H │ P │OFF│ P │ P │ L │ P  │ P  │ P  │  …   │18P 2L 0A│
│ Siti Rahayu        │ P │ L │ P │ H │ P │ P │OFF│ P │ P │ P  │ A⚠ │ P  │  …   │17P 1L 1A│
│ Ahmad Hidayat      │ P │ P │ P │ H │ P │ P │ P │OFF│ P │ P  │ P  │ P  │  …   │20P 0L 0A│
│ Dewi Ningrum       │SUS│SUS│SUS│SUS│SUS│SUS│SUS│SUS│SUS│ SUS│ SUS│ SUS│  …   │ SUSPENDED│
│ Rizky Kurniawan    │ P │ P │ P │ H │ P │OFF│ P │ P │ P │ P  │ P  │ C  │  …   │17P 0L 0A│
├────────────────────┴───┴───┴───┴───┴───┴───┴───┴───┴───┴────┴────┴────┴──────┴─────────┤
│  1 unresolved anomaly (⚠) — resolve before locking                                      │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 7. INTEGRATION CONTRACTS

### Outbound Events

```
Event: ATTENDANCE_LOCKED
Payload: { pay_period, department_id, locked_by, locked_at,
           summary: { present_days, absent_days, late_days, ot_total_hours } }
Consumed by: MOD-04 (trigger payroll calculation)

Event: ANOMALY_CREATED
Payload: { employee_id, attendance_date, anomaly_type }
Consumed by: MOD-07 ESS (notify employee via self-service)

Event: LEAVE_APPROVED (re-publish)
Payload: { employee_id, date_from, date_to, leave_type, approved_by }
Consumed by: MOD-04 (days present count), MOD-07 (balance deduction)
```

### Inbound Events (Consumed)

```
Event: ROSTER_PUBLISHED (MOD-02)  → Load planned schedule for anomaly comparison
Event: LEAVE_REQUESTED (MOD-07)   → Add to leave queue
Event: EMPLOYEE_TERMINATED (MOD-01) → Deactivate badge, stop processing events
Event: OT_AUTHORIZED (MOD-02)    → Pre-authorized OT hours for confirmed OT calculation
```

---

## 8. SECURITY & COMPLIANCE CHECKLIST

- [ ] Clock event ingestion requires device API key (separate from user JWT)
- [ ] Manual overrides of clock times require a written reason (audit logged)
- [ ] Supervisors can only resolve anomalies for their own team employees
- [ ] Payroll lock is irreversible without SYSTEM_ADMIN approval + escalation event
- [ ] All attendance records retained for 7 years (statutory requirement)
- [ ] Biometric raw templates never stored in this module — only badge_no reference
- [ ] Late accumulation counts checked server-side; client cannot modify

---

## 9. DEVELOPMENT CHECKLIST

- [ ] DB migrations: clock_events, attendance_records, leave_requests, biometric_devices
- [ ] Clock event ingestion API with batch processing (up to 500 events/POST)
- [ ] Clock pairing algorithm (IN/OUT matching per shift date)
- [ ] Anomaly detection engine (all anomaly types)
- [ ] Late accumulation tracker (monthly count, threshold alert)
- [ ] Anomaly resolution API with all resolution types
- [ ] Payroll lock API with SYSTEM_ADMIN override flow
- [ ] Event publisher: ATTENDANCE_LOCKED, ANOMALY_CREATED, LEAVE_APPROVED
- [ ] Event consumer: ROSTER_PUBLISHED, LEAVE_REQUESTED, EMPLOYEE_TERMINATED, OT_AUTHORIZED
- [ ] Frontend: Daily overview with live clock-event feed (WebSocket or SSE)
- [ ] Frontend: Anomaly workbench with bulk-resolve
- [ ] Frontend: Monthly matrix with export to Excel
- [ ] Frontend: Leave queue with approve/reject
- [ ] Tests: Clock pairing edge cases (missing OUT, midnight crossover)
- [ ] Tests: Anomaly detection — all 5 anomaly types
- [ ] Tests: Lock prevents modification; override flow works

---

*MOD-03 · Time & Attendance · Blueprint v1.0 · Factory HRMS*  
*Prev: ← [MOD-02_Roster_Shift.md] · Next: → [MOD-04_Payroll_Engine.md]*
