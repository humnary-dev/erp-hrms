# MOD-04 · Payroll Engine Module
**System:** Factory HRMS · Manufacturing-Grade  
**Module ID:** MOD-04  
**Module Name:** Payroll Engine  
**Version:** 1.0  
**Status:** Blueprint · Ready for Development  
**Depends on:** MOD-01 (compensation, bank accounts, PTKP status) · MOD-02 (authorized OT hours) · MOD-03 (confirmed attendance, days present)  
**Consumed by:** MOD-06 Analytics · MOD-07 ESS (payslip view)

---

## 1. MODULE OVERVIEW

### 1.1 Purpose

MOD-04 is the **payroll calculation and disbursement engine**. After MOD-03 locks attendance for a pay period, MOD-04 computes gross pay (basic + allowances + lembur), applies all statutory deductions (BPJS Ketenagakerjaan, BPJS Kesehatan, PPh21 via TER method), and produces employee payslips with a 3-level approval workflow before bank disbursement.

### 1.2 Scope

| In Scope | Out of Scope |
|---|---|
| Gross pay calculation (basic + allowances + OT) | Biometric / attendance recording (→ MOD-03) |
| BPJS TK deduction (JHT, JP, JKK, JKM) | Shift scheduling (→ MOD-02) |
| BPJS KES deduction | Leave balance management (→ MOD-07) |
| PPh21 via TER method (PER-2/PJ/2024) | General ledger / accounting system |
| Lembur / OT calculation (PP 35/2021) | Bank payment execution (external treasury) |
| 3-level approval workflow | DPLK / pension fund management |
| Payslip generation (Bahasa Indonesia) | |
| Final settlement (pesangon) on termination | |
| Monthly payroll summary reports | |

### 1.3 Indonesian Payroll Reference

| Item | Rate / Rule | Reference |
|---|---|---|
| JHT Employee | 2% of wages | PP 46/2015 |
| JHT Employer | 3.7% of wages | PP 46/2015 |
| JP Employee | 1% of wages (capped at UMP) | PP 45/2015 |
| JP Employer | 2% of wages (capped at UMP) | PP 45/2015 |
| JKK Employer | 0.24% of wages | PP 44/2015 |
| JKM Employer | 0.30% of wages | PP 44/2015 |
| BPJS KES Employee | 1% of wages (capped at 12× UMK) | Perpres 64/2020 |
| BPJS KES Employer | 4% of wages (capped at 12× UMK) | Perpres 64/2020 |
| PPh21 Method | TER (Tarif Efektif Rata-rata) | PER-2/PJ/2024 |
| OT Hour 1–7 (weekday) | 1.5× hourly rate | PP 35/2021 Pasal 31 |
| OT Hour 8+ (weekday) | 2× hourly rate | PP 35/2021 Pasal 31 |
| OT Holiday (national) | 2× minimum per hour | PP 35/2021 Pasal 31 |
| Hourly rate base | 1/173 × monthly wage | Kepmenaker 102/2004 |

### 1.4 User Roles

| Role | Access | Can Do |
|---|---|---|
| HR_ADMIN | Full | Run payroll, correct errors, manage components |
| PAYROLL_MANAGER | Full calculation + approval | Run pay runs, approve at level 1 |
| FINANCE_DIRECTOR | Level 2 approval | Approve/reject finalized pay run |
| CEO / DIRECTOR | Level 3 approval | Final sign-off before disbursement |
| SUPERVISOR | Read own team payslips | View team payslips after approval |
| EMPLOYEE | Own payslip only | View via ESS after approval |

---

## 2. INFORMATION ARCHITECTURE

### 2.1 Navigation Tree

- 💰 **PAYROLL** `[Alt+4]`
  - **Pay Run Dashboard** — default landing
    - Current pay period status card
    - Previous pay runs history
    - [+ Start New Pay Run] button
  - **Pay Run Detail** ← opens on pay run select
    - Employee-level breakdown table (gross, deductions, net)
    - Filter: dept, anomaly flag, approval status
    - [Recalculate] [Generate Payslips] [Submit for Approval]
  - **Payslip Preview**
    - Individual payslip (Bahasa Indonesia)
    - Print / download PDF
  - **Approval Workflow**
    - 3-level approval chain: HR Manager → Finance Director → CEO
    - Approve / Reject with comment
    - Status timeline
  - **Compensation Components**
    - Allowance type configuration
    - Lembur rate config
    - BPJS rate config (auto-updated annually)
  - **Reports**
    - SPT 1721 tax report (annual)
    - BPJS contribution report (monthly)
    - Cost per department (feeds MOD-06)

---

## 3. DATA MODEL

This section is organized by flow, matching how the module's off-cycle settlement flows are split in the underlying data blueprint: core payroll run tables first (§3.1–§3.6), then each off-cycle settlement flow in turn — OT settlement, meal allowance, annual leave, maternity leave, contract severance, and seniority payment — each preceded by its own tenant policy/rate config table(s).

### 3.1 Pay Runs: `pay_runs`

`run_type` distinguishes the standard monthly `REGULAR` run from the mid-month statutory `ADVANCE` (Cambodia Labor Law, paid ~15th of the month) and `FINAL_SETTLEMENT` (termination payout) run types. `period_start`/`period_end` bound the specific window a run covers (a week, half-month, or full calendar month); `pay_period` is the derived `YYYY-MM` statutory month those periods roll up into, since BPJS/salary-tax filings stay monthly regardless of how many runs happen inside that month. An `ADVANCE` run's per-employee detail lives in the narrower `pay_advances` table (§3.4), not `pay_lines` — it needs none of that table's statutory columns.

Once `status` reaches `APPROVED` or later, this row and its `pay_lines`/`pay_advances` children are frozen except for the columns that record what happens *after* approval: `disbursement_status` on the child rows and `disbursed_at`/`disbursement_ref` here. Three distinct ways exist to leave `APPROVED`: `rejected_*` sends a still-pending run (`PENDING_L1`/`L2`/`L3`) back to `DRAFT`; `revoked_*` is a manager-authorized reopen of an already-`APPROVED` run back to `DRAFT`, never valid from `DISBURSED`; `voided_*` cancels a run outright (e.g. reversing a `DISBURSED` run) and is not reopenable. `approved_l{1,2,3}_signature_hash` is a tamper-evident `SHA-256` hash over that level's approval snapshot (run id/type/period/totals/approver/timestamp) — it proves the approver signed off on those exact totals and that nothing in the row changed post-approval without invalidating the hash; it is not a PKI signature and does not prove approver identity beyond the authenticated API session.

```sql
CREATE TABLE pay_runs (
  id                     UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  run_type               VARCHAR(20)   NOT NULL DEFAULT 'REGULAR'
                         CHECK (run_type IN ('REGULAR','ADVANCE','FINAL_SETTLEMENT')),
  period_start           DATE          NOT NULL,
  period_end             DATE          NOT NULL,
  pay_period             VARCHAR(7)    NOT NULL,  -- YYYY-MM, statutory month period_start/period_end rolls up into
  run_date               DATE          NOT NULL,
  status                 VARCHAR(20)   NOT NULL DEFAULT 'DRAFT'
                         CHECK (status IN ('DRAFT','CALCULATED','PENDING_L1','PENDING_L2','PENDING_L3','APPROVED','DISBURSED','VOIDED')),
  total_employees        INTEGER       NOT NULL DEFAULT 0,
  total_gross            NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_deductions       NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_net              NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_employer_bpjs    NUMERIC(16,2) NOT NULL DEFAULT 0,  -- employer-side statutory cost, not paid to employee
  total_salary_tax       NUMERIC(16,2) NOT NULL DEFAULT 0,  -- SUM(pay_line_detail.amount) WHERE code = 'SALARY_TAX'; replaces total_pph21, jurisdiction-neutral
  total_refund_plan      NUMERIC(16,2) NOT NULL DEFAULT 0,  -- SUM(pay_line_detail.amount) WHERE code = 'REFUND_PLAN'
  total_advance_payment  NUMERIC(16,2) NOT NULL DEFAULT 0,  -- advance repayment recovered this run, reconciled against pay_advances
  total_union            NUMERIC(16,2) NOT NULL DEFAULT 0,  -- SUM(pay_line_detail.amount) WHERE code = 'UNION_CONTRIBUTION'
  total_by_bank          NUMERIC(16,2) NOT NULL DEFAULT 0,  -- split of total_net by disbursement method
  total_by_cash          NUMERIC(16,2) NOT NULL DEFAULT 0,
  total_usd              NUMERIC(16,2) NOT NULL DEFAULT 0,  -- split of total_net by currency
  total_country_currency NUMERIC(16,2) NOT NULL DEFAULT 0,
  exchange_rate                 NUMERIC(10,2),  -- USD -> local currency rate applied to total_country_currency
  exchange_rate_for_salary_tax  NUMERIC(10,2),  -- separate official rate applied to total_salary_tax
  exchange_rate_for_refund_plan NUMERIC(10,2),  -- separate rate applied to total_refund_plan

  -- Approval chain
  approved_l1_by             UUID         REFERENCES users(id),  -- HR Manager
  approved_l1_at             TIMESTAMPTZ,
  approved_l1_signature_hash VARCHAR(64), -- SHA-256(canonical_json({run_id, run_type, period_start, period_end, totals, approver_id, approved_at}))
  approved_l2_by             UUID         REFERENCES users(id),  -- Finance Director
  approved_l2_at             TIMESTAMPTZ,
  approved_l2_signature_hash VARCHAR(64),
  approved_l3_by             UUID         REFERENCES users(id),  -- CEO / Director, final sign-off
  approved_l3_at             TIMESTAMPTZ,
  approved_l3_signature_hash VARCHAR(64),
  rejected_by                UUID         REFERENCES users(id), -- pre-approval only, PENDING_L1/L2/L3 -> DRAFT
  rejected_at                TIMESTAMPTZ,
  rejection_reason           TEXT,
  revoked_by                 UUID         REFERENCES users(id), -- post-approval reopen, APPROVED -> DRAFT only, never from DISBURSED
  revoked_at                 TIMESTAMPTZ,
  revoke_reason              TEXT,
  voided_by                  UUID         REFERENCES users(id), -- terminal cancel, not reopenable
  voided_at                  TIMESTAMPTZ,
  void_reason                TEXT,

  -- Disbursement
  disbursed_at     TIMESTAMPTZ,
  disbursement_ref VARCHAR(80),  -- bank transfer batch reference

  -- Audit
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by      UUID         NOT NULL REFERENCES users(id),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  UNIQUE (tenant_id, run_type, period_start, period_end)
);

CREATE INDEX idx_payrun_period      ON pay_runs(pay_period, tenant_id);
CREATE INDEX idx_payrun_type_period ON pay_runs(tenant_id, run_type, period_start);
CREATE INDEX idx_payrun_status      ON pay_runs(status);
```

### 3.2 Employee Pay Lines: `pay_lines`

