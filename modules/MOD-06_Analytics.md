# MOD-06 · Analytics & Reporting Module
**System:** Factory HRMS · Manufacturing-Grade  
**Module ID:** MOD-06  
**Module Name:** Analytics & HR Intelligence  
**Version:** 1.0  
**Status:** Blueprint · Ready for Development  
**Depends on:** MOD-01 (headcount) · MOD-02 (OT forecast) · MOD-03 (attendance) · MOD-04 (payroll cost) · MOD-05 (safety KPIs)  
**Consumed by:** None (terminal module — read-only aggregation)

---

## 1. MODULE OVERVIEW

### 1.1 Purpose

MOD-06 is the **read-only intelligence layer**. It aggregates data published by all upstream modules — headcount from MOD-01, OT hours from MOD-02, attendance rates from MOD-03, payroll cost from MOD-04, safety KPIs from MOD-05 — into dashboards and reports that management uses to make operational and strategic decisions.

MOD-06 never writes to other modules. It consumes events and materialized snapshots, then stores pre-aggregated analytics in its own reporting tables for fast dashboard rendering.

### 1.2 Scope

| In Scope | Out of Scope |
|---|---|
| Labor cost by department / plant / month | ERP / MES production cost integration |
| OT cost analysis vs. budget | Finance general ledger posting |
| Headcount trend (actual vs. authorized) | Real-time production KPI dashboards |
| Attendance rate by department | Predictive ML / AI forecasting |
| OT forecast vs. actual | External BI tool connectors (Power BI, Tableau) |
| Budget vs. actual labor cost | Data warehousing (analytics is in-app only) |
| Safety KPI trends (LTIFR, cert compliance) | |
| Turnover and retention analytics | |
| Department cost breakdown | |

### 1.3 Dashboard Sections

| Section | Audience | Refresh Rate |
|---|---|---|
| Cost Overview | Plant Manager, Finance Director | Monthly (post-payroll) |
| OT Cost Analysis | Plant Manager, Supervisor | Weekly |
| Department Breakdown | HR Admin, Plant Manager | Monthly |
| Budget vs. Actual | Finance Director, CEO | Monthly |
| Attendance Rate | HR Admin, Supervisor | Daily |
| Safety KPI | HSE Officer, Plant Manager | Real-time on incident |
| Headcount Trend | HR Admin, Plant Manager | On employee event |
| Turnover Analytics | HR Admin, CEO | Monthly |

### 1.4 User Roles

| Role | Access |
|---|---|
| CEO / DIRECTOR | All dashboards, all plants |
| PLANT_MANAGER | All dashboards, own plant |
| FINANCE_DIRECTOR | Cost, budget, payroll reports |
| HR_ADMIN | All HR analytics |
| HSE_OFFICER | Safety KPI, cert compliance |
| SUPERVISOR | Own department cost, OT, attendance |

---

## 2. INFORMATION ARCHITECTURE

### 2.1 Navigation Tree

- 📊 **ANALYTICS** `[Alt+6]`
  - **Cost Overview** — default landing
    - Total labor cost this month
    - Month-over-month trend (12 months)
    - Cost breakdown: Basic | OT | BPJS | Allowances
  - **Department Breakdown**
    - Cost per department bar chart
    - Sortable / filterable table
    - Cost per head by department
  - **OT Cost Analysis**
    - OT hours by department / employee
    - OT cost as % of total payroll
    - Weekly OT utilization vs. 24h monthly cap
    - Forecast vs. actual OT
  - **Budget vs. Actual**
    - Budget (annual plan) vs. actual spend
    - Variance % by department
    - Burn rate tracker
  - **Attendance Analytics**
    - Average attendance rate by department
    - Late / absent trend
    - Absenteeism heatmap (day of week × month)
  - **Safety Analytics**
    - LTIFR / TRIFR 12-month trend
    - Incidents by type / severity / department
    - Certificate compliance rate trend
  - **Headcount & Turnover**
    - Headcount vs. authorized positions
    - Hires, terminations, net change per month
    - Turnover rate (voluntary / involuntary)
    - Avg. tenure by department
  - **Export / Scheduled Reports**
    - Generate ad-hoc report (date range, dept filter)
    - Schedule recurring email reports

---

## 3. DATA MODEL

