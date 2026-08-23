# MOD-02 · Roster & Shift Management Module
**System:** Factory HRMS · Manufacturing-Grade  
**Module ID:** MOD-02  
**Module Name:** Roster & Shift Management  
**Version:** 1.0  
**Status:** Blueprint · Ready for Development  
**Depends on:** MOD-01 (Workforce Registry — employee master, shift assignment)  
**Consumed by:** MOD-03 T&A · MOD-04 Payroll · MOD-06 Analytics

---

## 1. MODULE OVERVIEW

### 1.1 Purpose

MOD-02 owns the **shift schedule** for every employee on the shop floor. It transforms the raw employee roster from MOD-01 into a day-by-day, week-by-week shift grid that supervisors can publish, swap, and adjust — while enforcing the Collective Bargaining Agreement (CBA / PKB) constraints and Indonesian labor law (UU Cipta Kerja).

MOD-03 T&A uses the planned schedule to detect anomalies (early departure, absent, OT). MOD-04 Payroll uses confirmed OT hours from MOD-02 to compute lembur pay.

### 1.2 Scope

| In Scope | Out of Scope |
|---|---|
| 3-shift rotating roster (A1/B2/C3) | Clock-in / clock-out recording (→ MOD-03) |
| Weekly / monthly roster grid | Actual attendance anomaly handling (→ MOD-03) |
| Shift swap requests & approvals | OT pay calculation (→ MOD-04) |
| OT pre-authorization (8h/wk, 24h/mo cap) | Biometric device management (→ MOD-03) |
| CBA constraint enforcement | Employee master (→ MOD-01) |
| Conflict & gap report | Leave balance management (→ MOD-07) |
| Holiday calendar management | Payslip generation (→ MOD-04) |

### 1.3 Shift Definitions

| Code | Name | Start | End | Notes |
|---|---|---|---|---|
| A1 | Pagi / Morning | 06:00 | 14:00 | Day shift |
| B2 | Siang / Afternoon | 14:00 | 22:00 | Swing shift |
| C3 | Malam / Night | 22:00 | 06:00+1 | Night shift — +Rp 15.000/shift premium |
| OT | Overtime | varies | varies | Pre-authorized, max 4h extension |
| OFF | Rest Day | — | — | Mandatory min. 1 day/week |
| SICK | Sick Leave | — | — | From MOD-07 leave request |
| SUSP | Suspended | — | — | Status from MOD-01 |

### 1.4 CBA / PKB Constraints (Auto-enforced)

| Rule | Limit | Source |
|---|---|---|
| Max OT per week | 8 hours | PP 35/2021 Pasal 81 |
| Max OT per month | 24 hours | PP 35/2021 Pasal 81 |
| Minimum rest between shifts | 11 hours | UU Ketenagakerjaan |
| Consecutive night shifts | Max 5 nights | PKB internal |
| Rest days per week | Min 1 day | PP 35/2021 |
| Max consecutive working days | 6 days | PP 35/2021 |

### 1.5 User Roles

| Role | Access | Can Do |
|---|---|---|
| HR_ADMIN | Full | All roster operations, config, holiday calendar |
| SUPERVISOR | Own team only | Create/edit roster, approve swaps for own team |
| PLANT_MANAGER | Read all + approve OT | View all rosters, approve OT authorizations |
| PAYROLL_MANAGER | Read-only | View confirmed OT hours for payroll input |
| EMPLOYEE | Read-own only | View own schedule, request shift swap |

---

## 2. INFORMATION ARCHITECTURE

### 2.1 Navigation Tree

- 📅 **ROSTER** `[Alt+2]`
  - **Roster Grid** — default landing; weekly grid by department
    - Filter: Department / Plant / Week / Month
    - View toggle: Grid | List | Calendar
    - Export roster to PDF / Excel
  - **Shift Assignment**
    - Single-employee shift assignment form
    - Bulk assign: select employees → apply shift pattern
    - Recurring pattern setup (rotating 3-shift)
  - **Shift Types Config**
    - Define/edit shift codes, times, premiums
    - Holiday calendar management (national + company)
  - **OT Authorization Queue**
    - Pending OT requests — approve / reject
    - OT usage dashboard (cap utilization per employee)
  - **Shift Swap Queue**
    - Employee-initiated swap requests
    - Supervisor approval workflow
  - **Conflict Report**
    - Unresolved conflicts (understaffed shifts, constraint violations)
    - Gap alerts (employees with no shift assigned)