One row per employee per pay run — header/summary only, narrowed to two kinds of columns. `emp_code` through `tenant_id` are snapshots taken once at calc time (org placement and comp base resolved from `position_history` as of `period_start`, bonus bases from the employee's active `tbl_employee_payment_setting` rows, family/dependent data for `spouse`/`number_of_children`) so a later transfer, promotion, or comp change never retroactively alters an already-calculated line. Every column after `tenant_id` is a **lookup**, copied from this employee's `pay_line_detail` row (§3.3) for the matching `tbl_payment_setting` code — the actual math, including `advance_deduction`, lives entirely in `pay_line_detail`; this table only mirrors the handful of codes a payslip needs without a join. Named allowance/deduction columns from the earlier design (`hra`, `transport_allow`, `tool_allowance`, `hazard_allowance`, `shift_premium`, `bpjs_*_employee`, `pph21`, `bpjs_*_employer`, etc.) no longer exist here — a tenant needing an equivalent earning or deduction defines it as a `tbl_payment_setting` code instead. Immutable once the run leaves `DRAFT`/`CALCULATED`, with the same `disbursement_status` carve-out as `pay_runs` (§3.1).

Attendance/OT figures (`days_present`, `ot_hours_weekday`, etc.) and employer-side BPJS cost no longer persist on this table either — the calc engine reads attendance live from `attendance_records` at run time instead of storing it here, and employer-side cost has no `category` to live under yet in `tbl_payment_setting` (§3.6 note, and §TBL_PAYMENT_SETTING in the shared settings reference).

```sql
CREATE TABLE pay_lines (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  pay_run_id          UUID          NOT NULL REFERENCES pay_runs(id),
  employee_id         UUID          NOT NULL REFERENCES employees(id),
  emp_code            VARCHAR(30),  -- snapshot of employees.emp_code at calc time, display-only
  department_id       UUID          REFERENCES departments(id),       -- snapshot from position_history as of period_start
  line_id             UUID          REFERENCES production_lines(id),  -- same snapshot source/timing as department_id
  position_id         UUID          REFERENCES tbl_position(id),      -- same snapshot source/timing as department_id
  spouse              BOOLEAN,      -- snapshot marital status at calc time, SALARY_TAX formula input
  number_of_children  SMALLINT,     -- snapshot dependent count at calc time, SALARY_TAX formula input

  basic_wage_monthly_base          NUMERIC(12,2), -- snapshot of position_history.basic_wage_monthly as of period_start
  overtime_basic_wage_monthly_base NUMERIC(12,2), -- nullable, same snapshot source/timing, from position_history.overtime_basic_wage_monthly
  position_bonus_base              NUMERIC(12,2) NOT NULL DEFAULT 0,  -- snapshot of employee's active POSITION_BONUS line
  skill_bonus_base                 NUMERIC(12,2) NOT NULL DEFAULT 0,  -- snapshot of employee's active SKILL_BONUS line
  performance_bonus_base           NUMERIC(12,2) NOT NULL DEFAULT 0,  -- snapshot of employee's active PERFORMANCE_BONUS line

  -- Bank disbursement
  bank_name           VARCHAR(80),
  account_no_masked   VARCHAR(20),
  disbursement_status VARCHAR(20)  DEFAULT 'PENDING',

  -- Flags
  has_anomaly         BOOLEAN      NOT NULL DEFAULT FALSE,
  anomaly_note        TEXT,

  -- Audit
  calculated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  tenant_id           UUID         NOT NULL REFERENCES tenants(id),

  -- Lookup columns: each mirrors this employee's pay_line_detail row for the matching tbl_payment_setting code
  gross_pay_before_five_percent_severance_contract_amount NUMERIC(12,2), -- code GROSS_PAY_BEFORE_5_PERCENT_SEVERANCE_CONTRACT_AMOUNT
  five_percent_severance_contract_amount                  NUMERIC(12,2), -- code 5_PERCENT_SEVERANCE_CONTRACT_AMOUNT (Cambodia contract-severance accrual)
  gross_pay                 NUMERIC(12,2), -- code GROSS_PAY
  gross_pay_for_salary_tax  NUMERIC(12,2), -- code GROSS_PAY_FOR_SALARY_TAX
  salary_tax_rate           NUMERIC(5,4),  -- code SALARY_TAX_RATE
  salary_tax                NUMERIC(12,2), -- code SALARY_TAX
  refund_plan                NUMERIC(12,2), -- code REFUND_PLAN
  advance_deduction           NUMERIC(12,2), -- code ADVANCE_DEDUCTION, recovers pay_advances.net_amount, only nonzero on a REGULAR line
  other_deduction              NUMERIC(12,2), -- code OTHER_DEDUCTION
  union_contribution            NUMERIC(12,2), -- code UNION_CONTRIBUTION
  net_pay                        NUMERIC(12,2), -- code NET_PAY
  usd                            NUMERIC(12,2), -- code USD, USD portion of net_pay
  country_currency               NUMERIC(12,2), -- code COUNTRY_CURRENCY, local-currency portion of net_pay

  UNIQUE (pay_run_id, employee_id)
);

CREATE INDEX idx_payline_run      ON pay_lines(pay_run_id);
CREATE INDEX idx_payline_employee ON pay_lines(employee_id, pay_run_id);
```

### 3.3 Pay Line Detail: `pay_line_detail`

The itemized breakdown behind `pay_lines.gross_pay`/`net_pay` and every other lookup column on that table — one row per `pay_lines` row per active `tbl_employee_payment_setting` line for that employee as of `pay_runs.period_start`. `code`/`category`/`calc_type`/`formula_version_used` are snapshotted from `tbl_payment_setting` at calc time so a later formula edit or code rename never changes what a past payslip shows. The calc engine iterates each employee's active lines in `tbl_payment_setting.display_order`, accumulating running `BENEFIT`/`LOSS` subtotals so a `TOTAL` line (`GROSS_PAY`, `NET_PAY`) can read every prior line's result without needing its own dependency graph. Immutable once `pay_runs.status` leaves `DRAFT`/`CALCULATED`, same as `pay_lines`; a rejected or revoked run's rows are discarded and regenerated fresh on recalculation, not patched.

```sql
CREATE TABLE pay_line_detail (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  pay_line_id           UUID          NOT NULL REFERENCES pay_lines(id),
  payment_setting_id    UUID          NOT NULL REFERENCES tbl_payment_setting(id),
  code                  VARCHAR(40)   NOT NULL,  -- snapshot of tbl_payment_setting.code at calc time
  category              VARCHAR(10)   NOT NULL CHECK (category IN ('BENEFIT','LOSS')),  -- snapshot at calc time
  calc_type             VARCHAR(20)   NOT NULL CHECK (calc_type IN ('FIXED_AMOUNT','FORMULA')),
  base_value            NUMERIC(12,2) NOT NULL,  -- snapshot of tbl_employee_payment_setting.value, this line's formula baseValue input
  formula_version_used  SMALLINT,     -- nullable, NULL when calc_type = FIXED_AMOUNT
  amount                NUMERIC(12,2) NOT NULL,  -- computed result: base_value when FIXED_AMOUNT, sandbox output when FORMULA
  calculated_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id             UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (pay_line_id, payment_setting_id)
);

CREATE INDEX idx_paylinedetail_line ON pay_line_detail(pay_line_id);
```

### 3.4 Pay Advances: `pay_advances`

Per-employee detail for an `ADVANCE` pay run — deliberately narrow, since a mid-month advance carries none of `pay_lines`' statutory/allowance columns. `pay_runs` still owns the run-level approval chain, totals, and status for `ADVANCE` runs; this table is the `pay_lines` equivalent for that one run type only. Immutable once the run leaves `DRAFT`/`CALCULATED`, same carve-out and rejection/revoke reopen path as `pay_lines`. Does not produce a `payslips` row — the disbursement fields here double as the receipt. `daily_rate`/`amount` are app-computed (a working-days-in-month divisor is supplied by the calc engine, not stored on this table), not `GENERATED`.

```sql
CREATE TABLE pay_advances (
  id                              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  pay_run_id                      UUID          NOT NULL REFERENCES pay_runs(id),  -- the ADVANCE run
  employee_id                     UUID          NOT NULL REFERENCES employees(id),
  days_present                    INTEGER       NOT NULL DEFAULT 0,  -- from MOD-03 attendance, period_start-period_end (1st-15th)
  basic_wage_monthly              NUMERIC(12,2) NOT NULL,  -- snapshot from position_history as of this advance's period_start
  position_bonus                  NUMERIC(12,2) NOT NULL DEFAULT 0,  -- snapshot of active POSITION_BONUS line, if any
  skill_bonus                     NUMERIC(12,2) NOT NULL DEFAULT 0,  -- snapshot of active SKILL_BONUS line, if any
  daily_rate                      NUMERIC(12,2), -- app-computed: (basic_wage_monthly + position_bonus + skill_bonus) / working_days_in_month
  amount                          NUMERIC(12,2), -- app-computed: LEAST(daily_rate * days_present, (basic_wage_monthly + position_bonus + skill_bonus) * 0.5)
  prior_period_adjustment         NUMERIC(12,2) NOT NULL DEFAULT 0,  -- signed manual carry-over correction from prior payroll
  prior_period_adjustment_reason  TEXT,          -- required when prior_period_adjustment <> 0
  net_amount                      NUMERIC(12,2), -- app-computed: amount + prior_period_adjustment; recovered as pay_lines.advance_deduction
  bank_name                       VARCHAR(80),
  account_no_masked               VARCHAR(20),
  disbursement_status             VARCHAR(20)   DEFAULT 'PENDING',
  calculated_at                   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                       UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (pay_run_id, employee_id)
);

CREATE INDEX idx_payadvance_run      ON pay_advances(pay_run_id);
CREATE INDEX idx_payadvance_employee ON pay_advances(employee_id, pay_run_id);
```

### 3.5 Payslip Archive: `payslips`

```sql
CREATE TABLE payslips (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  pay_line_id     UUID         NOT NULL REFERENCES pay_lines(id),
  employee_id     UUID         NOT NULL REFERENCES employees(id),
  pay_period      VARCHAR(7)   NOT NULL,
  pdf_url         TEXT,                   -- encrypted blob reference
  pdf_hash        VARCHAR(64),            -- integrity check
  generated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  is_published    BOOLEAN      NOT NULL DEFAULT FALSE,
  published_at    TIMESTAMPTZ,
  tenant_id       UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_payslip_employee ON payslips(employee_id, pay_period DESC);
```

### 3.6 Salary Tax Setting: `salary_tax_setting`

Tenant-wide progressive tax-bracket schedule (Cambodia Tax on Salary), one row per bracket — the bracket that applies to a given taxable-pay amount is the row with the highest `start_amount` that is `<=` that amount. `start_amount`/`deduction_allowance` are Riel-denominated regardless of what currency payroll runs in; a single formula (`amount × rate − deduction_allowance`) reproduces the same result as summing tax owed bracket-by-bracket. Feeds `pay_lines.salary_tax_rate`/`salary_tax` via `pay_runs.exchange_rate_for_salary_tax` (§3.1) for the USD↔Riel conversion — this is the Cambodia-side equivalent of the Indonesia PPh21 TER method described in §5.

```sql
CREATE TABLE salary_tax_setting (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID          NOT NULL REFERENCES tenants(id),
  start_amount        NUMERIC(14,2) NOT NULL,  -- Riel, taxable-pay threshold this bracket begins applying at
  rate_by_percentage  NUMERIC(5,2)  NOT NULL,  -- percentage points, e.g. 5.00 = 5%, divided by 100 when applied
  deduction_allowance NUMERIC(14,2) NOT NULL,  -- Riel, quick-deduction constant subtracted after applying rate_by_percentage
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by          UUID          REFERENCES users(id),
  updated_at          TIMESTAMPTZ,
  updated_by          UUID          REFERENCES users(id),
  UNIQUE (tenant_id, start_amount)
);

CREATE INDEX idx_salarytaxsetting_bracket ON salary_tax_setting(tenant_id, start_amount DESC);
```

---

#### OT Settlement

### 3.7 OT Settlement Runs: `ot_settlement_runs`

Header/batch for the off-cycle excess-OT payout — the weekly/half-month settlement of `attendance_records.ot_hour_part2` (excess beyond the legal daily cap), `ot_hours_dayoff` (weekly rest day, e.g. Sunday), and `ot_hours_holiday` (public holiday), fully decoupled from `pay_runs`. A tenant opens a run on whatever cadence it actually pays OT on; nothing here assumes a fixed interval. Single L1 (HR_ADMIN) sign-off rather than `pay_runs`' 3-level chain, but the same post-approval governance shape: `revoked_*` reopens an `APPROVED` batch to `DRAFT`, never from `DISBURSED`; `voided_*` cancels it outright.

```sql
CREATE TABLE ot_settlement_runs (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start     DATE          NOT NULL,
  period_end       DATE          NOT NULL,
  run_date         DATE          NOT NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'DRAFT'
                   CHECK (status IN ('DRAFT','CALCULATED','PENDING_APPROVAL','APPROVED','DISBURSED','VOIDED')),
  total_employees  INTEGER       NOT NULL DEFAULT 0,
  total_amount     NUMERIC(16,2) NOT NULL DEFAULT 0,  -- SUM(ot_settlements.amount) for the run
  approved_by      UUID          REFERENCES users(id),  -- single L1 (HR_ADMIN) sign-off
  approved_at      TIMESTAMPTZ,
  rejected_by      UUID          REFERENCES users(id),
  rejected_at      TIMESTAMPTZ,
  rejection_reason TEXT,
  revoked_by       UUID          REFERENCES users(id),
  revoked_at       TIMESTAMPTZ,
  revoke_reason    TEXT,
  voided_by        UUID          REFERENCES users(id),
  voided_at        TIMESTAMPTZ,
  void_reason      TEXT,
  disbursed_at     TIMESTAMPTZ,
  disbursement_ref VARCHAR(80),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by       UUID          NOT NULL REFERENCES users(id),
  tenant_id        UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (tenant_id, period_start, period_end)
);

CREATE INDEX idx_otsettlementrun_period ON ot_settlement_runs(tenant_id, period_start);
CREATE INDEX idx_otsettlementrun_status ON ot_settlement_runs(status);
```

### 3.8 OT Settlements: `ot_settlements`

Per-employee summary for an `ot_settlement_runs` batch — same narrow-table rationale as `pay_advances` (§3.4). `pay_from`/`pay_to` is this employee's actual settled range — `MIN`/`MAX(attendance_date)` among their `ot_settlement_lines` rows; before writing a new settlement, the app checks that range against every other `ot_settlements` row for the same employee and rejects an overlap. `amount` is app-maintained (`SUM(ot_settlement_lines.amount)`), not `GENERATED`, since Postgres can't aggregate child rows into a column. Not recovered against a later `REGULAR` line — once a day's OT is paid here, `*_settled_pay_line_id` stamps on `attendance_records` exclude it from that run's own OT aggregation going forward.

```sql
CREATE TABLE ot_settlements (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  ot_settlement_run_id  UUID          NOT NULL REFERENCES ot_settlement_runs(id),
  employee_id           UUID          NOT NULL REFERENCES employees(id),
  emp_code              VARCHAR(30),  -- snapshot of employees.emp_code at calc time, display-only
  line                  VARCHAR(10),  -- snapshot of production_lines.code via position_history effective as of pay_from
  pay_from              DATE,
  pay_to                DATE,
  amount                NUMERIC(12,2) NOT NULL DEFAULT 0,  -- app-maintained SUM(ot_settlement_lines.amount)
  bank_name             VARCHAR(80),
  account_no_masked     VARCHAR(20),
  disbursement_status   VARCHAR(20)   DEFAULT 'PENDING',
  calculated_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id             UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (ot_settlement_run_id, employee_id)
);

CREATE INDEX idx_otsettlement_run      ON ot_settlements(ot_settlement_run_id);
CREATE INDEX idx_otsettlement_employee ON ot_settlements(employee_id, ot_settlement_run_id);
CREATE INDEX idx_otsettlement_payrange ON ot_settlements(employee_id, pay_from, pay_to);
```

### 3.9 OT Settlement Lines: `ot_settlement_lines`

One row per attendance day within an `ot_settlement_runs` batch's period — the line-item behind `ot_settlements.amount`. No FK to `attendance_records`; only plain values snapshotted at calc time (`attendance_date`, hours), keeping MOD-04 decoupled from MOD-03's internal id scheme. `ot_hour_part2`, `ot_hours_dayoff`, and `ot_hours_holiday` are three independent pay components on the same line — in practice mutually exclusive per day. Cambodia pays rest-day and public-holiday OT as flat multipliers of the hourly rate (200% / 100%), so `ot_dayoff_pay`/`ot_holiday_pay` are simple `GENERATED` columns; `ot_part2_pay` is app-computed tiered OT (§5), simpler math than the full weekday tiering this table's `hourly_rate` otherwise carries. `basic_wage_monthly` is snapshotted from `position_history` as of this row's own `attendance_date`, not the date the settlement batch actually runs.

```sql
CREATE TABLE ot_settlement_lines (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  ot_settlement_id    UUID          NOT NULL REFERENCES ot_settlements(id),
  attendance_date     DATE          NOT NULL,  -- source day, plain value read from attendance_records, no FK
  ot_hour_part2       NUMERIC(5,2)  NOT NULL DEFAULT 0,  -- snapshot of attendance_records.ot_hour_part2
  ot_hours_dayoff     NUMERIC(5,2)  NOT NULL DEFAULT 0,  -- snapshot of attendance_records.ot_hours_dayoff (weekly rest day)
  ot_hours_holiday    NUMERIC(5,2)  NOT NULL DEFAULT 0,  -- snapshot of attendance_records.ot_hours_holiday (public holiday)
  basic_wage_monthly  NUMERIC(12,2) NOT NULL,  -- snapshot from position_history as of attendance_date (overtime_basic_wage_monthly if set, else basic_wage_monthly)
  hourly_rate         NUMERIC(12,2) GENERATED ALWAYS AS (basic_wage_monthly / 173) STORED,
  ot_part2_pay        NUMERIC(12,2) NOT NULL DEFAULT 0,  -- app-computed from ot_hour_part2 and hourly_rate, see §5 "OT weekday" tiering
  ot_dayoff_pay       NUMERIC(12,2) GENERATED ALWAYS AS (ot_hours_dayoff * (basic_wage_monthly / 173) * 2.0) STORED,
  ot_holiday_pay      NUMERIC(12,2) GENERATED ALWAYS AS (ot_hours_holiday * (basic_wage_monthly / 173) * 1.0) STORED,
  meal_allowance      NUMERIC(12,2) NOT NULL DEFAULT 0,  -- OT-session meal allowance, same MEAL_ALLOWANCE/OT_MEAL_ALLOWANCE formula as §3.12
  amount              NUMERIC(12,2) GENERATED ALWAYS AS
                      (ot_part2_pay + (ot_hours_dayoff * (basic_wage_monthly / 173) * 2.0)
                       + (ot_hours_holiday * (basic_wage_monthly / 173) * 1.0) + meal_allowance) STORED,
  calculated_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id           UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (ot_settlement_id, attendance_date)
);

CREATE INDEX idx_otsettlementline_settlement ON ot_settlement_lines(ot_settlement_id);
CREATE INDEX idx_otsettlementline_date       ON ot_settlement_lines(attendance_date);
```

---

#### Meal Allowance Settlement

### 3.10 Meal Allowance Settlement Runs: `meal_allowance_settlement_runs`

Header/batch for the off-cycle meal allowance payout — structurally identical to `ot_settlement_runs` (§3.7), same cadence flexibility (weekly for some factories, every 15/16 days for others) and same post-approval governance shape.

```sql
CREATE TABLE meal_allowance_settlement_runs (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start     DATE          NOT NULL,
  period_end       DATE          NOT NULL,
  run_date         DATE          NOT NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'DRAFT'
                   CHECK (status IN ('DRAFT','CALCULATED','PENDING_APPROVAL','APPROVED','DISBURSED','VOIDED')),
  total_employees  INTEGER       NOT NULL DEFAULT 0,
  total_amount     NUMERIC(16,2) NOT NULL DEFAULT 0,  -- SUM(meal_allowance_settlements.amount) for the run
  approved_by      UUID          REFERENCES users(id),
  approved_at      TIMESTAMPTZ,
  rejected_by      UUID          REFERENCES users(id),
  rejected_at      TIMESTAMPTZ,
  rejection_reason TEXT,
  revoked_by       UUID          REFERENCES users(id),
  revoked_at       TIMESTAMPTZ,
  revoke_reason    TEXT,
  voided_by        UUID          REFERENCES users(id),
  voided_at        TIMESTAMPTZ,
  void_reason      TEXT,
  disbursed_at     TIMESTAMPTZ,
  disbursement_ref VARCHAR(80),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by       UUID          NOT NULL REFERENCES users(id),
  tenant_id        UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (tenant_id, period_start, period_end)
);

CREATE INDEX idx_mealsettlementrun_period ON meal_allowance_settlement_runs(tenant_id, period_start);
CREATE INDEX idx_mealsettlementrun_status ON meal_allowance_settlement_runs(status);
```

### 3.11 Meal Allowance Settlements: `meal_allowance_settlements`

Per-employee summary for a `meal_allowance_settlement_runs` batch — same narrow-table rationale, same overlap-checked `pay_from`/`pay_to`, and same app-maintained (not `GENERATED`) `amount` as `ot_settlements` (§3.8). Unlike `pay_advances`, this amount is never recovered against a later `REGULAR` line — it is a separate benefit paid in full through its own channel. `amount` is not a flat rate — meal entitlement varies by what kind of hours were worked that day, so the real calculation happens per day in `meal_allowance_settlement_lines` (§3.12) and rolls up here.

```sql
CREATE TABLE meal_allowance_settlements (
  id                                 UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_allowance_settlement_run_id   UUID          NOT NULL REFERENCES meal_allowance_settlement_runs(id),
  employee_id                        UUID          NOT NULL REFERENCES employees(id),
  emp_code                           VARCHAR(30),  -- snapshot at calc time, display-only
  line                               VARCHAR(10),  -- snapshot of production_lines.code via position_history effective as of pay_from
  pay_from                           DATE,
  pay_to                             DATE,
  amount                             NUMERIC(12,2) NOT NULL DEFAULT 0,  -- app-maintained SUM(meal_allowance_settlement_lines.amount)
  bank_name                          VARCHAR(80),
  account_no_masked                  VARCHAR(20),
  disbursement_status                VARCHAR(20)   DEFAULT 'PENDING',
  calculated_at                      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                          UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (meal_allowance_settlement_run_id, employee_id)
);

CREATE INDEX idx_mealsettlement_run      ON meal_allowance_settlements(meal_allowance_settlement_run_id);
CREATE INDEX idx_mealsettlement_employee ON meal_allowance_settlements(employee_id, meal_allowance_settlement_run_id);
CREATE INDEX idx_mealsettlement_payrange ON meal_allowance_settlements(employee_id, pay_from, pay_to);
```

### 3.12 Meal Allowance Settlement Lines: `meal_allowance_settlement_lines`

One row per attendance day within a `meal_allowance_settlement_runs` batch's period — the line-item behind `meal_allowance_settlements.amount`, snapshotted at calc time since attendance can be corrected after a settlement already paid out. `attendance_record_id` (unique) both pins this row to the exact source day and is the dedup mechanism — a given day can be settled at most once, ever, across every batch. The five hour buckets (`normal_hours`, `ot_hour_part1`, `ot_hour_part2`, `ot_hours_dayoff`, `ot_hours_holiday`) mirror where the source attendance data lives. `lunch_allowance`/`over_time_meal` are app-computed against that tenant's `MEAL_ALLOWANCE`/`OT_MEAL_ALLOWANCE` `tbl_payment_setting.formula`, and `amount = lunch_allowance + over_time_meal` — the two pay components this table combines. `lunch_allowance_formula_version`/`ot_meal_formula_version` snapshot which formula version ran, same reproducibility reasoning as `pay_line_detail.formula_version_used` (§3.3).

```sql
CREATE TABLE meal_allowance_settlement_lines (
  id                               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_allowance_settlement_id     UUID          NOT NULL REFERENCES meal_allowance_settlements(id),
  attendance_record_id             UUID          NOT NULL REFERENCES attendance_records(id),  -- source day
  attendance_date                  DATE          NOT NULL,  -- denormalized from attendance_records.attendance_date
  normal_hours                     NUMERIC(5,2)  NOT NULL DEFAULT 0,  -- that day's regular hours, from attendance_segments
  ot_hour_part1                    NUMERIC(4,2)  NOT NULL DEFAULT 0,  -- snapshot of attendance_records.ot_hour_part1, legal daily OT (<=2h)
  ot_hour_part2                    NUMERIC(5,2)  NOT NULL DEFAULT 0,  -- snapshot of attendance_records.ot_hour_part2, OT beyond legal cap
  ot_hours_dayoff                  NUMERIC(5,2)  NOT NULL DEFAULT 0,  -- snapshot of attendance_records.ot_hours_dayoff (weekly rest day)
  ot_hours_holiday                 NUMERIC(5,2)  NOT NULL DEFAULT 0,  -- snapshot of attendance_records.ot_hours_holiday (public holiday)
  standard_hours_per_day           NUMERIC(4,2), -- snapshot of tbl_shift.working_hour_per_day at calc time
  lunch_allowance_base             NUMERIC(12,2) NOT NULL DEFAULT 0,  -- snapshot of active MEAL_ALLOWANCE value; 0 if lunch stays in the REGULAR run
  lunch_allowance_formula_version  SMALLINT,     -- nullable, snapshot of tbl_payment_setting.formula_version for MEAL_ALLOWANCE
  ot_meal_base                     NUMERIC(12,2) NOT NULL DEFAULT 0,  -- snapshot of active OT_MEAL_ALLOWANCE value
  ot_meal_formula_version          SMALLINT,     -- nullable, same pattern for OT_MEAL_ALLOWANCE
  lunch_allowance                  NUMERIC(12,2) NOT NULL DEFAULT 0,  -- app-computed against MEAL_ALLOWANCE formula/base
  over_time_meal                   NUMERIC(12,2) NOT NULL DEFAULT 0,  -- app-computed against OT_MEAL_ALLOWANCE formula/base
  amount                           NUMERIC(12,2) GENERATED ALWAYS AS (lunch_allowance + over_time_meal) STORED,
  calculated_at                    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                        UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (attendance_record_id)
);

CREATE INDEX idx_mealsettlementline_settlement ON meal_allowance_settlement_lines(meal_allowance_settlement_id);
CREATE INDEX idx_mealsettlementline_date        ON meal_allowance_settlement_lines(attendance_date);
```

---

#### Annual Leave Payment

### 3.13 Annual Leave Payment Setting: `annual_leave_payment_setting`

One row per tenant — the container for how a tenant pays annual leave: the out-of-cycle payout policy (`policy_type` — when/whether it happens) plus three independent rate rules (which wage figure to use), one per scenario: `payout_rate_basis` for the out-of-cycle payout `policy_type` triggers, `used_leave_rate_basis` for a day of leave actually taken inside the `REGULAR` run, and `termination_rate_basis` for unused leave paid at termination. Each rate rule takes one of `BASIC_WAGE` (flat `basic_wage_monthly`), `AVERAGE_SEVERANCE_BASE` (average of `contract_severance_settlement_lines.base_amount`, §3.25), or `AVERAGE_12M_PAYROLL` (average of `pay_lines.gross_pay` across the trailing 12 months, optionally folding in meal allowance/contract severance/maternity payment via the three `avg12m_include_*` toggles below). `policy_type = WITH_CONTRACT_SEVERANCE` routes payment through `contract_severance_settlement_lines.annual_leave_payment_amount` instead of this flow's own settlement tables; `ANIVERSARY`/`FIXED_MONTH` use the dedicated settlement flow in §3.15–§3.17; `NONE` (default) pays no separate payout.

```sql
CREATE TABLE annual_leave_payment_setting (
  tenant_id                          UUID          PRIMARY KEY REFERENCES tenants(id),
  policy_type                        VARCHAR(20)   NOT NULL DEFAULT 'NONE'
                                      CHECK (policy_type IN ('NONE','WITH_CONTRACT_SEVERANCE','ANNIVERSARY','FIXED_MONTH')),
  fixed_month                        SMALLINT,     -- 1-12, required when policy_type = FIXED_MONTH
  anniversary_interval_months        SMALLINT      DEFAULT 12,  -- required when policy_type = ANNIVERSARY
  payout_rate_basis                  VARCHAR(25)   CHECK (payout_rate_basis IN ('BASIC_WAGE','AVERAGE_SEVERANCE_BASE','AVERAGE_12M_PAYROLL')),
  used_leave_rate_basis              VARCHAR(25)   CHECK (used_leave_rate_basis IN ('BASIC_WAGE','AVERAGE_SEVERANCE_BASE','AVERAGE_12M_PAYROLL')),
  termination_rate_basis             VARCHAR(25)   CHECK (termination_rate_basis IN ('BASIC_WAGE','AVERAGE_SEVERANCE_BASE','AVERAGE_12M_PAYROLL')),
  avg12m_include_meal_allowance      BOOLEAN       NOT NULL DEFAULT FALSE,
  avg12m_include_contract_severance  BOOLEAN       NOT NULL DEFAULT FALSE,
  avg12m_include_maternity_payment   BOOLEAN       NOT NULL DEFAULT FALSE,
  updated_at                         TIMESTAMPTZ,
  updated_by                         UUID          REFERENCES users(id)
);
```

### 3.14 Annual Leave Entitlement Setting: `annual_leave_entitle_setting`

Multiple rows per tenant — a seniority-tiered annual leave entitlement schedule, one row per tier. The tier that applies to an employee at accrual time is the row with the highest `start_year` that is `<=` that employee's completed years of service (from `employees.join_date`). `annual_leave_amount_per_year` is the annual total, divided by 12 for the monthly accrual increment. Statutory default seed: `start_year = 0`, `annual_leave_amount_per_year = 18` (Cambodia Labor Law Art. 166).

```sql
CREATE TABLE annual_leave_entitle_setting (
  id                            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                     UUID          NOT NULL REFERENCES tenants(id),
  start_year                    SMALLINT      NOT NULL,  -- completed years of service this tier begins applying at
  annual_leave_amount_per_year  NUMERIC(5,1)  NOT NULL,  -- annual (not monthly) entitlement days at this tier
  created_at                    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                    UUID          REFERENCES users(id),
  updated_at                    TIMESTAMPTZ,
  updated_by                    UUID          REFERENCES users(id),
  UNIQUE (tenant_id, start_year)
);

CREATE INDEX idx_annualleaveentitle_tier ON annual_leave_entitle_setting(tenant_id, start_year DESC);
```

### 3.15 Annual Leave Settlement Runs: `annual_leave_settlement_runs`

Header/batch for the out-of-cycle annual leave payout that `annual_leave_payment_setting.policy_type = ANNIVERSARY`/`FIXED_MONTH` triggers (§3.13). `period_start`/`period_end` mean something different per policy: for `ANNIVERSARY`, the window of employee work-anniversaries this run is settling; for `FIXED_MONTH`, effectively the whole `fixed_month`. Same structural shape and post-approval governance as `ot_settlement_runs` (§3.7).

```sql
CREATE TABLE annual_leave_settlement_runs (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start     DATE          NOT NULL,
  period_end       DATE          NOT NULL,
  run_date         DATE          NOT NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'DRAFT'
                   CHECK (status IN ('DRAFT','CALCULATED','PENDING_APPROVAL','APPROVED','DISBURSED','VOIDED')),
  total_employees  INTEGER       NOT NULL DEFAULT 0,
  total_amount     NUMERIC(16,2) NOT NULL DEFAULT 0,  -- SUM(annual_leave_settlements.amount) for the run
  approved_by      UUID          REFERENCES users(id),
  approved_at      TIMESTAMPTZ,
  rejected_by      UUID          REFERENCES users(id),
  rejected_at      TIMESTAMPTZ,
  rejection_reason TEXT,
  revoked_by       UUID          REFERENCES users(id),
  revoked_at       TIMESTAMPTZ,
  revoke_reason    TEXT,
  voided_by        UUID          REFERENCES users(id),
  voided_at        TIMESTAMPTZ,
  void_reason      TEXT,
  disbursed_at     TIMESTAMPTZ,
  disbursement_ref VARCHAR(80),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by       UUID          NOT NULL REFERENCES users(id),
  tenant_id        UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (tenant_id, period_start, period_end)
);

CREATE INDEX idx_annualleaverun_period ON annual_leave_settlement_runs(tenant_id, period_start);
CREATE INDEX idx_annualleaverun_status ON annual_leave_settlement_runs(status);
```

### 3.16 Annual Leave Settlements: `annual_leave_settlements`

Per-employee summary for an `annual_leave_settlement_runs` batch — same narrow-table/paper-trail shape as `ot_settlements` (§3.8). `rate_basis_used` snapshots which of `annual_leave_payment_setting.payout_rate_basis`'s three values applied at calc time; `rate_amount` is the resolved wage figure it produced, app-computed once and written here so this row stays self-contained even if its `annual_leave_settlement_lines` children (§3.17) are absent (as they are for the `BASIC_WAGE`/`AVERAGE_SEVERANCE_BASE` bases) or later change. `total_annual_leave`/`used_annual_leave` snapshot the employee's leave balance at calc time; `leave_days_paid` and `amount` are `GENERATED` from them.

```sql
CREATE TABLE annual_leave_settlements (
  id                              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  annual_leave_settlement_run_id  UUID          NOT NULL REFERENCES annual_leave_settlement_runs(id),
  employee_id                     UUID          NOT NULL REFERENCES employees(id),
  emp_code                        VARCHAR(30),  -- snapshot at calc time, display-only
  line                            VARCHAR(10),  -- snapshot of production_lines.code at calc time
  rate_basis_used                 VARCHAR(25)   CHECK (rate_basis_used IN ('BASIC_WAGE','AVERAGE_SEVERANCE_BASE','AVERAGE_12M_PAYROLL')),
  rate_amount                     NUMERIC(12,2), -- resolved wage figure rate_basis_used produced, app-computed
  total_annual_leave              NUMERIC(5,1),  -- snapshot of LEAVE_BALANCES.total_available at calc time
  used_annual_leave               NUMERIC(5,1),  -- snapshot of LEAVE_BALANCES.days_used at calc time
  leave_days_paid                 NUMERIC(5,1)  GENERATED ALWAYS AS (total_annual_leave - used_annual_leave) STORED,
  amount                          NUMERIC(12,2) GENERATED ALWAYS AS (rate_amount * (total_annual_leave - used_annual_leave)) STORED,
  bank_name                       VARCHAR(80),
  account_no_masked               VARCHAR(20),
  disbursement_status             VARCHAR(20)   DEFAULT 'PENDING',
  calculated_at                   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                       UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (annual_leave_settlement_run_id, employee_id)
);

CREATE INDEX idx_annualleavesettlement_run      ON annual_leave_settlements(annual_leave_settlement_run_id);
CREATE INDEX idx_annualleavesettlement_employee ON annual_leave_settlements(employee_id, annual_leave_settlement_run_id);
```

### 3.17 Annual Leave Settlement Lines: `annual_leave_settlement_lines`

The "trailing 12 months of salary" evidence behind an `AVERAGE_12M_PAYROLL` settlement — one row per trailing calendar month, existing only when the parent's `rate_basis_used = AVERAGE_12M_PAYROLL`. Unlike `ot_settlement_lines`, these lines carry no cross-run dedup constraint — the same calendar month legitimately appears in multiple different settlements' trailing-12-month windows without any double-payment risk, since nothing here pays out on its own; only `UNIQUE (annual_leave_settlement_id, salary_month)` stops one settlement from listing the same month twice. `meal_allowance_amount`/`contract_severance_amount`/`maternity_payment_amount` are populated only when the matching `annual_leave_payment_setting.avg12m_include_*` toggle is true.

```sql
CREATE TABLE annual_leave_settlement_lines (
  id                          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  annual_leave_settlement_id  UUID          NOT NULL REFERENCES annual_leave_settlements(id),
  salary_month                VARCHAR(7)    NOT NULL,  -- YYYY-MM, one of the trailing 12 calendar months this average covers
  payroll_amount           NUMERIC(12,2) NOT NULL DEFAULT 0,  -- that month's pay_lines.gross_pay
  meal_allowance_amount    NUMERIC(12,2) NOT NULL DEFAULT 0,  -- only when avg12m_include_meal_allowance = true
  contract_severance_amount NUMERIC(12,2) NOT NULL DEFAULT 0, -- only when avg12m_include_contract_severance = true
  maternity_payment_amount NUMERIC(12,2) NOT NULL DEFAULT 0,  -- only when avg12m_include_maternity_payment = true
  base_amount              NUMERIC(12,2) GENERATED ALWAYS AS
                            (payroll_amount + meal_allowance_amount + contract_severance_amount + maternity_payment_amount) STORED,
  calculated_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                 UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (annual_leave_settlement_id, salary_month)
);

CREATE INDEX idx_annualleaveline_settlement ON annual_leave_settlement_lines(annual_leave_settlement_id);
```

---

#### Maternity Leave Payment

### 3.18 Maternity Leave Payment Setting: `maternity_leave_payment_setting`

One row per tenant — the policy/rate container for Cambodia's statutory maternity leave payment, same shape as `annual_leave_payment_setting` (§3.13). `is_separated = true` routes payment through this flow's own settlement tables (§3.19–§3.21) rather than the `REGULAR` run. `min_seniority_years` (default 1.0) is the statutory eligibility floor. Only one calculation basis exists here (unlike annual leave's three): the average of the trailing 12 months' payroll, same `avg12m_include_*` toggles as `annual_leave_payment_setting` plus a fourth, `avg12m_include_annual_leave_payment`, unique to this table. `payment_multiplier` defaults to 1.5 (Cambodia's statutory 3 months of maternity leave at 50% of average wage), applied as a flat multiplier of the average, not per-day proration.

```sql
CREATE TABLE maternity_leave_payment_setting (
  tenant_id                          UUID          PRIMARY KEY REFERENCES tenants(id),
  is_separated                       BOOLEAN       NOT NULL DEFAULT FALSE,  -- "Maternity Leave Payment Separation"
  min_seniority_years                NUMERIC(4,1)  NOT NULL DEFAULT 1.0,    -- statutory eligibility floor
  payment_multiplier                 NUMERIC(4,2)  NOT NULL DEFAULT 1.5,    -- statutory 3 months x 50% of average wage
  avg12m_include_meal_allowance      BOOLEAN       NOT NULL DEFAULT FALSE,
  avg12m_include_contract_severance  BOOLEAN       NOT NULL DEFAULT FALSE,
  avg12m_include_annual_leave_payment BOOLEAN      NOT NULL DEFAULT FALSE,
  updated_at                         TIMESTAMPTZ,
  updated_by                         UUID          REFERENCES users(id)
);
```

### 3.19 Maternity Leave Settlement Runs: `maternity_leave_settlement_runs`

Header/batch for the out-of-cycle maternity leave payout `maternity_leave_payment_setting.is_separated = true` triggers. Unlike every other `*_settlement_runs` table in this module, this one is **event-driven**, off an approved `leave_requests` row resolving to `MATERNITY`, not cadence-based — a tenant opens a run whenever it has maternity leaves to settle. `period_start`/`period_end` bound which leave requests (by `date_from`) this run may claim. Same post-approval governance shape as `ot_settlement_runs` (§3.7).

```sql
CREATE TABLE maternity_leave_settlement_runs (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start     DATE          NOT NULL,
  period_end       DATE          NOT NULL,
  run_date         DATE          NOT NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'DRAFT'
                   CHECK (status IN ('DRAFT','CALCULATED','PENDING_APPROVAL','APPROVED','DISBURSED','VOIDED')),
  total_employees  INTEGER       NOT NULL DEFAULT 0,
  total_amount     NUMERIC(16,2) NOT NULL DEFAULT 0,  -- SUM(maternity_leave_settlements.amount) for the run
  approved_by      UUID          REFERENCES users(id),
  approved_at      TIMESTAMPTZ,
  rejected_by      UUID          REFERENCES users(id),
  rejected_at      TIMESTAMPTZ,
  rejection_reason TEXT,
  revoked_by       UUID          REFERENCES users(id),
  revoked_at       TIMESTAMPTZ,
  revoke_reason    TEXT,
  voided_by        UUID          REFERENCES users(id),
  voided_at        TIMESTAMPTZ,
  void_reason      TEXT,
  disbursed_at     TIMESTAMPTZ,
  disbursement_ref VARCHAR(80),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by       UUID          NOT NULL REFERENCES users(id),
  tenant_id        UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (tenant_id, period_start, period_end)
);

CREATE INDEX idx_maternityrun_period ON maternity_leave_settlement_runs(tenant_id, period_start);
CREATE INDEX idx_maternityrun_status ON maternity_leave_settlement_runs(status);
```

### 3.20 Maternity Leave Settlements: `maternity_leave_settlements`

Per-employee summary for a `maternity_leave_settlement_runs` batch. `leave_request_id` pins this settlement to one specific `leave_requests` row rather than just the employee — an employee can have more than one maternity leave over a career, each its own entitlement, never a running total. `seniority_years_at_leave` snapshots the eligibility check against `maternity_leave_payment_setting.min_seniority_years` at calc time, an audit trail even if the config's threshold later changes. `rate_amount` is `AVG(maternity_leave_settlement_lines.base_amount)` across the trailing 12 months, app-computed once; `payment_multiplier` snapshots the config value; `amount` is `GENERATED` as their product — a flat multiplier, not prorated by `leave_days_paid` (recorded for evidence only).

```sql
CREATE TABLE maternity_leave_settlements (
  id                                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  maternity_leave_settlement_run_id   UUID          NOT NULL REFERENCES maternity_leave_settlement_runs(id),
  employee_id                         UUID          NOT NULL REFERENCES employees(id),
  leave_request_id                    UUID          NOT NULL REFERENCES leave_requests(id),  -- the specific maternity leave instance
  emp_code                            VARCHAR(30),  -- snapshot at calc time, display-only
  line                                VARCHAR(10),  -- snapshot of production_lines.code as of leave_requests.date_from
  seniority_years_at_leave            NUMERIC(4,1), -- tenure at leave_requests.date_from, checked against min_seniority_years
  rate_amount                         NUMERIC(12,2), -- AVG(maternity_leave_settlement_lines.base_amount) across trailing 12 months
  payment_multiplier                  NUMERIC(4,2),  -- snapshot of maternity_leave_payment_setting.payment_multiplier (default 1.5)
  leave_days_paid                     NUMERIC(5,1),  -- from leave_requests.date_from-date_to, record-keeping only, not an input to amount
  amount                              NUMERIC(12,2) GENERATED ALWAYS AS (rate_amount * payment_multiplier) STORED,
  bank_name                           VARCHAR(80),
  account_no_masked                   VARCHAR(20),
  disbursement_status                 VARCHAR(20)   DEFAULT 'PENDING',
  calculated_at                       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                           UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (maternity_leave_settlement_run_id, leave_request_id)
);

CREATE INDEX idx_maternitysettlement_run      ON maternity_leave_settlements(maternity_leave_settlement_run_id);
CREATE INDEX idx_maternitysettlement_employee ON maternity_leave_settlements(employee_id, maternity_leave_settlement_run_id);
CREATE INDEX idx_maternitysettlement_request  ON maternity_leave_settlements(leave_request_id);
```

### 3.21 Maternity Leave Settlement Lines: `maternity_leave_settlement_lines`

The "trailing 12 months of salary" evidence behind a maternity settlement's `rate_amount` — same purpose and no-cross-settlement-dedup reasoning as `annual_leave_settlement_lines` (§3.17). Unlike that table, there is no `BASIC_WAGE`/`AVERAGE_SEVERANCE_BASE` alternative that skips this table entirely — every `maternity_leave_settlements` row has (up to) 12 of these rows, since the average is the only calculation this flow has. `annual_leave_payment_amount` is a real, sourceable component here — that month's `annual_leave_settlements.amount` attributable to this employee, when `avg12m_include_annual_leave_payment = true`.

```sql
CREATE TABLE maternity_leave_settlement_lines (
  id                              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  maternity_leave_settlement_id   UUID          NOT NULL REFERENCES maternity_leave_settlements(id),
  salary_month                    VARCHAR(7)    NOT NULL,  -- YYYY-MM, one of the trailing 12 calendar months this average covers
  payroll_amount                  NUMERIC(12,2) NOT NULL DEFAULT 0,  -- that month's pay_lines.gross_pay
  meal_allowance_amount           NUMERIC(12,2) NOT NULL DEFAULT 0,  -- only when avg12m_include_meal_allowance = true
  contract_severance_amount       NUMERIC(12,2) NOT NULL DEFAULT 0,  -- only when avg12m_include_contract_severance = true
  annual_leave_payment_amount     NUMERIC(12,2) NOT NULL DEFAULT 0,  -- only when avg12m_include_annual_leave_payment = true
  base_amount                     NUMERIC(12,2) GENERATED ALWAYS AS
                                   (payroll_amount + meal_allowance_amount + contract_severance_amount + annual_leave_payment_amount) STORED,
  calculated_at                   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                       UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (maternity_leave_settlement_id, salary_month)
);

CREATE INDEX idx_maternityline_settlement ON maternity_leave_settlement_lines(maternity_leave_settlement_id);
```

---

#### Contract Severance Indemnity

### 3.22 Contract Severance Setting: `contract_severance_setting`

One row per tenant — the policy container for Cambodia's 5% contract severance indemnity. `is_separate` (default true) makes explicit that the indemnity is a standalone off-cycle payment, paid in lieu of ordinary seniority indemnity rather than on top of it. `probation_severance_enabled`/`contract_severance_enabled` (both default true) gate whether a `contract_severance_runs` batch may open a settlement of `coverage_type = PROBATION`/`CONTRACT` at all for this tenant. `last_salary_included` (default true) controls whether the covered term's final calendar month gets its own settlement line. `include_termination_payment` and the three `separated_*_included` toggles gate the optional components of `contract_severance_settlement_lines.base_amount` (§3.25).

```sql
CREATE TABLE contract_severance_setting (
  tenant_id                                    UUID          PRIMARY KEY REFERENCES tenants(id),
  is_separate                                  BOOLEAN       NOT NULL DEFAULT TRUE,   -- "Contract Severance Payment Separation"
  last_salary_included                         BOOLEAN       NOT NULL DEFAULT TRUE,
  probation_severance_enabled                  BOOLEAN       NOT NULL DEFAULT TRUE,
  contract_severance_enabled                   BOOLEAN       NOT NULL DEFAULT TRUE,
  include_termination_payment                  BOOLEAN       NOT NULL DEFAULT FALSE,
  separated_meal_allowance_included            BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_annual_leave_payment_included      BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_maternity_leave_payment_included   BOOLEAN       NOT NULL DEFAULT TRUE,
  updated_at                                   TIMESTAMPTZ,
  updated_by                                   UUID          REFERENCES users(id)
);
```

### 3.23 Contract Severance Runs: `contract_severance_runs`

Header/batch for the Cambodia contract severance indemnity — a payment equal to a percentage of wages paid (default 5%, `severance_rate` below), in place of ordinary seniority indemnity, owed to workers who don't qualify for the standard UDC seniority track (§3.28–§3.30). `coverage_type` on `contract_severance_settlements` (§3.24) distinguishes FDC-contract coverage from probation coverage. Not tied to a fixed cadence — a tenant typically opens a run at FDC contract expiry/renewal, at end of probation, or periodically; `period_start`/`period_end` bound which calendar months' `contract_severance_settlement_lines` this run may claim. Same post-approval governance shape as `ot_settlement_runs` (§3.7).

```sql
CREATE TABLE contract_severance_runs (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start     DATE          NOT NULL,
  period_end       DATE          NOT NULL,
  run_date         DATE          NOT NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'DRAFT'
                   CHECK (status IN ('DRAFT','CALCULATED','PENDING_APPROVAL','APPROVED','DISBURSED','VOIDED')),
  total_employees  INTEGER       NOT NULL DEFAULT 0,
  total_amount     NUMERIC(16,2) NOT NULL DEFAULT 0,  -- SUM(contract_severance_settlements.amount) for the run
  approved_by      UUID          REFERENCES users(id),
  approved_at      TIMESTAMPTZ,
  rejected_by      UUID          REFERENCES users(id),
  rejected_at      TIMESTAMPTZ,
  rejection_reason TEXT,
  revoked_by       UUID          REFERENCES users(id),
  revoked_at       TIMESTAMPTZ,
  revoke_reason    TEXT,
  voided_by        UUID          REFERENCES users(id),
  voided_at        TIMESTAMPTZ,
  void_reason      TEXT,
  disbursed_at     TIMESTAMPTZ,
  disbursement_ref VARCHAR(80),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by       UUID          NOT NULL REFERENCES users(id),
  tenant_id        UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (tenant_id, period_start, period_end)
);

CREATE INDEX idx_severancerun_period ON contract_severance_runs(tenant_id, period_start);
CREATE INDEX idx_severancerun_status ON contract_severance_runs(status);
```

### 3.24 Contract Severance Settlements: `contract_severance_settlements`

Per-employee summary for a `contract_severance_runs` batch. `coverage_type` says which entitlement this row is: `CONTRACT` (an FDC contract instance, pinned via `employee_contract_id`) or `PROBATION` (keyed off `employees.probation_end_date` alone, `employee_contract_id` NULL). An employee can have multiple FDC contracts via renewals, and each — like each `coverage_type` — is its own entitlement, never merged into a running total. `pay_from`/`pay_to` is the covered month range, overlap-checked the same way as `ot_settlements` (§3.8). `amount` is app-maintained, not `GENERATED`.

```sql
CREATE TABLE contract_severance_settlements (
  id                          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_severance_run_id   UUID          NOT NULL REFERENCES contract_severance_runs(id),
  employee_id                 UUID          NOT NULL REFERENCES employees(id),
  coverage_type               VARCHAR(10)   NOT NULL CHECK (coverage_type IN ('CONTRACT','PROBATION')),
  employee_contract_id        UUID          REFERENCES tbl_employee_contract(id),  -- nullable, NULL when coverage_type = PROBATION
  emp_code                    VARCHAR(30),  -- snapshot at calc time, display-only
  line                        VARCHAR(10),  -- snapshot of production_lines.code as of pay_from
  pay_from                    DATE,
  pay_to                      DATE,
  amount                      NUMERIC(12,2) NOT NULL DEFAULT 0,  -- app-maintained SUM(contract_severance_settlement_lines.amount)
  bank_name                   VARCHAR(80),
  account_no_masked           VARCHAR(20),
  disbursement_status         VARCHAR(20)   DEFAULT 'PENDING',
  calculated_at               TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                   UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (contract_severance_run_id, employee_id, coverage_type)
);

CREATE INDEX idx_severancesettlement_run      ON contract_severance_settlements(contract_severance_run_id);
CREATE INDEX idx_severancesettlement_employee ON contract_severance_settlements(employee_id, contract_severance_run_id);
CREATE INDEX idx_severancesettlement_payrange ON contract_severance_settlements(employee_id, coverage_type, pay_from, pay_to);
```

### 3.25 Contract Severance Settlement Lines: `contract_severance_settlement_lines`

One row per calendar month of the covered term (an FDC contract's span or the employee's probation window) — the line-item behind `contract_severance_settlements.amount`. `base_amount` combines up to five monthly components — `payroll_amount`, `meal_allowance_amount`, `annual_leave_payment_amount`, `maternity_payment_amount`, `termination_payment_amount` — since the indemnity is computed on total wages paid, not basic salary alone; each optional component is gated by its matching `contract_severance_setting` toggle (§3.22). `severance_rate` (default 0.05) is snapshotted per line so a later statutory rate change doesn't retroactively alter an already-calculated line.

```sql
CREATE TABLE contract_severance_settlement_lines (
  id                               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_severance_settlement_id UUID          NOT NULL REFERENCES contract_severance_settlements(id),
  contract_month                   VARCHAR(7)    NOT NULL,  -- YYYY-MM, calendar month within the covered term
  payroll_amount                   NUMERIC(12,2) NOT NULL DEFAULT 0,  -- that month's REGULAR-run pay_lines.gross_pay
  meal_allowance_amount            NUMERIC(12,2) NOT NULL DEFAULT 0,  -- pay_lines.meal_allowance plus out-of-cycle meal allowance if separated_meal_allowance_included
  annual_leave_payment_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,  -- gated by policy_type = WITH_CONTRACT_SEVERANCE and separated_annual_leave_payment_included
  maternity_payment_amount         NUMERIC(12,2) NOT NULL DEFAULT 0,  -- gated by is_separated and separated_maternity_leave_payment_included
  termination_payment_amount       NUMERIC(12,2) NOT NULL DEFAULT 0,  -- that month's FINAL_SETTLEMENT-run pay_lines.gross_pay, gated by include_termination_payment
  base_amount                      NUMERIC(12,2) GENERATED ALWAYS AS
                                    (payroll_amount + meal_allowance_amount + annual_leave_payment_amount
                                     + maternity_payment_amount + termination_payment_amount) STORED,
  severance_rate                   NUMERIC(5,4)  NOT NULL DEFAULT 0.05,  -- snapshotted per line, see note above
  amount                           NUMERIC(12,2) GENERATED ALWAYS AS
                                    ((payroll_amount + meal_allowance_amount + annual_leave_payment_amount
                                      + maternity_payment_amount + termination_payment_amount) * severance_rate) STORED,
  calculated_at                    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                        UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (contract_severance_settlement_id, contract_month)
);

CREATE INDEX idx_severanceline_settlement ON contract_severance_settlement_lines(contract_severance_settlement_id);
CREATE INDEX idx_severanceline_month       ON contract_severance_settlement_lines(contract_month);
```

---

#### Seniority Payment

### 3.26 Seniority Payment Setting: `seniority_payment_setting`

One row per tenant — policy config for `seniority_payment_runs` (Cambodia's semi-annual seniority back-pay for UDC employees, §3.28–§3.30). `seniority_payment_day_per_semester` (default 7.5) is the statutory days' wage paid per semester (15 days/year total). `minimum_working_days_threshold` (default 21) gates `seniority_payments.is_eligible`. `is_separated` (default true) matches the naming of the other flows' equivalent flag, though this flow has never modeled a merged-into-`REGULAR` alternative. The four `separated_*_included` toggles (all default true) gate whether each of `seniority_payment_lines`' optional components populates for a given month.

```sql
CREATE TABLE seniority_payment_setting (
  tenant_id                                          UUID          PRIMARY KEY REFERENCES tenants(id),
  seniority_payment_day_per_semester                 NUMERIC(4,2)  NOT NULL DEFAULT 7.5,
  minimum_working_days_threshold                     SMALLINT      NOT NULL DEFAULT 21,
  is_separated                                       BOOLEAN       NOT NULL DEFAULT TRUE,  -- "Seniority Payment Separation"
  separated_meal_allowance_included                  BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_5_percent_severance_contract_included     BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_annual_leave_payment_included             BOOLEAN       NOT NULL DEFAULT TRUE,
  separated_maternity_leave_payment_included          BOOLEAN       NOT NULL DEFAULT TRUE,
  updated_at                                          TIMESTAMPTZ,
  updated_by                                          UUID          REFERENCES users(id)
);
```

### 3.27 Seniority Bonus Setting: `seniority_bonus_setting`

Multiple rows per tenant — a seniority-tiered monthly bonus schedule, one row per tier, same shape and lookup rule as `annual_leave_entitle_setting` (§3.14): the tier that applies is the row with the highest `seniority_start_year` that is `<=` that employee's completed years of service. Feeds the `SENIORITY_BONUS` line in `tbl_payment_setting` (category `BENEFIT`) as a declarative tier lookup, in place of hand-rolling the seniority ladder as arbitrary formula JS.

```sql
CREATE TABLE seniority_bonus_setting (
  id                       UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                UUID          NOT NULL REFERENCES tenants(id),
  seniority_start_year     SMALLINT      NOT NULL,  -- completed years of service this tier begins applying at
  seniority_bonus_per_month NUMERIC(10,2) NOT NULL, -- flat monthly bonus amount at this tier
  created_at                TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                UUID          REFERENCES users(id),
  updated_at                 TIMESTAMPTZ,
  updated_by                  UUID          REFERENCES users(id),
  UNIQUE (tenant_id, seniority_start_year)
);

CREATE INDEX idx_senioritybonus_tier ON seniority_bonus_setting(tenant_id, seniority_start_year DESC);
```

### 3.28 Seniority Payment Runs: `seniority_payment_runs`

Header/batch for the seniority payment. Two runs a year: `semester = H1` (settled every June, covering January–June) or `H2` (settled every December, covering July–December) — `period_start`/`period_end` are always calendar-exact for the semester, unlike the open-ended windows the other settlement-run tables use, since this cadence is fixed rather than tenant-timed. Same single-L1-approval batch shape and post-approval governance as `contract_severance_runs` (§3.23).

```sql
CREATE TABLE seniority_payment_runs (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  semester         VARCHAR(2)    NOT NULL CHECK (semester IN ('H1','H2')),
  period_start     DATE          NOT NULL,
  period_end       DATE          NOT NULL,
  run_date         DATE          NOT NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'DRAFT'
                   CHECK (status IN ('DRAFT','CALCULATED','PENDING_APPROVAL','APPROVED','DISBURSED','VOIDED')),
  total_employees  INTEGER       NOT NULL DEFAULT 0,
  total_amount     NUMERIC(16,2) NOT NULL DEFAULT 0,  -- SUM(seniority_payments.amount) for the run
  approved_by      UUID          REFERENCES users(id),
  approved_at      TIMESTAMPTZ,
  rejected_by      UUID          REFERENCES users(id),
  rejected_at      TIMESTAMPTZ,
  rejection_reason TEXT,
  revoked_by       UUID          REFERENCES users(id),
  revoked_at       TIMESTAMPTZ,
  revoke_reason    TEXT,
  voided_by        UUID          REFERENCES users(id),
  voided_at        TIMESTAMPTZ,
  void_reason      TEXT,
  disbursed_at     TIMESTAMPTZ,
  disbursement_ref VARCHAR(80),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by       UUID          NOT NULL REFERENCES users(id),
  tenant_id        UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (tenant_id, period_start, period_end)
);

CREATE INDEX idx_seniorityrun_period ON seniority_payment_runs(tenant_id, period_start);
CREATE INDEX idx_seniorityrun_status ON seniority_payment_runs(status);
```

### 3.29 Seniority Payments: `seniority_payments`

Per-employee summary for a `seniority_payment_runs` batch. `employee_contract_id` pins the specific UDC contract this payment is for. `pay_from`/`pay_to` is the actual averaging window used — `GREATEST(employee_contract.contract_from, period_start)` through `period_end`. `working_day_count`/`is_eligible` implement the `minimum_working_days_threshold` gate from `seniority_payment_setting` (§3.26); `seniority_payment_day` is the configured per-semester day count when eligible, else 0 (no proration modeled). `amount` is app-computed from `seniority_payment_day × seniority_payment_rate`, not `GENERATED` — the working-days-per-month divisor isn't captured on this table.

```sql
CREATE TABLE seniority_payments (
  id                        UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  seniority_payment_run_id  UUID          NOT NULL REFERENCES seniority_payment_runs(id),
  employee_id               UUID          NOT NULL REFERENCES employees(id),
  employee_contract_id      UUID          NOT NULL REFERENCES tbl_employee_contract(id),  -- the UDC contract instance
  emp_code                  VARCHAR(30),  -- snapshot at calc time, display-only
  line                      VARCHAR(10),  -- snapshot of production_lines.code as of pay_from
  pay_from                  DATE,
  pay_to                    DATE,
  working_day_count         INTEGER       NOT NULL DEFAULT 0,
  is_eligible               BOOLEAN       NOT NULL DEFAULT FALSE,  -- working_day_count >= minimum_working_days_threshold
  seniority_payment_day     NUMERIC(4,2)  NOT NULL DEFAULT 0,  -- 7.5 when eligible, else 0
  seniority_payment_rate    NUMERIC(12,2) NOT NULL DEFAULT 0,  -- average of seniority_payment_lines.base_amount across the window
  amount                    NUMERIC(12,2) NOT NULL DEFAULT 0,  -- app-computed: seniority_payment_day * seniority_payment_rate / divisor
  bank_name                 VARCHAR(80),
  account_no_masked         VARCHAR(20),
  disbursement_status       VARCHAR(20)   DEFAULT 'PENDING',
  calculated_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                 UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (seniority_payment_run_id, employee_id, employee_contract_id)
);

CREATE INDEX idx_seniority_run      ON seniority_payments(seniority_payment_run_id);
CREATE INDEX idx_seniority_employee ON seniority_payments(employee_id, seniority_payment_run_id);
```

### 3.30 Seniority Payment Lines: `seniority_payment_lines`

One row per calendar month within a `seniority_payments` row's `[pay_from, pay_to]` averaging window — same multi-component `base_amount` buildup as `contract_severance_settlement_lines` (§3.25): the averaging base is total monthly wages, not basic salary alone. `five_percent_severance_contract_amount` reuses that month's `pay_lines.five_percent_severance_contract_amount` — normally 0 for a UDC employee, nonzero only for a month where the employee's contract type wasn't yet UDC. Each of the five components is gated by its matching `seniority_payment_setting.separated_*_included` toggle (§3.26).

```sql
CREATE TABLE seniority_payment_lines (
  id                                       UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  seniority_payment_id                     UUID          NOT NULL REFERENCES seniority_payments(id),
  contract_month                           VARCHAR(7)    NOT NULL,  -- YYYY-MM, calendar month within [pay_from, pay_to]
  salary_amount                            NUMERIC(12,2) NOT NULL DEFAULT 0,  -- that month's REGULAR-run pay_lines.gross_pay
  meal_allowance_amount                    NUMERIC(12,2) NOT NULL DEFAULT 0,  -- that month's pay_lines.meal_allowance
  five_percent_severance_contract_amount   NUMERIC(12,2) NOT NULL DEFAULT 0,  -- that month's pay_lines.five_percent_severance_contract_amount
  annual_leave_payment_amount              NUMERIC(12,2) NOT NULL DEFAULT 0,  -- that month's out-of-cycle annual leave settlement amount
  maternity_leave_payment_amount           NUMERIC(12,2) NOT NULL DEFAULT 0,  -- that month's maternity settlement amount
  base_amount                              NUMERIC(12,2) GENERATED ALWAYS AS
                                            (salary_amount + meal_allowance_amount + five_percent_severance_contract_amount
                                             + annual_leave_payment_amount + maternity_leave_payment_amount) STORED,
  calculated_at                            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id                                UUID          NOT NULL REFERENCES tenants(id),
  UNIQUE (seniority_payment_id, contract_month)
);

CREATE INDEX idx_seniorityline_payment ON seniority_payment_lines(seniority_payment_id);
```

---

## 4. API CONTRACT

### 4.1 Base URL
```
/api/v1/payroll
```

### 4.2 Endpoints

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/pay-runs` | List all pay runs with status | PAYROLL_MGR, HR_ADMIN |
| `POST` | `/pay-runs` | Start a new pay run for a period | PAYROLL_MGR, HR_ADMIN |
| `GET` | `/pay-runs/:id` | Pay run header + summary | PAYROLL_MGR, HR_ADMIN |
| `POST` | `/pay-runs/:id/calculate` | Run/recalculate all pay lines | PAYROLL_MGR, HR_ADMIN |
| `GET` | `/pay-runs/:id/lines` | Employee pay lines for this run | PAYROLL_MGR, HR_ADMIN |
| `PATCH` | `/pay-runs/:id/lines/:empId` | Manual adjustment to a pay line | PAYROLL_MGR (with reason) |
| `POST` | `/pay-runs/:id/generate-payslips` | Generate PDF payslips for all employees | PAYROLL_MGR, HR_ADMIN |
| `POST` | `/pay-runs/:id/submit-l1` | Submit for Level 1 approval (HR Manager) | PAYROLL_MGR |
| `POST` | `/pay-runs/:id/approve-l1` | Level 1 approval | HR_ADMIN |
| `POST` | `/pay-runs/:id/approve-l2` | Level 2 approval (Finance Director) | FINANCE_DIRECTOR |
| `POST` | `/pay-runs/:id/approve-l3` | Level 3 final approval (CEO/Director) | CEO |
| `POST` | `/pay-runs/:id/reject` | Reject at any approval level | HR_ADMIN, FINANCE_DIRECTOR, CEO |
| `POST` | `/pay-runs/:id/disburse` | Mark as disbursed (treasury confirmation) | PAYROLL_MGR |
| `GET` | `/payslips/:employeeId` | Employee's payslip history | PAYROLL_MGR, EMPLOYEE (own) |
| `GET` | `/payslips/:employeeId/:period` | Single payslip detail | PAYROLL_MGR, EMPLOYEE (own) |
| `GET` | `/payslips/:employeeId/:period/pdf` | Download payslip PDF | PAYROLL_MGR, EMPLOYEE (own) |
| `GET` | `/reports/bpjs/:period` | BPJS contribution report | PAYROLL_MGR, HR_ADMIN |
| `GET` | `/reports/pph21/:year` | SPT 1721 data export | PAYROLL_MGR, HR_ADMIN |
| `GET` | `/reports/cost-summary/:period` | Cost per department (for MOD-06) | PAYROLL_MGR, HR_ADMIN |

---

## 5. BUSINESS RULES

### 5.1 Lembur (OT) Calculation — PP 35/2021 Pasal 31

```
Hourly Rate = (1/173) × (Basic Wage + Fixed Allowances)

Weekday OT:
  - First 1 hour:  1.5 × hourly rate
  - Hours 2 – 7:  2.0 × hourly rate per hour

Weekend / Holiday OT (8-hour shift day):
  - Hours 1–8:    2.0 × hourly rate
  - Hour 9:       3.0 × hourly rate
  - Hour 10+:     4.0 × hourly rate
```

### 5.2 PPh21 TER Method (PER-2/PJ/2024)

```
1. Annualize monthly gross: Annual Income = Gross Pay × 12
2. Determine TER Category:
   - TER A: TK/0, TK/1, TK/2, TK/3 (non-kawin tanpa tanggungan)
   - TER B: K/0, K/1, K/2, K/3 (kawin)
   - TER C: Pegawai tidak tetap (tidak berlaku di sini — fixed employees use A/B)
3. Look up effective rate from PMK TER table (Annual Income bracket → rate %)
4. PPh21 Monthly = Gross Pay × TER Rate
5. In December: reconcile to actual annual liability (gross-up if needed)
```

### 5.3 Absent Day Deduction
```
If days_absent > 0:
  Deduction per absent day = Basic Wage / Working Days in Month
  Applied to basic_wage component before BPJS base calculation
```

### 5.4 BPJS Kesehatan Cap
```
BPJS KES base is capped at 12 × UMK Surabaya (updated January each year)
  Employee contribution: 1% of capped base
  Employer contribution: 4% of capped base
```

### 5.5 Approval Workflow
- Pay run must be in `CALCULATED` status to submit for approval
- Level 1 (HR Manager): verifies headcount and anomaly flags
- Level 2 (Finance Director): verifies totals and budget alignment
- Level 3 (CEO): final sign-off — triggers payslip publication and disbursement notification
- Any rejection sends pay run back to `DRAFT` with rejection reason; must recalculate before resubmitting
- After Level 3 approval, payslips become visible to employees in ESS (MOD-07)

### 5.6 Final Settlement (Pesangon) — PP 35/2021
When an `EMPLOYEE_TERMINATED` event is received:
1. System creates a `FINAL_SETTLEMENT` pay run entry
2. Calculates: Uang Pesangon, Uang Penghargaan Masa Kerja, Uang Penggantian Hak
3. These are subject to PPh21 Article 21 final (withholding)
4. Requires separate approval workflow (HR_ADMIN → Finance Director only)

---

## 6. SCREEN WIREFRAMES

### 6.1 Screen: Pay Run Dashboard

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ PAYROLL · PAY RUN DASHBOARD                                    [+ Start New Pay Run]    │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  CURRENT PERIOD · July 2026                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                │
│  │ Employees    │  │ Total Gross  │  │ Total Net    │  │ Status       │                │
│  │     487      │  │ Rp 2,38 M   │  │ Rp 1,97 M   │  │ ● PENDING L2 │                │
│  │ 484 processed│  │              │  │              │  │ Finance Dir. │                │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘                │
│                                                                                          │
│  APPROVAL CHAIN                                                                          │
│  [✓] Step 1: HR Manager (Rina Lestari) — Approved 23 Jul 2026 14:30                    │
│  [●] Step 2: Finance Director (Budi Santoso) — Awaiting approval                       │
│  [ ] Step 3: CEO (Hendra Wijaya) — Pending                                              │
│                          [View Pay Run Detail →]  [Download Summary PDF]                │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  PREVIOUS PAY RUNS                                                                       │
├──────────┬──────────┬──────────────┬──────────────┬──────────┬──────────────────────────┤
│ PERIOD   │ EMP COUNT│ GROSS        │ NET          │ STATUS   │ ACTIONS                  │
├──────────┼──────────┼──────────────┼──────────────┼──────────┼──────────────────────────┤
│ Jun 2026 │ 487      │ Rp 2.31 M    │ Rp 1.91 M    │DISBURSED │ 📄 Payslips  📊 Report   │
│ May 2026 │ 485      │ Rp 2.29 M    │ Rp 1.90 M    │DISBURSED │ 📄 Payslips  📊 Report   │
│ Apr 2026 │ 482      │ Rp 2.27 M    │ Rp 1.88 M    │DISBURSED │ 📄 Payslips  📊 Report   │
└──────────┴──────────┴──────────────┴──────────────┴──────────┴──────────────────────────┘
```

### 6.2 Screen: Pay Run Detail (Employee Lines)

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ PAYROLL · July 2026 · 487 Employees  [Filter ▾] [⚠ Anomalies: 3]  [Recalculate] [PDF] │
├──────────────┬───────┬───────┬───────┬───────┬───────┬───────┬───────┬───────┬──────────┤
│ EMPLOYEE     │ HADIR │ ALPHA │  OT h │ GROSS │BPJSTK │BPJSKES│ PPh21 │  NET  │ FLAG     │
├──────────────┼───────┼───────┼───────┼───────┼───────┼───────┼───────┼───────┼──────────┤
│ Budi Wicak.  │  22   │   0   │  4.0  │6.92 M │ 291 K │  68 K │  58 K │6.50 M │ ✅ OK    │
│ Siti Rahayu  │  20   │   1   │  2.0  │5.44 M │ 249 K │  54 K │  44 K │5.09 M │ ⚠ LATE×3│
│ Ahmad Hidayat│  22   │   0   │  0.0  │5.12 M │ 232 K │  51 K │  41 K │4.80 M │ ✅ OK    │
│ Dewi Ningrum │   0   │   0   │  0.0  │   —   │   —   │   —   │   —   │   —   │ SUSP     │
│ Rizky K.     │  21   │   0   │  0.0  │5.05 M │ 228 K │  51 K │  40 K │4.73 M │ ✅ OK    │
├──────────────┴───────┴───────┴───────┴───────┴───────┴───────┴───────┴───────┴──────────┤
│ TOTALS: 484 employees · Gross: Rp 2.383.440.000 · Deductions: Rp 408.212.000           │
│ Net Pay: Rp 1.975.228.000 · Employer BPJS: Rp 214.509.000 · PPh21: Rp 118.441.000     │
│ [← Back]  [Submit for Approval]  [Generate Payslips]                                    │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.3 Screen: Payslip Preview (Bahasa Indonesia)

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                         PT. STEEL INDO · SURABAYA                                       │
│                       SLIP GAJI KARYAWAN — JULI 2026                                    │
│ ─────────────────────────────────────────────────────────────────────────────────────── │
│  Nama Karyawan   : BUDI WICAKSONO          │  No. Karyawan   : EMP-00412               │
│  Jabatan         : Welder Senior           │  Departemen     : Fabrication              │
│  Status PTKP     : K/2                     │  Rekening Bank  : BRI ···· 7890            │
│  Shift           : A1 (Pagi)              │  Periode Gaji   : Juli 2026               │
│ ─────────────────────────────────────────────────────────────────────────────────────── │
│  PENDAPATAN                                │  KEHADIRAN                                  │
│  Gaji Pokok               Rp  4.850.000   │  Hari Kerja     : 22 hari                  │
│  Tunjangan Transport      Rp    350.000   │  Hadir          : 22 hari                  │
│  Tunjangan Makan (22 hr)  Rp    550.000   │  Alpha          :  0 hari                  │
│  Tunjangan Skill          Rp    500.000   │  Cuti / Sakit   :  0 hari                  │
│  Lembur (4 jam)           Rp    224.770   │  Lembur         :  4 jam                   │
│  ─────────────────────────────────────    │                                             │
│  TOTAL PENDAPATAN         Rp  6.474.770   │                                             │
│ ─────────────────────────────────────────────────────────────────────────────────────── │
│  POTONGAN                                                                               │
│  BPJS Ketenagakerjaan (JHT 2%)       Rp     97.000                                    │
│  BPJS Ketenagakerjaan (JP 1%)        Rp     48.500                                    │
│  BPJS Kesehatan (1%)                 Rp     48.500                                    │
│  PPh21 (TER K/2 — 2.04%)            Rp    132.085                                    │
│  ─────────────────────────────────────────────────────────────────────────                │
│  TOTAL POTONGAN                       Rp    326.085                                    │
│ ─────────────────────────────────────────────────────────────────────────────────────── │
│  GAJI BERSIH (TAKE HOME PAY)          Rp  6.148.685                                    │
│ ─────────────────────────────────────────────────────────────────────────────────────── │
│  Dicetak: 25 Jul 2026 · Disetujui: Direktur Hendra Wijaya  [🖨 Print] [📥 Download PDF]│
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 7. INTEGRATION CONTRACTS

### Outbound Events

```
Event: PAYSLIP_PUBLISHED
Payload: { employee_id, pay_period, net_pay, pay_run_id, pdf_url }
Consumed by: MOD-07 ESS (make payslip visible to employee)

Event: PAYROLL_DISBURSED
Payload: { pay_run_id, pay_period, total_net, disbursement_ref, disbursed_at }
Consumed by: MOD-06 Analytics (actual cost posting)

Event: COST_SUMMARY_READY
Payload: { pay_period, by_department: [{dept_id, gross, net, ot_cost, employer_bpjs}] }
Consumed by: MOD-06 (cost analytics dashboard)
```

### Inbound Events (Consumed)

```
Event: ATTENDANCE_LOCKED (MOD-03)   → Trigger pay run calculation for locked period
Event: OT_AUTHORIZED (MOD-02)       → Include pre-authorized OT hours in calculation
Event: EMPLOYEE_TERMINATED (MOD-01) → Create final settlement pay line
Event: BANK_ACCOUNT_CHANGED (MOD-01) → Update disbursement bank details after 48h hold
Event: EMPLOYEE_POSITION_CHANGED (MOD-01) → Pick up new grade/salary for next pay run
```

---

## 8. SECURITY & COMPLIANCE CHECKLIST

- [ ] Pay lines are immutable once pay run moves to PENDING_L1 — require rejection + recalculation
- [ ] Bank account numbers displayed masked; full number only accessible to PAYROLL_MGR with unmask=true (audit logged)
- [ ] Payslip PDFs encrypted at rest; signed download URLs expire in 60 seconds
- [ ] PPh21 TER rate table sourced from official PMK and reviewed annually (January)
- [ ] BPJS rates reviewed and updated annually (January) — version-controlled in config
- [ ] Approval levels cannot be skipped — API enforces sequence
- [ ] Self-approval prohibited: approver at each level must be a different user from initiator
- [ ] All manual pay line adjustments logged with reason (field-level audit)
- [ ] SPT 1721 data classified as tax-sensitive; access restricted to PAYROLL_MGR and SYSTEM_ADMIN
- [ ] Payroll data retained for 10 years (tax requirement — UU KUP)

---

## 9. DEVELOPMENT CHECKLIST

- [ ] DB migrations: pay_runs, pay_lines, payslips
- [ ] OT / Lembur calculator (PP 35/2021 all rate tiers)
- [ ] PPh21 TER calculator with annualization and December reconciliation
- [ ] BPJS calculator (TK + KES, all components, cap enforcement)
- [ ] Final settlement calculator (pesangon — PP 35/2021)
- [ ] 3-level approval state machine with self-approval guard
- [ ] PDF payslip generator (Bahasa Indonesia template)
- [ ] API: all endpoints with role-based access
- [ ] Event publisher: PAYSLIP_PUBLISHED, PAYROLL_DISBURSED, COST_SUMMARY_READY
- [ ] Event consumer: ATTENDANCE_LOCKED, OT_AUTHORIZED, EMPLOYEE_TERMINATED, BANK_ACCOUNT_CHANGED
- [ ] Frontend: Pay run dashboard
- [ ] Frontend: Pay run detail table with anomaly flags
- [ ] Frontend: Payslip preview + PDF download
- [ ] Frontend: 3-level approval workflow UI
- [ ] Tests: OT calculation (all rate tiers + holiday rates)
- [ ] Tests: PPh21 TER (all PTKP categories, December reconciliation)
- [ ] Tests: BPJS caps and deduction accuracy
- [ ] Tests: Approval sequence enforcement (cannot skip levels)

---

*MOD-04 · Payroll Engine · Blueprint v1.0 · Factory HRMS*  
*Prev: ← [MOD-03_Time_Attendance.md] · Next: → [MOD-05_Compliance_Safety.md]*
