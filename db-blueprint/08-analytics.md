# Module 6 — Analytics & Reporting

Source: [modules/MOD-06_Analytics.md](../modules/MOD-06_Analytics.md) · Depends on: all preceding modules (read-only aggregation)

Tables: COST_SNAPSHOTS, ATTENDANCE_SNAPSHOTS, ATTENDANCE_SNAPSHOT_LEAVE_DETAILS, HEADCOUNT_SNAPSHOTS, BUDGET_PLANS, SAFETY_SNAPSHOTS

> Terminal module — writes nothing back upstream. Every table here is a pre-aggregated snapshot
> populated by an inbound event or cron job, not by direct user input (except `budget_plans`).

```mermaid
erDiagram
    DEPARTMENTS ||--o{ COST_SNAPSHOTS : "cost rolled up per"
    PRODUCTION_LINES ||--o{ ATTENDANCE_SNAPSHOTS : "attendance rolled up per"
    ATTENDANCE_SNAPSHOTS ||--o{ ATTENDANCE_SNAPSHOT_LEAVE_DETAILS : "leave detail by type"
    TBL_LEAVE_TYPE ||--o{ ATTENDANCE_SNAPSHOT_LEAVE_DETAILS : "typed as"
    PRODUCTION_LINES ||--o{ HEADCOUNT_SNAPSHOTS : "headcount rolled up per"
    DEPARTMENTS ||--o{ BUDGET_PLANS : "budgeted per"
    PLANTS ||--o{ SAFETY_SNAPSHOTS : "safety KPIs rolled up per"
```

## COST_SNAPSHOTS

> Populated by MOD-04's `COST_SUMMARY_READY` event after each payroll run.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| pay_period | VARCHAR(7) | YYYY-MM |
| department_id | UUID | FK → departments(id) |
| plant_id | UUID | FK → plants(id) |
| employee_count / fte_count | INTEGER / DECIMAL(6,2) | |
| total_basic / total_allowances / total_ot_pay / total_shift_premium / total_gross | DECIMAL(16,2) | |
| total_employer_bpjs / total_pph21 / total_net | DECIMAL(16,2) | |
| total_ctc | DECIMAL(16,2) | GENERATED — total_gross + total_employer_bpjs |
| total_ot_hours | DECIMAL(10,2) | |
| ot_cost_pct | DECIMAL(5,2) | GENERATED — total_ot_pay / total_gross × 100 |
| budgeted_ctc | DECIMAL(16,2) | |
| variance_pct | DECIMAL(6,2) | GENERATED — (total_ctc − budgeted_ctc) / budgeted_ctc × 100 |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(pay_period, department_id, tenant_id)`. Indexes: `(pay_period, tenant_id)`; `(department_id, pay_period)`.

## ATTENDANCE_SNAPSHOTS

> Populated after MOD-03's `ATTENDANCE_LOCKED` event.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| period_month | VARCHAR(7) | |
| line_id | UUID | FK → production_lines(id) |
| plant_id | UUID | FK → plants(id) |
| total_employees | INTEGER | |
| male_count / female_count | INTEGER | GENERATED CHECK — male_count + female_count = total_employees |
| total_days_present / total_days_absent / total_days_late / total_days_sick / total_days_leave | INTEGER | |
| present_male / present_female | INTEGER | Gender breakdown of `total_days_present` |
| absent_male / absent_female | INTEGER | Gender breakdown of `total_days_absent` |
| new_hires_mtd | INTEGER | Month-to-date |
| new_hires_mtd_male / new_hires_mtd_female | INTEGER | Gender breakdown of `new_hires_mtd` |
| terminations_mtd | INTEGER | Month-to-date |
| terminations_mtd_male / terminations_mtd_female | INTEGER | Gender breakdown of `terminations_mtd` |
| total_ot_hours | DECIMAL(10,2) | |
| ot_hours_male / ot_hours_female | INTEGER | Gender breakdown of `total_ot_hours` |
| ot_hours_yesterday_male / ot_hours_yesterday_female | DECIMAL(10,2) | Prior day's OT hours by gender — updated by real-time event, not waiting for month-end |
| attendance_rate | DECIMAL(5,2) | GENERATED — present / (present + absent) × 100 |
| attendance_rate_male / attendance_rate_female | DECIMAL(5,2) | GENERATED — gender-specific present_x / (present_x + absent_x) × 100 |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(period_month, line_id, tenant_id)`.