---

## 3. DATA MODEL

### 3.1 Shift Definitions: `shift_types`

```sql
CREATE TABLE shift_types (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id        UUID         NOT NULL REFERENCES tbl_shift(id),  -- parent shift policy (e.g. MS, NS) this segment belongs to
  code            VARCHAR(5)   NOT NULL,        -- e.g. MS-1, MS-2, NS-1, NS-2 (segment within shift_id); legacy A1/B2/C3/OT/OFF still valid for single-segment policies
  name            VARCHAR(60)  NOT NULL,
  day_of_week     SMALLINT,                      -- 0=Sunday..6=Saturday; null = applies every day. Lets a policy define different start/end per weekday
  start_time      TIME,                          -- null for OFF/SICK
  end_time        TIME,                          -- null for OFF/SICK; crosses midnight when end_time < start_time (e.g. C3 22:00->06:00+1) - computed, not stored
  night_shift_start          TIME,                -- clock time the night-differential window opens; null if segment has none. Window end is derived (next of end_time / overtime_1_5x_start / overtime_2x_start), not stored
  overtime_1_5x_start        TIME,                -- clock time OT pay switches to 1.5x; null if not OT-eligible
  overtime_2x_start          TIME,                -- clock time OT pay switches to 2x; null if not applicable
  late_grace_minutes         SMALLINT NOT NULL DEFAULT 0,  -- minutes after start_time before a clock-in counts as "late"
  early_leave_grace_minutes  SMALLINT NOT NULL DEFAULT 0,  -- minutes before end_time before a clock-out counts as "early leave"
  shift_premium   NUMERIC(10,2) NOT NULL DEFAULT 0,  -- Rp/shift
  is_ot_eligible  BOOLEAN      NOT NULL DEFAULT FALSE,
  color_hex       VARCHAR(7)   NOT NULL DEFAULT '#94A3B8',
  is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CHECK (day_of_week BETWEEN 0 AND 6)
);

CREATE INDEX idx_shift_types_shift ON shift_types(shift_id);
```

> `night_shift_start`, `overtime_1_5x_start`, and `overtime_2x_start` are start-only by design — each
> window's end is whichever of the other thresholds (or `end_time`) comes next in the day's sequence,
> computed at read time rather than stored.

### 3.2 Roster Entries: `roster_entries`

One row per employee per planned shift segment per day — usually one, but an employee can hold
more than one row for the same `shift_date` when working a split shift (e.g. `MS-1` in the morning,
`NS-1` in the afternoon). This is the planned schedule MOD-03 T&A compares actual punches against.

```sql
CREATE TABLE roster_entries (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     UUID         NOT NULL REFERENCES employees(id),
  shift_date      DATE         NOT NULL,
  shift_type_id   UUID         NOT NULL REFERENCES shift_types(id),

  -- OT fields (populated when shift_type is OT)
  ot_hours        NUMERIC(4,2),                 -- pre-authorized OT hours
  ot_authorized_by UUID        REFERENCES users(id),
  ot_authorized_at TIMESTAMPTZ,
  ot_reason       TEXT,

  -- Publishing workflow
  status          VARCHAR(20)  NOT NULL DEFAULT 'DRAFT'
                  CHECK (status IN ('DRAFT','PUBLISHED','LOCKED')),
  published_at    TIMESTAMPTZ,
  published_by    UUID         REFERENCES users(id),

  -- Audit
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by      UUID         NOT NULL REFERENCES users(id),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by      UUID         NOT NULL REFERENCES users(id),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),

  UNIQUE (employee_id, shift_date, shift_type_id)  -- relaxed from one entry per employee per day
                                                    -- to allow multiple planned segments (split
                                                    -- shifts) on the same date
);

CREATE INDEX idx_roster_employee_date  ON roster_entries(employee_id, shift_date);
CREATE INDEX idx_roster_date_dept      ON roster_entries(shift_date, tenant_id);
CREATE INDEX idx_roster_status         ON roster_entries(status, shift_date);
```