### 3.1 Monthly Cost Snapshots: `cost_snapshots`

```sql
-- Populated by MOD-04 COST_SUMMARY_READY event after each payroll run
CREATE TABLE cost_snapshots (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  pay_period          VARCHAR(7)    NOT NULL,   -- YYYY-MM
  department_id       UUID          REFERENCES departments(id),
  plant_id            UUID          REFERENCES plants(id),

  -- Headcount
  employee_count      INTEGER       NOT NULL DEFAULT 0,
  fte_count           NUMERIC(6,2)  NOT NULL DEFAULT 0,

  -- Cost components (all in IDR)
  total_basic         NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_allowances    NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_ot_pay        NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_shift_premium NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_gross         NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_employer_bpjs NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_pph21         NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_net           NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_ctc           NUMERIC(16,2) GENERATED ALWAYS AS (total_gross + total_employer_bpjs) STORED,

  -- OT metrics
  total_ot_hours      NUMERIC(10,2) NOT NULL DEFAULT 0,
  ot_cost_pct         NUMERIC(5,2)  GENERATED ALWAYS AS
                      (CASE WHEN total_gross > 0 THEN (total_ot_pay / total_gross * 100) ELSE 0 END) STORED,

  -- Budget
  budgeted_ctc        NUMERIC(16,2),
  variance_pct        NUMERIC(6,2)  GENERATED ALWAYS AS
                      (CASE WHEN budgeted_ctc > 0 THEN ((total_ctc - budgeted_ctc) / budgeted_ctc * 100) ELSE NULL END) STORED,

  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id           UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (pay_period, department_id, tenant_id)
);

CREATE INDEX idx_cost_period    ON cost_snapshots(pay_period, tenant_id);
CREATE INDEX idx_cost_dept      ON cost_snapshots(department_id, pay_period);
```

### 3.2 Attendance Snapshots: `attendance_snapshots`

```sql
-- Populated after MOD-03 ATTENDANCE_LOCKED event
CREATE TABLE attendance_snapshots (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month      VARCHAR(7)    NOT NULL,
  line_id           UUID          REFERENCES production_lines(id),
  plant_id          UUID          REFERENCES plants(id),

  total_employees   INTEGER       NOT NULL DEFAULT 0,
  male_count        INTEGER       NOT NULL DEFAULT 0,
  female_count      INTEGER       NOT NULL DEFAULT 0,
  CHECK (male_count + female_count = total_employees),

  total_days_present INTEGER      NOT NULL DEFAULT 0,
  present_male      INTEGER       NOT NULL DEFAULT 0,
  present_female    INTEGER       NOT NULL DEFAULT 0,
  total_days_absent INTEGER       NOT NULL DEFAULT 0,
  absent_male       INTEGER       NOT NULL DEFAULT 0,
  absent_female     INTEGER       NOT NULL DEFAULT 0,
  total_days_late   INTEGER       NOT NULL DEFAULT 0,
  total_days_sick   INTEGER       NOT NULL DEFAULT 0,
  total_days_leave  INTEGER       NOT NULL DEFAULT 0,  -- reconciles to SUM(days_male + days_female) in attendance_snapshot_leave_details

  new_hires_mtd            INTEGER NOT NULL DEFAULT 0,  -- month to date
  new_hires_mtd_male       INTEGER NOT NULL DEFAULT 0,
  new_hires_mtd_female     INTEGER NOT NULL DEFAULT 0,
  terminations_mtd         INTEGER NOT NULL DEFAULT 0,
  terminations_mtd_male    INTEGER NOT NULL DEFAULT 0,
  terminations_mtd_female  INTEGER NOT NULL DEFAULT 0,

  total_ot_hours    NUMERIC(10,2) NOT NULL DEFAULT 0,
  ot_hours_male     INTEGER       NOT NULL DEFAULT 0,  -- gender breakdown of total_ot_hours; whole hours (cf. ot_hours_yesterday_x below, which is fractional)
  ot_hours_female   INTEGER       NOT NULL DEFAULT 0,
  ot_hours_yesterday_male   NUMERIC(10,2) NOT NULL DEFAULT 0,  -- real-time bump, not waiting for month-end
  ot_hours_yesterday_female NUMERIC(10,2) NOT NULL DEFAULT 0,

  attendance_rate   NUMERIC(5,2)  GENERATED ALWAYS AS
                    (CASE WHEN (total_days_present + total_days_absent) > 0
                     THEN (total_days_present::NUMERIC / (total_days_present + total_days_absent) * 100)
                     ELSE 0 END) STORED,
  attendance_rate_male NUMERIC(5,2) GENERATED ALWAYS AS
                    (CASE WHEN (present_male + absent_male) > 0
                     THEN (present_male::NUMERIC / (present_male + absent_male) * 100)
                     ELSE 0 END) STORED,
  attendance_rate_female NUMERIC(5,2) GENERATED ALWAYS AS
                    (CASE WHEN (present_female + absent_female) > 0
                     THEN (present_female::NUMERIC / (present_female + absent_female) * 100)
                     ELSE 0 END) STORED,

  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (period_month, line_id, tenant_id)
);

-- Leave-day breakdown per snapshot, by leave type and gender.
-- Child table because leave types are a dynamic master list (tbl_leave_type),
-- matching the header/lines pattern used elsewhere (e.g. ess_leave_requests).
CREATE TABLE attendance_snapshot_leave_details (
  id                      UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_snapshot_id  UUID          NOT NULL REFERENCES attendance_snapshots(id),
  leave_type_id           UUID          NOT NULL REFERENCES tbl_leave_type(id),
  days_male               NUMERIC(8,1)  NOT NULL DEFAULT 0,
  days_female             NUMERIC(8,1)  NOT NULL DEFAULT 0,
  tenant_id               UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (attendance_snapshot_id, leave_type_id)
);
```

