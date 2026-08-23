# Module 4 — Payroll Engine (Seniority Payment)

Source: [modules/MOD-04_Payroll_Engine.md](../modules/MOD-04_Payroll_Engine.md) · Depends on: [02-setting.md](02-setting.md), [03-workforce.md](03-workforce.md), [05-time-attendance.md](05-time-attendance.md), [06-payroll.md](06-payroll.md)

> Split out of [06-payroll.md](06-payroll.md) — see that file's intro for the full seven-file map.
> This file covers Cambodia's semi-annual **seniority payment** for Undetermined Duration Contract
> (`UDC`) employees — a back-pay scheme distinct from, and mutually exclusive with,
> [`CONTRACT_SEVERANCE_*`](06f-contract-severance.md)'s 5% indemnity for FDC-contract/probation
> workers who don't qualify for the UDC seniority track (§CONTRACT_SEVERANCE_RUNS,
> [06f-contract-severance.md](06f-contract-severance.md)). Paid twice a year — June (for
> January–June) and December (for July–December) — at up to 7.5 days' wage per semester, 15 days/year
> in total. `SENIORITY_PAYMENT_SETTING` (the tenant policy config) lives in
> [02-setting.md](02-setting.md), same split as the other off-cycle flows.

Tables: SENIORITY_PAYMENT_RUNS, SENIORITY_PAYMENTS, SENIORITY_PAYMENT_LINES

```mermaid
erDiagram
    SENIORITY_PAYMENT_RUNS ||--o{ SENIORITY_PAYMENTS : "contains"
    SENIORITY_PAYMENTS ||--o{ SENIORITY_PAYMENT_LINES : "itemizes by month"
    EMPLOYEES ||--o{ SENIORITY_PAYMENTS : "paid seniority payment via"
    TBL_EMPLOYEE_CONTRACT ||--o{ SENIORITY_PAYMENTS : "UDC contract pinned via"
```

## SENIORITY_PAYMENT_RUNS