> Each row is already self-contained (its own `shift_type_id`, `ot_hours`, etc.), so no header/line
> split was needed to support split shifts. `LOCKED` entries become immutable once MOD-03 confirms
> attendance for that date.

### 3.3 Shift Swap Requests: `shift_swap_requests`

```sql
CREATE TABLE shift_swap_requests (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id      UUID         NOT NULL REFERENCES employees(id),
  target_id         UUID         REFERENCES employees(id),   -- null = open request
  requester_date    DATE         NOT NULL,
  target_date       DATE         NOT NULL,
  requester_shift_id UUID        NOT NULL REFERENCES shift_types(id),
  target_shift_id   UUID         NOT NULL REFERENCES shift_types(id),
  reason            TEXT,
  status            VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING','ACCEPTED','REJECTED','CANCELLED','APPROVED')),
  approved_by       UUID         REFERENCES users(id),
  approved_at       TIMESTAMPTZ,
  rejection_reason  TEXT,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_swap_requester ON shift_swap_requests(requester_id, status);
CREATE INDEX idx_swap_target    ON shift_swap_requests(target_id, status);
```

### 3.4 Holiday Calendar: `holiday_calendar`

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE holiday_calendar (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_from    DATE         NOT NULL,
  holiday_to      DATE         NOT NULL,     -- >= holiday_from; single-day holidays: holiday_to = holiday_from
  name            VARCHAR(100) NOT NULL,
  holiday_type    VARCHAR(20)  NOT NULL CHECK (holiday_type IN ('NATIONAL','COMPANY','OPTIONAL')),
  applies_to_all  BOOLEAN      NOT NULL DEFAULT TRUE,
  plant_ids       UUID[],                       -- null = all plants
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  CHECK (holiday_to >= holiday_from),
  EXCLUDE USING gist (tenant_id WITH =, daterange(holiday_from, holiday_to, '[]') WITH &&)
);
```

### 3.5 Holiday Swaps: `holiday_swaps`

Substitutes a holiday or the weekly off day (Sunday, or whatever `tbl_shift.off_day` resolves to)
with an ordinary working day: `original_date` flips to a working day and `swapped_date` becomes
the day off instead. Distinct from `shift_swap_requests`, which trades shifts between two employees
on their existing roster — this changes what a date *is* (holiday/rest day vs. working day), either
plant-wide or for one employee.

```sql
CREATE TABLE holiday_swaps (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  swap_type         VARCHAR(20)  NOT NULL CHECK (swap_type IN ('HOLIDAY','WEEKLY_OFF')),
                                                -- which kind of non-working day original_date is
  original_date     DATE         NOT NULL,     -- the holiday or weekly-off date being converted to a working day
  holiday_id        UUID         REFERENCES holiday_calendar(id),  -- set when swap_type = HOLIDAY, null for WEEKLY_OFF
  swapped_date      DATE         NOT NULL,     -- the ordinary weekday that becomes the day off instead
  scope             VARCHAR(20)  NOT NULL CHECK (scope IN ('PLANT','EMPLOYEE')),
  plant_id          UUID         REFERENCES plants(id),     -- required when scope = PLANT; null = all plants
  employee_id       UUID         REFERENCES employees(id),  -- required when scope = EMPLOYEE
  reason            TEXT,
  status            VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('DRAFT','PENDING','APPROVED','REJECTED','CANCELLED')),
  approved_by       UUID         REFERENCES users(id),
  approved_at       TIMESTAMPTZ,
  rejection_reason  TEXT,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by        UUID         NOT NULL REFERENCES users(id),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_holiday_swaps_plant    ON holiday_swaps(original_date, plant_id);