### 3.3 Headcount Snapshots: `headcount_snapshots`

```sql
-- Populated on first of each month from MOD-01 employee data
CREATE TABLE headcount_snapshots (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_date     DATE         NOT NULL,
  line_id           UUID         REFERENCES production_lines(id),
  plant_id          UUID         REFERENCES plants(id),

  total_employees   INTEGER      NOT NULL DEFAULT 0,
  male_count        INTEGER      NOT NULL DEFAULT 0,
  female_count      INTEGER      NOT NULL DEFAULT 0,
  CHECK (male_count + female_count = total_employees),

  active            INTEGER      NOT NULL DEFAULT 0,
  male_active       INTEGER      NOT NULL DEFAULT 0,
  female_active     INTEGER      NOT NULL DEFAULT 0,
  probation         INTEGER      NOT NULL DEFAULT 0,
  suspended         INTEGER      NOT NULL DEFAULT 0,
  authorized_positions INTEGER,             -- from departments.authorized_headcount

  hires_mtd            INTEGER   NOT NULL DEFAULT 0,  -- month to date
  hires_mtd_male       INTEGER   NOT NULL DEFAULT 0,
  hires_mtd_female     INTEGER   NOT NULL DEFAULT 0,
  terminations_mtd         INTEGER NOT NULL DEFAULT 0,
  terminations_mtd_male    INTEGER NOT NULL DEFAULT 0,
  terminations_mtd_female  INTEGER NOT NULL DEFAULT 0,

  avg_tenure_months NUMERIC(6,1) NOT NULL DEFAULT 0,
  turnover_rate     NUMERIC(5,2),           -- (terminations / avg headcount) × 100
  turnover_rate_male   NUMERIC(5,2),        -- (terminations_mtd_male / avg headcount male) × 100
  turnover_rate_female NUMERIC(5,2),        -- (terminations_mtd_female / avg headcount female) × 100

  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id),
  UNIQUE (snapshot_date, line_id, tenant_id)
);
```

### 3.4 Budget Plan: `budget_plans`

```sql
CREATE TABLE budget_plans (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  fiscal_year     INTEGER       NOT NULL,
  month           INTEGER       NOT NULL CHECK (month BETWEEN 1 AND 12),
  department_id   UUID          REFERENCES departments(id),
  plant_id        UUID          REFERENCES plants(id),
  budgeted_ctc    NUMERIC(16,2) NOT NULL,
  budgeted_hc     INTEGER       NOT NULL,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by      UUID          NOT NULL REFERENCES users(id),
  tenant_id       UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (fiscal_year, month, department_id, tenant_id)
);
```

### 3.5 Safety Metric Snapshots: `safety_snapshots`

