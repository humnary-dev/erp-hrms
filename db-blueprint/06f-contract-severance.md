# Module 4 — Payroll Engine (Contract Severance Indemnity)

Source: [modules/MOD-04_Payroll_Engine.md](../modules/MOD-04_Payroll_Engine.md) · Depends on: [02-setting.md](02-setting.md), [03-workforce.md](03-workforce.md), [04-roster-shift.md](04-roster-shift.md), [05-time-attendance.md](05-time-attendance.md), [06-payroll.md](06-payroll.md)

> Split out of [06-payroll.md](06-payroll.md) — see that file's intro for the full seven-file map.
> This file covers the Cambodia **contract severance indemnity** (5% of wages, in lieu of ordinary
> seniority indemnity, for FDC-contract or probation-period workers). Its `base_amount` is also the
> reused "average wage base" for [02-setting.md](02-setting.md)'s `ANNUAL_LEAVE_PAYMENT_SETTING`
> `AVERAGE_SEVERANCE_BASE` rate rule. `CONTRACT_SEVERANCE_SETTING` (the tenant policy config) moved
> to [02-setting.md](02-setting.md).

Tables: CONTRACT_SEVERANCE_RUNS, CONTRACT_SEVERANCE_SETTLEMENTS, CONTRACT_SEVERANCE_SETTLEMENT_LINES

```mermaid
erDiagram
    CONTRACT_SEVERANCE_RUNS ||--o{ CONTRACT_SEVERANCE_SETTLEMENTS : "contains"
    CONTRACT_SEVERANCE_SETTLEMENTS ||--o{ CONTRACT_SEVERANCE_SETTLEMENT_LINES : "itemizes by month"
    EMPLOYEES ||--o{ CONTRACT_SEVERANCE_SETTLEMENTS : "paid contract severance via"
```

## CONTRACT_SEVERANCE_RUNS