CREATE INDEX idx_holiday_swaps_employee ON holiday_swaps(original_date, employee_id);
CREATE INDEX idx_holiday_swaps_swapped  ON holiday_swaps(swapped_date);
```

> `swapped_date` must not itself already be a holiday, an existing weekly off, or the target of
> another active swap. On `APPROVED`, roster generation flips `roster_entries` for every affected
> employee (scope = PLANT: all employees at `plant_id`, or all plants when null; scope = EMPLOYEE:
> just `employee_id`) — `original_date` gets each employee's normal scheduled shift in place of OFF,
> and `swapped_date` gets OFF in place of their normal shift — atomically, the same way
> `shift_swap_requests` approval flips both sides. An EMPLOYEE-scoped row layered on top of a
> PLANT-scoped row for the same `original_date` is an individual exception (e.g. one employee's
> compensatory day off lands on a different date than the rest of the plant). MOD-04's OT/holiday
> pay-rate logic must check for an active swap covering a date before applying the 200% holiday rate
> from `holiday_calendar` — a swapped `original_date` pays as a normal working day, not a holiday.

### 3.6 OT Usage Tracker: `ot_usage_summary` (materialized view / aggregate)

```sql
CREATE MATERIALIZED VIEW ot_usage_summary AS
SELECT
  employee_id,
  date_trunc('week', shift_date)  AS week_start,
  date_trunc('month', shift_date) AS month_start,
  SUM(ot_hours)                   AS weekly_ot_hours,
  COUNT(*)                        AS ot_days
FROM roster_entries
WHERE shift_type_id IN (SELECT id FROM shift_types WHERE is_ot_eligible = TRUE)
  AND status != 'DRAFT'
GROUP BY employee_id, date_trunc('week', shift_date), date_trunc('month', shift_date);

CREATE UNIQUE INDEX ON ot_usage_summary(employee_id, week_start);
```

---

## 4. API CONTRACT

### 4.1 Base URL
```
/api/v1/roster
```

### 4.2 Endpoints

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/roster` | Paginated roster grid (by dept, date range) | SUPERVISOR+, HR_ADMIN |
| `GET` | `/roster/:employeeId` | Single employee's schedule for date range | SUPERVISOR (own), EMPLOYEE (own) |
| `POST` | `/roster/entries` | Create single roster entry | SUPERVISOR, HR_ADMIN |
| `PUT` | `/roster/entries/:id` | Update roster entry (shift type, OT hours) | SUPERVISOR, HR_ADMIN |
| `DELETE` | `/roster/entries/:id` | Remove entry (DRAFT only) | SUPERVISOR, HR_ADMIN |
| `POST` | `/roster/bulk-assign` | Bulk assign shift pattern to employees | HR_ADMIN |
| `POST` | `/roster/publish` | Publish DRAFT entries for a date range | HR_ADMIN, SUPERVISOR |
| `GET` | `/roster/conflicts` | List constraint violations and understaffed shifts | SUPERVISOR+, HR_ADMIN |
| `GET` | `/shift-types` | List all shift type definitions | All authenticated |
| `POST` | `/shift-types` | Create shift type | HR_ADMIN |
| `PATCH` | `/shift-types/:id` | Update shift type | HR_ADMIN |
| `GET` | `/ot/requests` | List pending OT authorization requests | PLANT_MGR, HR_ADMIN |
| `POST` | `/ot/requests/:id/authorize` | Authorize OT | PLANT_MGR, HR_ADMIN |
| `POST` | `/ot/requests/:id/reject` | Reject OT | PLANT_MGR, HR_ADMIN |
| `GET` | `/ot/usage/:employeeId` | OT hours used this week / month | SUPERVISOR, PAYROLL_MGR |
| `GET` | `/swaps` | List swap requests (own team or all) | SUPERVISOR, HR_ADMIN |
| `POST` | `/swaps` | Create swap request (employee-initiated via ESS) | EMPLOYEE |
| `POST` | `/swaps/:id/accept` | Counterpart accepts swap | EMPLOYEE |
| `POST` | `/swaps/:id/approve` | Supervisor final approval | SUPERVISOR |
| `POST` | `/swaps/:id/reject` | Reject swap | SUPERVISOR, HR_ADMIN |
| `GET` | `/holidays` | Holiday calendar for date range | All |
| `POST` | `/holidays` | Add holiday | HR_ADMIN |
| `DELETE` | `/holidays/:id` | Remove holiday | HR_ADMIN |

### 4.3 Query Parameters for `GET /roster`

```
department_id   uuid      filter by department
plant_id        uuid      filter by plant
date_from       date      YYYY-MM-DD (default: Monday of current week)
date_to         date      YYYY-MM-DD (default: Sunday of current week)
shift_type      string    A1 | B2 | C3 | OT | OFF
status          string    DRAFT | PUBLISHED | LOCKED
employee_id     uuid      single employee filter
include_ot      boolean   include OT authorization details
```