```sql
-- Populated monthly from MOD-05 data
CREATE TABLE safety_snapshots (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month    VARCHAR(7)    NOT NULL,
  plant_id        UUID          REFERENCES plants(id),

  hours_worked    NUMERIC(14,2) NOT NULL DEFAULT 0,
  lti_count       INTEGER       NOT NULL DEFAULT 0,
  tri_count       INTEGER       NOT NULL DEFAULT 0,
  near_miss_count INTEGER       NOT NULL DEFAULT 0,
  lost_days       INTEGER       NOT NULL DEFAULT 0,
  restricted_days INTEGER       NOT NULL DEFAULT 0,
  ltifr           NUMERIC(8,4)  GENERATED ALWAYS AS
                  (CASE WHEN hours_worked > 0 THEN (lti_count::NUMERIC * 1000000 / hours_worked) ELSE 0 END) STORED,
  trifr           NUMERIC(8,4)  GENERATED ALWAYS AS
                  (CASE WHEN hours_worked > 0 THEN (tri_count::NUMERIC * 1000000 / hours_worked) ELSE 0 END) STORED,
  cert_compliance_pct NUMERIC(5,2),

  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id       UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (period_month, plant_id, tenant_id)
);
```

---

## 4. API CONTRACT

### 4.1 Base URL
```
/api/v1/analytics
```