### ATTENDANCE_SNAPSHOT_LEAVE_DETAILS

> Leave-day breakdown per snapshot, by leave type and gender. A child table rather than fixed
> columns because leave types are a dynamic master list ([`tbl_leave_type`](03-workforce.md#tbl_leave_type)),
> matching the header/lines pattern used elsewhere (e.g. `ESS_LEAVE_REQUESTS`).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| attendance_snapshot_id | UUID | FK → attendance_snapshots(id) |
| leave_type_id | UUID | FK → tbl_leave_type(id) |
| days_male / days_female | DECIMAL(8,1) | Day-denominated, same convention as `leave_balances.days_used` (09-ess.md) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(attendance_snapshot_id, leave_type_id)`. The sum of `days_male + days_female` across all rows for a given `attendance_snapshot_id` reconciles to `total_days_leave` on the parent snapshot.

## HEADCOUNT_SNAPSHOTS

> Populated by cron on the 1st of each month from MOD-01 employee data (plus real-time bumps on hire/termination events).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| snapshot_date | DATE | |
| line_id | UUID | FK → production_lines(id) |
| plant_id | UUID | FK → plants(id) |
| total_employees / active / probation / suspended | INTEGER | |
| male_count / female_count | INTEGER | GENERATED CHECK — male_count + female_count = total_employees |
| male_active / female_active | INTEGER | Gender breakdown of `active` |
| authorized_positions | INTEGER | From departments.authorized_headcount |
| hires_mtd / terminations_mtd | INTEGER | Month-to-date |
| hires_mtd_male / hires_mtd_female | INTEGER | Gender breakdown of `hires_mtd` |
| terminations_mtd_male / terminations_mtd_female | INTEGER | Gender breakdown of `terminations_mtd` |
| avg_tenure_months | DECIMAL(6,1) | |
| turnover_rate | DECIMAL(5,2) | (terminations / avg headcount) × 100 |
| turnover_rate_male / turnover_rate_female | DECIMAL(5,2) | GENERATED — gender-specific (terminations_mtd_x / avg headcount_x) × 100 |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(snapshot_date, line_id, tenant_id)`.

## BUDGET_PLANS

> The one analytics table with direct user input — uploaded by Finance Director at the start of each fiscal year.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| fiscal_year | INTEGER | |
| month | INTEGER | 1–12 |
| department_id | UUID | FK → departments(id) |
| plant_id | UUID | FK → plants(id) |
| budgeted_ctc | DECIMAL(16,2) | |
| budgeted_hc | INTEGER | |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(fiscal_year, month, department_id, tenant_id)`.

## SAFETY_SNAPSHOTS

> Populated monthly + on MOD-05's `INCIDENT_LOGGED` event.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| period_month | VARCHAR(7) | |
| plant_id | UUID | FK → plants(id) |
| hours_worked | DECIMAL(14,2) | |
| lti_count / tri_count / near_miss_count | INTEGER | |
| lost_days / restricted_days | INTEGER | |
| ltifr | DECIMAL(8,4) | GENERATED — lti_count × 1,000,000 / hours_worked |
| trifr | DECIMAL(8,4) | GENERATED — tri_count × 1,000,000 / hours_worked |
| cert_compliance_pct | DECIMAL(5,2) | |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(period_month, plant_id, tenant_id)`.

---

### Snapshot Trigger Schedule (§5.1)

| Table | Trigger |
|---|---|
| cost_snapshots | `COST_SUMMARY_READY` event (MOD-04) |
| attendance_snapshots | `ATTENDANCE_LOCKED` event (MOD-03) |
| headcount_snapshots | Cron: 1st of month, 00:05 |
| safety_snapshots | `INCIDENT_LOGGED` event (MOD-05) + monthly cron |

---

*Prev: ← [07-compliance-safety.md](07-compliance-safety.md) · Next: → [09-ess.md](09-ess.md)*