> Header/batch for the Cambodia **contract severance indemnity** — a payment equal to a percentage
> of wages paid, in place of ordinary seniority indemnity, owed to workers who don't qualify for the
> standard `UDC` (Undetermined Duration Contract) seniority track. Originally modeled as
> "FDC severance" (Fixed Duration Contract employees only) and renamed to `CONTRACT_SEVERANCE_*`
> because eligibility isn't FDC-only in practice — some factories/provinces extend the same 5%
> payment to employees still on **probation**, not just those on an active FDC contract;
> `coverage_type` on `CONTRACT_SEVERANCE_SETTLEMENTS` (below) distinguishes the two.
> `severance_rate` below defaults to the 5% floor this doc assumes, but is a column rather than a
> hardcoded literal since factories can pay more. Same structural split as `OT_SETTLEMENT_RUNS`
> (§OT_SETTLEMENT_RUNS, [06b-ot-settlement.md](06b-ot-settlement.md)) and
> `MEAL_ALLOWANCE_SETTLEMENT_RUNS` (§MEAL_ALLOWANCE_SETTLEMENT_RUNS, [06c-meal-allowance.md](06c-meal-allowance.md))
> — a separate off-cycle flow, not folded into `PAY_RUNS`, with the same post-approval governance
> (`revoked_by`/`voided_by` below, same rules as those two tables). Unlike those two, this isn't tied
> to a fixed weekly/half-month cadence — a tenant typically opens a run at FDC contract
> expiry/renewal or at end of probation (so the indemnity is settled once the full covered term's
> wages are known), or periodically (e.g. annually) if it chooses to pay it out sooner;
> `period_start`/`period_end` here just bound which calendar months' `CONTRACT_SEVERANCE_SETTLEMENT_LINES`
> this run is allowed to claim, same anti-double-pay role `OT_SETTLEMENT_RUNS.period_start`/`period_end`
> plays. **Dependency gap**: `CONTRACT`-coverage eligibility is meant to come from
> `tbl_employee_contract` → `tbl_employment_contract` (§03-workforce.md) — but
> `tbl_employment_contract`, the table that would actually define what "FDC" *is*, is explicitly
> still undefined there. `PROBATION`-coverage instead reads `employees.probation_end_date`
> (§03-workforce.md), which does already exist. **Resolved**: whether a given tenant applies this to
> probation, to FDC-contract coverage, or both is now a config flag —
> `CONTRACT_SEVERANCE_SETTING.probation_severance_enabled`/`contract_severance_enabled`
> (§CONTRACT_SEVERANCE_SETTING, [02-setting.md](02-setting.md)), both defaulting true. Still no per-province granularity — see
> that table's note.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| period_start / period_end | DATE | Bounds which calendar months' accrual this run is settling — see table note above |
| run_date | DATE | |
| status | ENUM | DRAFT / CALCULATED / PENDING_APPROVAL / APPROVED / DISBURSED / VOIDED |
| total_employees | INTEGER | Default 0 |
| total_amount | DECIMAL(16,2) | Default 0 — sum of `contract_severance_settlements.amount` for the run |
| approved_by / approved_at | UUID / TIMESTAMPTZ | Single L1 (HR_ADMIN) sign-off, same reasoning as `OT_SETTLEMENT_RUNS`/`MEAL_ALLOWANCE_SETTLEMENT_RUNS`; **assumption, flag if the factory wants Finance in that loop too** — a statutory severance payout may warrant it more than OT/meal do |
| rejected_by / rejected_at / rejection_reason | UUID / TIMESTAMPTZ / TEXT | Sends run back to DRAFT; only valid pre-approval, from `PENDING_APPROVAL`; self-approval prohibited (approver ≠ initiator) — enforced in the API, not just the schema |
| revoked_by / revoked_at / revoke_reason | UUID / TIMESTAMPTZ / TEXT | Manager-authorized reopen of an `APPROVED` batch back to `DRAFT` for redo — only valid from `APPROVED`, never from `DISBURSED`/`VOIDED`; revoker ≠ original approver, enforced in the API |
| voided_by / voided_at / void_reason | UUID / TIMESTAMPTZ / TEXT | Cancels the batch outright (e.g. reversing a `DISBURSED` batch); terminal, not reopenable |
| disbursed_at / disbursement_ref | TIMESTAMPTZ / VARCHAR(80) | Bank transfer batch reference |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(tenant_id, period_start, period_end)` — one settlement run per period per tenant.
Indexes: `(tenant_id, period_start)`; `status`.

## CONTRACT_SEVERANCE_SETTLEMENTS

> Per-employee **summary** for a `CONTRACT_SEVERANCE_RUNS` batch — same narrow-table rationale and
> same `emp_code`/`line`/`pay_from`/`pay_to` paper-trail columns as `OT_SETTLEMENTS`
> (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)), reused here for the same reason:
> printed/exported severance paperwork needs to match what was true at calc time even if the
> employee's code or line assignment has since changed. `coverage_type` says which entitlement this
> row is: `CONTRACT` (an FDC contract instance, pinned via `employee_contract_id`) or `PROBATION`
> (the employee's probation window, keyed off `employees.probation_end_date` alone — no contract row
> to pin to, so `employee_contract_id` stays NULL). An employee can have multiple FDC contracts over
> time via renewals, and each contract's severance is its own entitlement, not a running total
> across all of them — the same reasoning extends across `coverage_type`: a probation-period
> settlement and a later FDC-contract settlement for the same employee are tracked as separate rows,
> never merged. Does not produce a `PAYSLIPS` row — disbursement fields double as the receipt, same
> as `OT_SETTLEMENTS`/`MEAL_ALLOWANCE_SETTLEMENTS`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| contract_severance_run_id | UUID | FK → contract_severance_runs(id) |
| employee_id | UUID | FK → employees(id) |
| coverage_type | ENUM | CONTRACT / PROBATION — see table note above |
| employee_contract_id | UUID | FK → tbl_employee_contract(id) (§03-workforce.md), nullable — the specific FDC contract instance this severance is for; NULL when `coverage_type = PROBATION` |
| emp_code | VARCHAR(30) | Snapshot of `employees.emp_code` at calc time — same paper-trail purpose as `OT_SETTLEMENTS.emp_code` (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)) |
| line | VARCHAR(10) | Snapshot of `production_lines.code` via the `line_id` on the `POSITION_HISTORY` row effective as of `pay_from` (below) — not `employees.line_id` at calc time, same reasoning as `OT_SETTLEMENTS.line` above |
| pay_from / pay_to | DATE | This employee's actual covered month range under this run — MIN/MAX `contract_month` among their `contract_severance_settlement_lines` rows here. Same calc-time overlap guard as `OT_SETTLEMENTS.pay_from`/`pay_to` (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)): the app checks this range against every other `CONTRACT_SEVERANCE_SETTLEMENTS` row for the same `employee_id` + `coverage_type` (and same `employee_contract_id` when `coverage_type = CONTRACT`) and **throws if the ranges overlap**, on top of `CONTRACT_SEVERANCE_SETTLEMENT_LINES`' own per-month dedup (§CONTRACT_SEVERANCE_SETTLEMENT_LINES below). Enforced in the API, not the schema |
| amount | DECIMAL(12,2) | App-maintained — `SUM(contract_severance_settlement_lines.amount)` for this employee's rows under this run. Not `GENERATED`, same child-row limitation as `ot_settlements.amount` |
| bank_name / account_no_masked | VARCHAR(80) / VARCHAR(20) | |
| disbursement_status | VARCHAR(20) | Default PENDING |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(contract_severance_run_id, employee_id, coverage_type)` — **edge case**: this assumes at most one in-scope FDC contract per employee per run; an employee with two overlapping-in-period FDC contracts (rare — usually a renewal replaces rather than overlaps) would need `employee_contract_id` in the key instead, not modeled here.
Indexes: `(contract_severance_run_id)`; `(employee_id, contract_severance_run_id)`; `(employee_id, coverage_type, pay_from, pay_to)` — supports the overlap-check query above.