### 4.2 Endpoints

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/cost/overview` | Total cost summary for period | PLANT_MGR, FINANCE_DIR, HR_ADMIN |
| `GET` | `/cost/by-department` | Cost breakdown by department | PLANT_MGR, FINANCE_DIR, HR_ADMIN |
| `GET` | `/cost/ot-analysis` | OT cost analysis (hours, cost, % of payroll) | PLANT_MGR, SUPERVISOR |
| `GET` | `/cost/budget-vs-actual` | Budget vs. actual by dept and month | FINANCE_DIR, CEO |
| `GET` | `/attendance/summary` | Attendance rate summary | HR_ADMIN, SUPERVISOR |
| `GET` | `/attendance/trend` | Month-over-month attendance trend | HR_ADMIN |
| `GET` | `/headcount/summary` | Current headcount vs. authorized | HR_ADMIN, PLANT_MGR |
| `GET` | `/headcount/trend` | Monthly headcount + turnover trend | HR_ADMIN, CEO |
| `GET` | `/safety/kpi` | LTIFR, TRIFR, DART current values | HSE_OFFICER, PLANT_MGR |
| `GET` | `/safety/trend` | Safety KPI trend (12 months) | HSE_OFFICER, PLANT_MGR |
| `POST` | `/budget` | Upload / update budget plan | FINANCE_DIR, HR_ADMIN |
| `GET` | `/export` | Export analytics data as Excel/CSV | HR_ADMIN, FINANCE_DIR |

### 4.3 Query Parameters (common across endpoints)

```
period_from     string    YYYY-MM (default: 12 months ago)
period_to       string    YYYY-MM (default: current month)
department_id   uuid      filter by department
plant_id        uuid      filter by plant
granularity     string    month | quarter | year
```

### 4.4 Response Shape: `GET /cost/overview`

```json
{
  "period": "2026-07",
  "summary": {
    "total_employees": 487,
    "total_gross": 2383440000,
    "total_employer_bpjs": 214509000,
    "total_ctc": 2597949000,
    "total_ot_pay": 124580000,
    "ot_cost_pct": 5.23,
    "budget_ctc": 2500000000,
    "budget_variance_pct": 3.92
  },
  "trend": [
    { "period": "2026-01", "total_ctc": 2480000000, "employee_count": 475 },
    { "period": "2026-02", "total_ctc": 2495000000, "employee_count": 478 }
  ],
  "by_component": {
    "basic": 1831200000,
    "allowances": 363840000,
    "ot_pay": 124580000,
    "shift_premium": 63820000,
    "employer_bpjs": 214509000
  }
}
```

---

## 5. BUSINESS RULES

### 5.1 Snapshot Trigger Schedule
| Snapshot Type | Trigger |
|---|---|
| `cost_snapshots` | On `COST_SUMMARY_READY` event from MOD-04 |
| `attendance_snapshots` | On `ATTENDANCE_LOCKED` event from MOD-03 |
| `headcount_snapshots` | Cron: 1st of every month at 00:05 |
| `safety_snapshots` | On `INCIDENT_LOGGED` event + monthly cron |

### 5.2 Budget vs. Actual
- Budget is uploaded by Finance Director at the start of each fiscal year via `POST /budget`
- Variance = (Actual CTC − Budgeted CTC) / Budgeted CTC × 100%
- Variance > +10%: amber alert on dashboard
- Variance > +20%: red alert, escalation notification to CEO and Finance Director

### 5.3 Turnover Rate
```
Turnover Rate (monthly) = (Terminations in Month / Average Headcount) × 100%
Average Headcount = (Start of Month + End of Month Headcount) / 2
Annualized = Monthly Rate × 12
```

### 5.4 OT Utilization
```
OT Cap Utilization (dept) = Total OT Hours Used / (Employee Count × 24h monthly cap) × 100%
Alert if any department > 80% cap utilization
```

---

## 6. SCREEN WIREFRAMES

### 6.1 Screen: Cost Overview

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ ANALYTICS · COST OVERVIEW · Jul 2026   [Period: Jul 2026 ▾] [Plant: All ▾] [📥 Export]  │
├──────────────┬──────────────┬──────────────┬──────────────┬──────────────────────────────┤
│ TOTAL COST   │ TOTAL GROSS  │ OT COST      │ vs. BUDGET   │  COST BREAKDOWN              │
│ Rp 2.598 M   │ Rp 2.383 M   │ Rp 124.6 jt  │ +3.92% 🟡   │  ████ Basic    70.6%        │
│ CTC incl BPJS│ before BPJS  │ 5.23% of GRS │ 2.5 M budget│  ██   Allowance 14.0%        │
│              │              │              │              │  █    OT Pay    4.8%         │
│              │              │              │              │  █    BPJS Emp  8.3%         │
│              │              │              │              │  ░    Shift Prm 2.3%         │
├──────────────┴──────────────┴──────────────┴──────────────┴──────────────────────────────┤
│  MONTHLY TREND — Total CTC (Rp Juta)                                                     │
│                                                                          2.598            │
│  2,600│                                                            ●────●               │
│  2,500│                                        ●────●────●────●                         │
│  2,400│              ●────●────●────●                                                   │
│  2,300│  ●────●────●                                                                    │
│  2,200│                                                                                  │
│       └──────────────────────────────────────────────────── Aug'25 → Jul'26             │
│        ─ ─ ─ Budget line                                                                 │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Screen: OT Cost Analysis

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ OT COST ANALYSIS · Jul 2026 · All Departments               [Week ▾] [Dept ▾] [📥 Excel]│
├──────────────────────┬───────────┬───────────┬───────────┬───────────┬──────────────────┤
│ DEPARTMENT           │ EMP COUNT │ OT HOURS  │ OT COST   │ OT / GRS% │ CAP USED         │
├──────────────────────┼───────────┼───────────┼───────────┼───────────┼──────────────────┤
│ Fabrication          │    124    │   312 h   │ Rp 38.4 M │   6.2%    │ ████░ 63%        │
│ Assembly             │     98    │   241 h   │ Rp 29.7 M │   5.8%    │ ███░░ 52%        │
│ QC                   │     64    │    88 h   │ Rp 10.8 M │   3.1%    │ ██░░░ 29%        │
│ Logistics            │     52    │   196 h   │ Rp 22.1 M │   7.9%    │ ████░ 79% 🟡    │
│ Maintenance          │     48    │    89 h   │ Rp 10.9 M │   5.2%    │ ███░░ 62%        │
│ Management & Admin   │     18    │    14 h   │ Rp  2.7 M │   1.4%    │ █░░░░ 13%        │
├──────────────────────┼───────────┼───────────┼───────────┼───────────┼──────────────────┤
│ TOTAL                │    487    │   940 h   │ Rp 124.6 M│   5.2%    │                  │
└──────────────────────┴───────────┴───────────┴───────────┴───────────┴──────────────────┘
  ⚠ Logistics dept at 79% OT cap — approaching monthly limit
```