### 4.4 Response Shape: `GET /roster` (grid format)

```json
{
  "week": "2026-07-21",
  "department": { "id": "uuid", "name": "Fabrication" },
  "employees": [
    {
      "employee_id": "uuid",
      "emp_code": "EMP-00412",
      "full_name": "Budi Wicaksono",
      "shifts": {
        "2026-07-21": { "shift_code": "A1", "status": "PUBLISHED", "ot_hours": 0 },
        "2026-07-22": { "shift_code": "A1", "status": "PUBLISHED", "ot_hours": 2 },
        "2026-07-23": { "shift_code": "A1", "status": "PUBLISHED", "ot_hours": 0 },
        "2026-07-24": { "shift_code": "OFF", "status": "PUBLISHED", "ot_hours": 0 },
        "2026-07-25": { "shift_code": "A1", "status": "DRAFT", "ot_hours": 0 },
        "2026-07-26": { "shift_code": "A1", "status": "DRAFT", "ot_hours": 0 },
        "2026-07-27": { "shift_code": "A1", "status": "DRAFT", "ot_hours": 0 }
      },
      "weekly_ot_used": 2.0,
      "monthly_ot_used": 8.5,
      "constraints_ok": true
    }
  ],
  "conflicts": [],
  "meta": { "total_employees": 124, "page": 1, "page_size": 50 }
}
```

---

## 5. BUSINESS RULES

### 5.1 CBA Constraint Validation
On every `POST` or `PUT` to `/roster/entries`, the server runs constraint checks:
1. **Weekly OT cap**: `ot_usage_summary.weekly_ot_hours + new_ot_hours > 8` → reject with `CONSTRAINT_OT_WEEKLY`
2. **Monthly OT cap**: `monthly_ot_hours + new_ot_hours > 24` → reject with `CONSTRAINT_OT_MONTHLY`
3. **Min rest gap**: previous shift end + 11h must be ≤ new shift start → reject with `CONSTRAINT_REST_GAP`
4. **Consecutive nights**: 5 consecutive C3 shifts triggers warning `CONSTRAINT_NIGHT_STREAK`
5. **Max consecutive days**: 7th consecutive non-OFF day → hard block `CONSTRAINT_MAX_CONSECUTIVE`

All constraint violations are returned in a structured `errors` array — never silently skipped.

### 5.2 Publishing Rules
- Only HR_ADMIN and SUPERVISOR (own team) can publish
- Entries with unresolved constraint violations cannot be published
- Once `LOCKED` (after attendance confirmed in MOD-03), entries cannot be modified
- Publishing triggers `ROSTER_PUBLISHED` event consumed by MOD-03

### 5.3 OT Authorization
- OT entries require `ot_authorized_by` before status can move to `PUBLISHED`
- Authorization can come from SUPERVISOR (up to 2h/day) or PLANT_MANAGER (up to 4h/day)
- System notifies employee via ESS when OT is authorized

### 5.4 Shift Swap
- Both employees must be in the same plant (not required to be same department)
- System checks CBA constraints for BOTH employees after proposed swap
- Swap becomes effective only after SUPERVISOR approval
- Approved swaps update both `roster_entries` rows and publish `SHIFT_SWAPPED` event

### 5.5 Holiday Handling
- On holiday entry creation, all `DRAFT` roster entries for that date are flagged `HOLIDAY_CONFLICT`
- OT on national holidays is calculated at 200% rate (MOD-04 handles premium)
- Employees scheduled on a national holiday appear in the OT authorization queue automatically

### 5.6 Auto-Roster Shift Jump
- Employees default to their `employees.shift_id` policy (e.g. `MS`) when auto-generating DRAFT roster entries
- If the date being generated is a weekend or falls in `holiday_calendar`, and that policy has `tbl_shift.weekend_holiday_alternate_shift_id` set (e.g. `MS` → `NS`), the generator assigns the alternate policy for that date instead, then reverts to the default policy the next non-weekend, non-holiday date
- Policies with `weekend_holiday_alternate_shift_id` null never auto-jump
- Applies to auto-generation only — a supervisor can still manually override either policy on any date