> Header/batch for the seniority payment. Two runs a year, `semester = H1` (settled every June,
> covering January–June) or `semester = H2` (settled every December, covering July–December) —
> `period_start`/`period_end` are always calendar-exact for the semester (Jan 1–Jun 30 or Jul 1–Dec
> 31), unlike `CONTRACT_SEVERANCE_RUNS`'s open-ended `period_start`/`period_end`, since this cadence
> is fixed rather than tenant-timed. Same single-L1-approval batch shape as `CONTRACT_SEVERANCE_RUNS`
> (§CONTRACT_SEVERANCE_RUNS, [06f-contract-severance.md](06f-contract-severance.md)) — a separate
> off-cycle flow, not folded into `PAY_RUNS`, with the same post-approval governance
> (`revoked_by`/`voided_by` below, same rules as that table).
>
> **Same dependency gap as `CONTRACT_SEVERANCE_RUNS`**: UDC eligibility is meant to come from
> `tbl_employee_contract.employment_contract_id` → `tbl_employment_contract` (§03-workforce.md) — but
> that table, which would define what "UDC" actually *is* as opposed to "FDC", is still undefined.
> Until it exists, which of an employee's `tbl_employee_contract` rows counts as their UDC contract
> (and therefore which `contract_from` feeds the averaging window on `SENIORITY_PAYMENTS` below) is
> unresolved at the schema level — same open item already flagged on `CONTRACT_SEVERANCE_RUNS`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| semester | ENUM | H1 / H2 — H1 settles in June (covers Jan–Jun), H2 settles in December (covers Jul–Dec) |
| period_start / period_end | DATE | Calendar-exact semester bounds; see table note above |
| run_date | DATE | |
| status | ENUM | DRAFT / CALCULATED / PENDING_APPROVAL / APPROVED / DISBURSED / VOIDED |
| total_employees | INTEGER | Default 0 |
| total_amount | DECIMAL(16,2) | Default 0 — sum of `seniority_payments.amount` for the run |
| approved_by / approved_at | UUID / TIMESTAMPTZ | Single L1 (HR_ADMIN) sign-off, same reasoning as `CONTRACT_SEVERANCE_RUNS`; **assumption, flag if the factory wants Finance in that loop too** |
| rejected_by / rejected_at / rejection_reason | UUID / TIMESTAMPTZ / TEXT | Sends run back to DRAFT; only valid pre-approval, from `PENDING_APPROVAL`; self-approval prohibited (approver ≠ initiator) — enforced in the API |
| revoked_by / revoked_at / revoke_reason | UUID / TIMESTAMPTZ / TEXT | Manager-authorized reopen of an `APPROVED` batch back to `DRAFT` for redo — only valid from `APPROVED`, never from `DISBURSED`/`VOIDED`; revoker ≠ original approver, enforced in the API |
| voided_by / voided_at / void_reason | UUID / TIMESTAMPTZ / TEXT | Cancels the batch outright; terminal, not reopenable |
| disbursed_at / disbursement_ref | TIMESTAMPTZ / VARCHAR(80) | Bank transfer batch reference |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(tenant_id, period_start, period_end)` — one settlement run per semester per tenant.
Indexes: `(tenant_id, period_start)`; `status`.

## SENIORITY_PAYMENTS

> Per-employee **summary** for a `SENIORITY_PAYMENT_RUNS` batch — same narrow-table/paper-trail shape
> as `CONTRACT_SEVERANCE_SETTLEMENTS` (§CONTRACT_SEVERANCE_SETTLEMENTS,
> [06f-contract-severance.md](06f-contract-severance.md)). `employee_contract_id` pins the specific
> UDC `tbl_employee_contract` row this payment is for. `pay_from`/`pay_to` is the actual averaging
> window used — `GREATEST(employee_contract.contract_from, period_start)` through `period_end`
> (§SENIORITY_PAYMENT_RUNS above): an employee whose UDC contract began before the semester averages
> the full semester; one whose UDC contract began partway through averages only from `contract_from`
> onward — reusing `TBL_EMPLOYEE_CONTRACT.contract_from` (§03-workforce.md) the same way
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES` reuses an FDC contract's own `contract_from`/`contract_to`.
>
> **Eligibility and rate.** `working_day_count` counts `attendance_records` days with a worked-day
> `status` (`P`/`L`/`OT`, §ATTENDANCE_RECORDS, [05-time-attendance.md](05-time-attendance.md)) within
> `[pay_from, pay_to]`; `is_eligible` is `working_day_count >=
> seniority_payment_setting.minimum_working_days_threshold` (default 21,
> §SENIORITY_PAYMENT_SETTING, [02-setting.md](02-setting.md)). **Open item**: whether that 21-day
> threshold is meant to be checked against the whole `[pay_from, pay_to]` window (as modeled here) or
> against a single specific month (e.g. the settlement month itself) isn't specified — a 6-month
> window makes a 21-day floor nearly automatic for anyone continuously employed, so the narrower
> monthly reading may be what's actually intended. **Flag before shipping.**
> `seniority_payment_day` is `seniority_payment_setting.seniority_payment_day_per_semester` (default
> 7.5) when `is_eligible`, otherwise **0 — no proration modeled**, same binary include/exclude shape
> `CONTRACT_SEVERANCE_SETTING.last_salary_included` already uses elsewhere in this doc; flag if a
> partial-credit rule is wanted instead. `seniority_payment_rate` is the average of this row's
> `seniority_payment_lines.base_amount` (§SENIORITY_PAYMENT_LINES below) — a monthly figure, same
> "average of monthly base amounts" shape as `ANNUAL_LEAVE_PAYMENT_SETTING`'s
> `AVERAGE_SEVERANCE_BASE`/`AVERAGE_12M_PAYROLL` (§ANNUAL_LEAVE_PAYMENT_SETTING,
> [02-setting.md](02-setting.md)). **Open item**: converting that monthly rate and a *day* count
> (`seniority_payment_day`) into a currency `amount` needs a working-days-per-month divisor (26? 30?)
> that isn't specified anywhere in this doc yet — `amount` below is app-computed rather than
> `GENERATED` for exactly that reason; flag for whoever owns this divisor before the formula is
> finalized. Does not produce a `PAYSLIPS` row — disbursement fields double as the receipt, same as
> `CONTRACT_SEVERANCE_SETTLEMENTS`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| seniority_payment_run_id | UUID | FK → seniority_payment_runs(id) |
| employee_id | UUID | FK → employees(id) |
| employee_contract_id | UUID | FK → tbl_employee_contract(id) (§03-workforce.md) — the UDC contract instance this payment is for |
| emp_code | VARCHAR(30) | Snapshot of `employees.emp_code` at calc time — same paper-trail purpose as `CONTRACT_SEVERANCE_SETTLEMENTS.emp_code` |
| line | VARCHAR(10) | Snapshot of `production_lines.code` as of `pay_from` — same reasoning as `CONTRACT_SEVERANCE_SETTLEMENTS.line` |
| pay_from / pay_to | DATE | Actual averaging window used this semester; see table note above |
| working_day_count | INTEGER | Default 0 — see table note above |
| is_eligible | BOOLEAN | Default false — `working_day_count >= minimum_working_days_threshold`; see table note above |
| seniority_payment_day | DECIMAL(4,2) | Default 0 — 7.5 when `is_eligible`, else 0; see table note above |
| seniority_payment_rate | DECIMAL(12,2) | Default 0 — average of `seniority_payment_lines.base_amount` across `[pay_from, pay_to]`'s months |
| amount | DECIMAL(12,2) | Default 0 — app-computed from `seniority_payment_day` × `seniority_payment_rate`; divisor open item, see table note above |
| bank_name / account_no_masked | VARCHAR(80) / VARCHAR(20) | |
| disbursement_status | VARCHAR(20) | Default PENDING |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(seniority_payment_run_id, employee_id, employee_contract_id)`.
Indexes: `(seniority_payment_run_id)`; `(employee_id, seniority_payment_run_id)`.

## SENIORITY_PAYMENT_LINES

> One row per **calendar month** within a `SENIORITY_PAYMENTS` row's `[pay_from, pay_to]` averaging
> window — same per-month line-item shape, and now the same multi-component `base_amount` buildup, as
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES` (§CONTRACT_SEVERANCE_SETTLEMENT_LINES,
> [06f-contract-severance.md](06f-contract-severance.md)): the averaging base is total monthly wages,
> not basic salary alone.
> `salary_amount` is that month's `PAY_LINES.gross_pay` off the employee's `REGULAR` run — same
> "gross earnings, not basic salary alone" assumption `CONTRACT_SEVERANCE_SETTLEMENT_LINES.payroll_amount`
> already flags; flag here too if "salary" in this table's name should instead mean
> `basic_wage_monthly` alone.
> `meal_allowance_amount` is that month's `PAY_LINES.meal_allowance`, same source
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES.meal_allowance_amount` always includes (§06f-contract-severance.md)
> — gated by `SENIORITY_PAYMENT_SETTING.separated_meal_allowance_included` (default true,
> §SENIORITY_PAYMENT_SETTING, [02-setting.md](02-setting.md)), same toggle shape as that table's
> `separated_meal_allowance_included`.
> `five_percent_severance_contract_amount` is that month's
> `PAY_LINES.five_percent_severance_contract_amount` (§PAY_LINES, [06-payroll.md](06-payroll.md)) —
> the Cambodia contract-severance indemnity accrual figure already tracked per regular pay run,
> reused here as-is, gated by `SENIORITY_PAYMENT_SETTING.separated_5_percent_severance_contract_included`
> (default true). **Open item**: a UDC employee is, by definition, off the `CONTRACT_SEVERANCE_*`
> track (§SENIORITY_PAYMENT_RUNS above), so this figure should normally be 0 for every month in scope
> here regardless of the toggle — it's only nonzero for a month where the employee's contract type at
> the time wasn't yet UDC (e.g. a prior FDC/probation period folded into the same averaging window);
> the toggle lets a tenant suppress that edge case outright, but whether it's wanted at all in the
> first place is still unresolved — flag.
> `annual_leave_payment_amount` is that month's out-of-cycle annual leave settlement amount
> attributable to the employee, when the tenant runs one (§ANNUAL_LEAVE_SETTLEMENTS,
> [06d-annual-leave.md](06d-annual-leave.md)) — same concept as
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES.annual_leave_payment_amount`, gated here by
> `SENIORITY_PAYMENT_SETTING.separated_annual_leave_payment_included` (default true) rather than that
> table's `ANNUAL_LEAVE_PAYMENT_SETTING.policy_type = WITH_CONTRACT_SEVERANCE` condition, which is
> specific to the contract-severance flow; which `policy_type`(s) should actually populate this
> seniority-payment component still isn't specified — flag. `maternity_leave_payment_amount` is that
> month's `MATERNITY_LEAVE_SETTLEMENTS.amount` attributable to the employee, sourceable only for a
> tenant on `MATERNITY_LEAVE_PAYMENT_SETTING.is_separated = true` (§MATERNITY_LEAVE_PAYMENT_SETTING,
> [02-setting.md](02-setting.md)), 0 otherwise — same sourcing as
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES.maternity_payment_amount`, gated here by
> `SENIORITY_PAYMENT_SETTING.separated_maternity_leave_payment_included` (default true).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| seniority_payment_id | UUID | FK → seniority_payments(id) |
| contract_month | VARCHAR(7) | YYYY-MM — the calendar month this line covers, within the parent's `[pay_from, pay_to]` |
| salary_amount | DECIMAL(12,2) | Default 0 — that month's `PAY_LINES.gross_pay`, see table note above |
| meal_allowance_amount | DECIMAL(12,2) | Default 0 — that month's `PAY_LINES.meal_allowance`, see table note above |
| five_percent_severance_contract_amount | DECIMAL(12,2) | Default 0 — that month's `PAY_LINES.five_percent_severance_contract_amount`, see table note above |
| annual_leave_payment_amount | DECIMAL(12,2) | Default 0 — that month's out-of-cycle annual leave settlement amount, see table note above |
| maternity_leave_payment_amount | DECIMAL(12,2) | Default 0 — that month's maternity settlement amount, see table note above |
| base_amount | DECIMAL(12,2) | GENERATED — `salary_amount + meal_allowance_amount + five_percent_severance_contract_amount + annual_leave_payment_amount + maternity_leave_payment_amount`; this is what `seniority_payments.seniority_payment_rate` averages across the window's months |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(seniority_payment_id, contract_month)` — prevents a duplicate month within one payment.
Indexes: `(seniority_payment_id)`.