### 6.3 Screen: Budget vs. Actual

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ BUDGET VS. ACTUAL · FY 2026 · All Departments                          [📥 Export]      │
├──────────────────┬──────────────┬──────────────┬──────────────┬──────────────────────────┤
│ DEPARTMENT       │ BUDGET CTC   │ ACTUAL CTC   │ VARIANCE     │ STATUS                   │
├──────────────────┼──────────────┼──────────────┼──────────────┼──────────────────────────┤
│ Fabrication      │ Rp 710 M     │ Rp 724 M     │ +1.97% 🟢   │ Within tolerance         │
│ Assembly         │ Rp 562 M     │ Rp 551 M     │ −1.96% 🟢   │ Under budget             │
│ QC               │ Rp 340 M     │ Rp 349 M     │ +2.65% 🟢   │ Within tolerance         │
│ Logistics        │ Rp 287 M     │ Rp 321 M     │ +11.8% 🟡   │ OVER — review needed    │
│ Maintenance      │ Rp 263 M     │ Rp 271 M     │ +3.04% 🟢   │ Within tolerance         │
│ Management       │ Rp 188 M     │ Rp 182 M     │ −3.19% 🟢   │ Under budget             │
├──────────────────┼──────────────┼──────────────┼──────────────┼──────────────────────────┤
│ TOTAL            │ Rp 2.350 M   │ Rp 2.398 M   │ +2.04% 🟢   │                          │
└──────────────────┴──────────────┴──────────────┴──────────────┴──────────────────────────┘
  🟡 Logistics variance +11.8%: OT cost Rp 22.1 M vs. budgeted Rp 14 M — 3rd consecutive month over
```

---

## 7. INTEGRATION CONTRACTS

### Outbound Events
MOD-06 is a terminal consumer — it publishes no events.

### Inbound Events (Consumed)

```
Event: COST_SUMMARY_READY (MOD-04)    → Insert / upsert cost_snapshots
Event: ATTENDANCE_LOCKED (MOD-03)     → Insert / upsert attendance_snapshots
Event: INCIDENT_LOGGED (MOD-05)       → Refresh safety_snapshots
Event: EMPLOYEE_CREATED (MOD-01)      → Update headcount_snapshots (real-time)
Event: EMPLOYEE_TERMINATED (MOD-01)   → Update headcount_snapshots, turnover calc
Event: OT_AUTHORIZED (MOD-02)         → Update OT forecast in OT analysis dashboard
```

---

## 8. SECURITY & COMPLIANCE CHECKLIST

- [ ] MOD-06 is strictly read-only — no write paths to any upstream module
- [ ] Individual salary data not exposed in analytics — only aggregated totals
- [ ] Department-level data for SUPERVISOR role — no cross-department visibility
- [ ] Budget data (FINANCE_DIR and above only) — not accessible to SUPERVISOR
- [ ] Exported reports log user identity and timestamp in audit trail
- [ ] Budget plan input validated against headcount plan (cannot set negative budget)

---

## 9. DEVELOPMENT CHECKLIST

- [ ] DB migrations: cost_snapshots, attendance_snapshots, headcount_snapshots, budget_plans, safety_snapshots
- [ ] Event consumers: all 6 inbound events listed above
- [ ] Monthly cron: headcount_snapshots (1st of month), safety_snapshots
- [ ] Budget vs. actual alert engine (10% and 20% variance thresholds)
- [ ] OT cap utilization alert (80% threshold)
- [ ] Turnover rate calculator
- [ ] API: all analytics endpoints with role-based access
- [ ] Frontend: Cost overview with trend chart (div-based bar chart, no canvas dep)
- [ ] Frontend: Department breakdown sortable table
- [ ] Frontend: OT cost analysis with cap utilization bars
- [ ] Frontend: Budget vs. actual table with variance coloring
- [ ] Frontend: Headcount trend and turnover rate
- [ ] Frontend: Safety KPI gauges and trend chart
- [ ] Tests: Snapshot aggregation accuracy (spot check against raw data)
- [ ] Tests: Budget variance calculation and alert thresholds
- [ ] Tests: Role-based data isolation (supervisor cannot see other departments)

---

*MOD-06 · Analytics & Reporting · Blueprint v1.0 · Factory HRMS*  
*Prev: ← [MOD-05_Compliance_Safety.md] · Next: → [MOD-07_ESS_SelfService.md]*