### 5.7 Weekly Rest Day
- Auto-generating DRAFT roster entries assigns `OFF` on each date whose weekday matches the employee's `tbl_shift.off_day` (default Sunday) — this is what satisfies the "Rest days per week: min 1 day" constraint (§1.4) without a separate check
- A supervisor can move an employee's off day for a given week; the CBA engine still requires at least one `OFF` per calendar week regardless of which weekday it lands on
- `off_day` uses the same 0=Sunday..6=Saturday convention as `shift_types.day_of_week`

---

## 6. SCREEN WIREFRAMES

### 6.1 Screen: Roster Grid — Weekly View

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
│ EMP-01102 Rizky K.     │ [B2]  │ [B2]  │ [B2]  │ [OFF] │ [B2]  │ [B2]  │ [B2]  │ 0h     │
│ EMP-00844 Faisal A.    │ [A1]  │ [A1]  │ [A1]  │ [A1]  │ [A1]  │ [OFF] │ [A1]  │ 2h     │
│ EMP-00213 Nita S.      │  —    │  —    │  —    │  —    │  —    │  —    │  —    │ ⚠ UNASSIGNED│
├────────────────────────┼───────┼───────┼───────┼───────┼───────┼───────┼───────┼────────┤
│ A1 count               │  12   │  12   │  12   │  10   │  12   │  11   │  12   │        │
│ B2 count               │  11   │  11   │  12   │  11   │  11   │  10   │  11   │        │
│ C3 count               │  10   │  10   │  10   │  10   │  10   │  10   │   9   │        │
├────────────────────────┴───────┴───────┴───────┴───────┴───────┴───────┴───────┴────────┤
│ ⚠ 1 constraint violation · 1 unassigned employee   [Review Conflicts]  [Publish Week]  │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Screen: Shift Assignment Form

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ SHIFT ASSIGNMENT · EMP-00412 · Budi Wicaksono · Fabrication         [Save] [Cancel]    │
├───────────────────────────────────────────────┬─────────────────────────────────────────┤
│  ASSIGNMENT TYPE                              │  CBA CONSTRAINT STATUS                  │
│  ○ Single day  ● Date range  ○ Recurring      │  OT this week:     2.0 / 8.0 h  ✅     │
│                                               │  OT this month:    8.5 / 24.0 h ✅     │
│  Date From:  [2026-07-28]                    │  Min rest gap:     ✅ 14h clear          │
│  Date To:    [2026-08-03]                    │  Consecutive days: ✅ 3 / 6 max          │
│                                               │  Night streak:     ✅ N/A               │
│  SHIFT                                        │                                          │
│  ● A1 (06:00–14:00)                          │  SCHEDULE PREVIEW                        │
│  ○ B2 (14:00–22:00)                          │  Mon 28 Jul   A1 06:00–14:00            │
│  ○ C3 (22:00–06:00)                          │  Tue 29 Jul   A1 06:00–14:00            │
│  ○ OT  Hours: [___]  Reason: [_________]     │  Wed 30 Jul   A1 06:00–14:00            │
│  ○ OFF (Rest Day)                             │  Thu 31 Jul   A1 06:00–14:00            │
│                                               │  Fri 01 Aug   A1 06:00–14:00            │
│  Days of week (for date range):               │  Sat 02 Aug   OFF                       │
│  [☑ Mon] [☑ Tue] [☑ Wed] [☑ Thu] [☑ Fri]   │  Sun 03 Aug   OFF                       │
│  [☐ Sat] [☐ Sun]                             │                                          │
│                                               │  Total: 5 shifts · 40h planned          │
│  Override existing?  ○ Yes  ● No             │                                          │
└───────────────────────────────────────────────┴─────────────────────────────────────────┘
```

### 6.3 Screen: Conflict Report

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ CONFLICT REPORT · Week 21–27 Jul 2026 · Fabrication Dept            [Export] [Resolve] │
├──────┬───────────────┬──────────────────────────────────────────────────────────────────┤
│ SEV  │ TYPE          │ DETAIL                                                            │
├──────┼───────────────┼──────────────────────────────────────────────────────────────────┤
│  🔴  │ OT CAP        │ EMP-00587 Siti R.: 4h OT assigned this week (max 8h, 4h remain)  │
│      │               │ Monthly: 20h used of 24h — 4h remaining for month                │
│      │               │ [View Employee] [Adjust OT]                                       │
├──────┼───────────────┼──────────────────────────────────────────────────────────────────┤
│  🟡  │ UNASSIGNED    │ EMP-00213 Nita S.: No shift assigned Mon–Sun 21–27 Jul           │
│      │               │ [Assign Shift Now]                                                │
├──────┼───────────────┼──────────────────────────────────────────────────────────────────┤
│  🔴  │ REST GAP      │ EMP-00844 Faisal A.: C3 ends 26 Jul 06:00 → A1 starts 26 Jul    │
│      │               │ 14:00. Only 8h rest (min 11h required by UU Ketenagakerjaan)     │
│      │               │ [Fix Shift] [Override with reason]                                │
├──────┼───────────────┼──────────────────────────────────────────────────────────────────┤
│  🔵  │ UNDERSTAFFED  │ Sun 27 Jul: C3 shift has 9 / 10 minimum required                 │
│      │               │ 1 employee needed · [Request Volunteer OT] [Adjust Min]          │
└──────┴───────────────┴──────────────────────────────────────────────────────────────────┘
```