---

### Calculation Reference (§5) — seniority payment

| Rule | Formula |
|---|---|
| Seniority payment (Cambodia, semi-annual, UDC employees only) | Per semester (`H1`: Jan–Jun, settled June; `H2`: Jul–Dec, settled December): averaging window `pay_from = GREATEST(employee_contract.contract_from, period_start)`, `pay_to = period_end`; `working_day_count` = worked-status `attendance_records` days in that window; `is_eligible` = `working_day_count >= minimum_working_days_threshold` (default 21, §SENIORITY_PAYMENT_SETTING, [02-setting.md](02-setting.md)); `seniority_payment_day` = `seniority_payment_day_per_semester` (default 7.5) if eligible, else 0; per calendar month of the window, `seniority_payment_lines.base_amount = salary_amount + meal_allowance_amount + five_percent_severance_contract_amount + annual_leave_payment_amount + maternity_leave_payment_amount` (all five sourceable, see §SENIORITY_PAYMENT_LINES above); `seniority_payment_rate` = AVG(`base_amount` for the window's months); `amount` = `seniority_payment_day` × `seniority_payment_rate` ÷ working-days-per-month divisor (**not yet resolved — flag**); not recovered against the `REGULAR` run, no BPJS/salary-tax applied, same treatment as `CONTRACT_SEVERANCE_SETTLEMENT_LINES.amount` |

---

*Prev: ← [06f-contract-severance.md](06f-contract-severance.md) · Next: → [07-compliance-safety.md](07-compliance-safety.md)*