## CONTRACT_SEVERANCE_SETTLEMENT_LINES

> One row per **calendar month** of the covered term — an FDC contract's `contract_from`–
> `contract_to` when the parent's `coverage_type = CONTRACT`, or the employee's probation window
> (`employees.join_date`–`probation_end_date`, §03-workforce.md) when `coverage_type = PROBATION`
> (§CONTRACT_SEVERANCE_SETTLEMENTS above) — the line-item behind
> `CONTRACT_SEVERANCE_SETTLEMENTS.amount`, and the record of which months' wages have already been
> counted toward the 5% base so a later settlement (e.g. after a contract renewal, or after
> probation converts to a contract) doesn't re-claim them. `base_amount` combines up to five monthly
> components — `payroll_amount`, `meal_allowance_amount`, `annual_leave_payment_amount`,
> `maternity_payment_amount`, `termination_payment_amount` — because the indemnity is computed on
> total wages paid, not basic salary alone. Whether a month gets a line at all (for the covered
> term's final, possibly-partial month) and whether each of the optional four components actually
> populates is now governed by `CONTRACT_SEVERANCE_SETTING` (§CONTRACT_SEVERANCE_SETTING, [02-setting.md](02-setting.md)) —
> `last_salary_included`, and `include_termination_payment`/`separated_meal_allowance_included`/
> `separated_annual_leave_payment_included`/`separated_maternity_leave_payment_included`
> respectively.
> `payroll_amount` has a real source already in this module: that calendar month's
> `PAY_LINES.gross_pay` off the employee's `REGULAR` run (§PAY_LINES, [06-payroll.md](06-payroll.md);
> **assumption**: "payroll" here means gross earnings, not `basic_wage` alone — flag if that's wrong).
> `meal_allowance_amount` always includes that month's `PAY_LINES.meal_allowance`, and — only when
> `separated_meal_allowance_included = true` — also sums whatever *out-of-cycle* meal allowance
> actually paid that month across the tenant's chosen path(s): `MEAL_ALLOWANCE_SETTLEMENT_LINES.amount`
> and/or `OT_SETTLEMENT_LINES.meal_allowance` (§MEAL_ALLOWANCE_SETTLEMENT_LINES, [06c-meal-allowance.md](06c-meal-allowance.md);
> §OT_SETTLEMENT_LINES, [06b-ot-settlement.md](06b-ot-settlement.md)), whichever the tenant actually
> uses. `maternity_payment_amount` is sourceable for a tenant on both
> `MATERNITY_LEAVE_PAYMENT_SETTING.is_separated = true` (§MATERNITY_LEAVE_PAYMENT_SETTING,
> [02-setting.md](02-setting.md)) *and*
> `CONTRACT_SEVERANCE_SETTING.separated_maternity_leave_payment_included = true`: that month's
> `MATERNITY_LEAVE_SETTLEMENTS.amount` attributable to this employee. Still 0 otherwise, or for a
> month with no maternity settlement. `termination_payment_amount` is new: only when
> `include_termination_payment = true`, that month's `PAY_LINES.gross_pay` off the employee's
> `FINAL_SETTLEMENT` run (`PAY_RUNS.run_type`, [06-payroll.md](06-payroll.md)) — distinct from
> `payroll_amount`'s `REGULAR`-run source, and 0 for any month without a `FINAL_SETTLEMENT` run.
> `annual_leave_payment_amount` is fully sourced, gated by two settings now.
> `ANNUAL_LEAVE_PAYMENT_SETTING` (§ANNUAL_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md))
> defines *when* this column applies — only for a tenant on `policy_type = WITH_CONTRACT_SEVERANCE`;
> a tenant on `ANNIVERSARY`/`FIXED_MONTH` pays annual leave through its own settlement flow instead
> and this column should stay 0 for them; a tenant on `NONE` never populates it either. On top of
> that, `CONTRACT_SEVERANCE_SETTING.separated_annual_leave_payment_included` (§CONTRACT_SEVERANCE_SETTING,
> [02-setting.md](02-setting.md)) must also be true — false suppresses the column back to 0 even for a `WITH_CONTRACT_SEVERANCE`
> tenant. For a `WITH_CONTRACT_SEVERANCE` tenant with the flag on, the *amount* is that month's
> `payout_rate_basis`-derived wage figure (§ANNUAL_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)) — `BASIC_WAGE`,
> `AVERAGE_SEVERANCE_BASE`, or `AVERAGE_12M_PAYROLL` — combined with however many annual leave days
> that month counts toward; the day-count side of that isn't pinned down here either, another open
> item alongside `used_leave_rate_basis`/`termination_rate_basis`'s missing consumers
> (§ANNUAL_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| contract_severance_settlement_id | UUID | FK → contract_severance_settlements(id) |
| contract_month | VARCHAR(7) | YYYY-MM — the calendar month this line covers, within the parent's covered term (FDC contract or probation window, see table note above) |
| payroll_amount | DECIMAL(12,2) | Default 0 — that month's `PAY_LINES.gross_pay`, see table note above |
| meal_allowance_amount | DECIMAL(12,2) | Default 0 — that month's combined meal allowance across whichever path(s) the tenant uses, see table note above |
| annual_leave_payment_amount | DECIMAL(12,2) | Default 0 — see table note above for sourcing |
| maternity_payment_amount | DECIMAL(12,2) | Default 0 — see table note above for sourcing |
| termination_payment_amount | DECIMAL(12,2) | Default 0 — that month's `FINAL_SETTLEMENT`-run `PAY_LINES.gross_pay`, only when `CONTRACT_SEVERANCE_SETTING.include_termination_payment = true`, see table note above |
| base_amount | DECIMAL(12,2) | GENERATED — `payroll_amount + meal_allowance_amount + annual_leave_payment_amount + maternity_payment_amount + termination_payment_amount` |
| severance_rate | DECIMAL(5,4) | Default 0.05 — snapshotted per line (not just read from `contract_severance_runs`) so a later statutory rate change doesn't retroactively alter an already-`CALCULATED` line, same immutability reasoning as `pay_lines.ter_rate` |
| amount | DECIMAL(12,2) | GENERATED — `base_amount × severance_rate` |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(contract_severance_settlement_id, contract_month)` — prevents a duplicate month within one settlement; the cross-run "a given employee's month, under a given `coverage_type`, can be claimed at most once, ever" guarantee is app-enforced via a join to `CONTRACT_SEVERANCE_SETTLEMENTS.employee_id`/`coverage_type` (and `employee_contract_id` when set), same app-level-not-schema pattern as `OT_SETTLEMENT_LINES` (§OT_SETTLEMENT_LINES, [06b-ot-settlement.md](06b-ot-settlement.md)), not a DB constraint.
Indexes: `(contract_severance_settlement_id)`; `(contract_month)` — supports the join-based dedup query.

---

### Calculation Reference (§5) — contract severance indemnity

| Rule | Formula |
|---|---|
| Contract severance indemnity (Cambodia, out-of-cycle; FDC contract or probation, per `coverage_type`) | Coverage gated per tenant by `CONTRACT_SEVERANCE_SETTING.probation_severance_enabled`/`contract_severance_enabled` (default both true — §CONTRACT_SEVERANCE_SETTING, [02-setting.md](02-setting.md)). Per calendar month of the covered term (final partial month included only if `last_salary_included = true`): `CONTRACT_SEVERANCE_SETTLEMENT_LINES.base_amount = payroll_amount + meal_allowance_amount + annual_leave_payment_amount + maternity_payment_amount + termination_payment_amount` (all five sourceable, each of the last four gated by its own `CONTRACT_SEVERANCE_SETTING` toggle — [02-setting.md](02-setting.md)); `amount = base_amount × severance_rate` (`severance_rate` default 0.05); `CONTRACT_SEVERANCE_SETTLEMENTS.amount = SUM` of those rows for the `CONTRACT_SEVERANCE_RUNS` batch's claimed months; no BPJS/PPh21 applied; not recovered against the `REGULAR` run; paid in lieu of ordinary seniority indemnity, not on top of it, per `is_separate` (default true — §CONTRACT_SEVERANCE_SETTING, [02-setting.md](02-setting.md)) |

---

*Prev: ← [06e-maternity-leave.md](06e-maternity-leave.md) · Next: → [06g-seniority_payment.md](06g-seniority_payment.md)*