---

## 7. INTEGRATION CONTRACTS

### Outbound Events

```
Event: ROSTER_PUBLISHED
Payload: { department_id, date_from, date_to, published_entries_count, published_by }
Consumed by: MOD-03 (expected schedule for anomaly detection)

Event: SHIFT_SWAPPED
Payload: { employee_a_id, employee_b_id, swap_date_a, swap_date_b,
           new_shift_a, new_shift_b, approved_by }
Consumed by: MOD-03 (update expected schedule)

Event: OT_AUTHORIZED
Payload: { employee_id, shift_date, ot_hours, authorized_by, ot_reason }
Consumed by: MOD-04 (pre-authorized OT hours for lembur calculation)
             MOD-06 (OT forecast vs actual analytics)
```

### Inbound Events (Consumed)

```
Event: EMPLOYEE_CREATED         → Add employee to eligible roster pool
Event: EMPLOYEE_TERMINATED      → Remove from all future DRAFT roster entries
Event: EMPLOYEE_POSITION_CHANGED → Update dept/shift in roster pool
Event: LEAVE_APPROVED (MOD-07)  → Auto-set roster entry to SICK/LEAVE for approved dates
```

---

## 8. SECURITY & COMPLIANCE CHECKLIST

- [ ] Supervisors can only read/write roster entries for employees in their own department
- [ ] CBA constraint validation runs server-side — cannot be bypassed by API clients
- [ ] OT authorization logged with authorizer ID, timestamp, and reason
- [ ] Roster entries locked (immutable) once MOD-03 confirms attendance for that date
- [ ] All roster changes logged to audit trail with old/new shift values
- [ ] Holiday calendar changes require HR_ADMIN role
- [ ] Shift swap approvals logged with all parties and timestamps

---

## 9. DEVELOPMENT CHECKLIST

### Phase 1 Dev Tasks
- [ ] DB migrations: shift_types, roster_entries, shift_swap_requests, holiday_calendar
- [ ] Materialized view: ot_usage_summary with refresh trigger
- [ ] CBA constraint engine (service layer, all 5 rules)
- [ ] API: all roster endpoints with role-based access
- [ ] API: OT authorization workflow
- [ ] API: Shift swap workflow (create → accept → approve)
- [ ] API: Holiday calendar CRUD
- [ ] Event publisher: ROSTER_PUBLISHED, SHIFT_SWAPPED, OT_AUTHORIZED
- [ ] Event consumer: EMPLOYEE_CREATED/TERMINATED, LEAVE_APPROVED
- [ ] Frontend: Roster grid (week/month view, shift cell edit on click)
- [ ] Frontend: Bulk assign wizard
- [ ] Frontend: Conflict report with resolution actions
- [ ] Frontend: OT authorization queue
- [ ] Tests: CBA constraint validation (all 5 rules + edge cases)
- [ ] Tests: Swap approval flow end-to-end
- [ ] Tests: Publish locks entries and triggers event

---

*MOD-02 · Roster & Shift Management · Blueprint v1.0 · Factory HRMS*  
*Prev: ← [MOD-01_HRM_Workforce.md] · Next: → [MOD-03_Time_Attendance.md]*
