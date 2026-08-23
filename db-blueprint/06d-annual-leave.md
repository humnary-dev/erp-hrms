# Module 4 — Payroll Engine (Annual Leave Payment)

Source: [modules/MOD-04_Payroll_Engine.md](../modules/MOD-04_Payroll_Engine.md) · Depends on: [02-setting.md](02-setting.md), [03-workforce.md](03-workforce.md), [04-roster-shift.md](04-roster-shift.md), [05-time-attendance.md](05-time-attendance.md), [06-payroll.md](06-payroll.md), [09-ess.md](09-ess.md)

> Split out of [06-payroll.md](06-payroll.md) — see that file's intro for the full seven-file map.
> This file covers **annual leave payment** policy/config and its out-of-cycle settlement flow.
> Cross-references [06b-ot-settlement.md](06b-ot-settlement.md) (meal allowance folded into the
> 12-month average), [06c-meal-allowance.md](06c-meal-allowance.md), [06e-maternity-leave.md](06e-maternity-leave.md),
> and [06f-contract-severance.md](06f-contract-severance.md) (the `WITH_CONTRACT_SEVERANCE` policy
> routes payment through that file's settlement lines instead of its own).

Tables: ANNUAL_LEAVE_SETTLEMENT_RUNS, ANNUAL_LEAVE_SETTLEMENTS, ANNUAL_LEAVE_SETTLEMENT_LINES

> `ANNUAL_LEAVE_PAYMENT_SETTING` (the tenant policy/rate config) moved to
> [02-setting.md](02-setting.md) — this file keeps only the out-of-cycle settlement flow it drives.

```mermaid
erDiagram
    ANNUAL_LEAVE_SETTLEMENT_RUNS ||--o{ ANNUAL_LEAVE_SETTLEMENTS : "contains"
    ANNUAL_LEAVE_SETTLEMENTS ||--o{ ANNUAL_LEAVE_SETTLEMENT_LINES : "derives rate from"
    EMPLOYEES ||--o{ ANNUAL_LEAVE_SETTLEMENTS : "paid annual leave via"
```

## ANNUAL_LEAVE_SETTLEMENT_RUNS

> Header/batch for the out-of-cycle annual leave payout that `ANNUAL_LEAVE_PAYMENT_SETTING.policy_type
> = ANNIVERSARY`/`FIXED_MONTH` triggers (§ANNUAL_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)) — the settlement flow
> that table's scope note previously flagged as not-yet-designed. `WITH_CONTRACT_SEVERANCE` never
> reaches this table at all; it still lands in
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES.annual_leave_payment_amount` instead
> (§CONTRACT_SEVERANCE_SETTLEMENT_LINES, [06f-contract-severance.md](06f-contract-severance.md)).
> Same structural split and same post-approval governance (`revoked_by`/`voided_by` below) as
> `OT_SETTLEMENT_RUNS` (§OT_SETTLEMENT_RUNS, [06b-ot-settlement.md](06b-ot-settlement.md)) and
> `CONTRACT_SEVERANCE_RUNS` (§CONTRACT_SEVERANCE_RUNS, [06f-contract-severance.md](06f-contract-severance.md)).
> `period_start`/`period_end` mean something slightly different per policy: for `ANNIVERSARY`,
> the window of employee work-anniversaries this run is settling (an employee whose `join_date` plus
> `anniversary_interval_months` falls inside it); for `FIXED_MONTH`, effectively just the whole
> `fixed_month` — every eligible employee gets swept into the same run regardless of their own join
> date.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| period_start / period_end | DATE | Bounds which employees' anniversaries (or, for `FIXED_MONTH`, which calendar month) this run is settling — see table note above |
| run_date | DATE | |
| status | ENUM | DRAFT / CALCULATED / PENDING_APPROVAL / APPROVED / DISBURSED / VOIDED |
| total_employees | INTEGER | Default 0 |
| total_amount | DECIMAL(16,2) | Default 0 — sum of `annual_leave_settlements.amount` for the run |
| approved_by / approved_at | UUID / TIMESTAMPTZ | Single L1 (HR_ADMIN) sign-off, same reasoning as `OT_SETTLEMENT_RUNS`/`CONTRACT_SEVERANCE_RUNS`; **assumption, flag if the factory wants Finance in that loop too** |
| rejected_by / rejected_at / rejection_reason | UUID / TIMESTAMPTZ / TEXT | Sends run back to DRAFT; only valid pre-approval, from `PENDING_APPROVAL`; self-approval prohibited (approver ≠ initiator) — enforced in the API, not just the schema |
| revoked_by / revoked_at / revoke_reason | UUID / TIMESTAMPTZ / TEXT | Manager-authorized reopen of an `APPROVED` batch back to `DRAFT` for redo — only valid from `APPROVED`, never from `DISBURSED`/`VOIDED`; revoker ≠ original approver, enforced in the API |
| voided_by / voided_at / void_reason | UUID / TIMESTAMPTZ / TEXT | Cancels the batch outright (e.g. reversing a `DISBURSED` batch); terminal, not reopenable |
| disbursed_at / disbursement_ref | TIMESTAMPTZ / VARCHAR(80) | Bank transfer batch reference |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(tenant_id, period_start, period_end)` — one settlement run per period per tenant.
Indexes: `(tenant_id, period_start)`; `status`.

## ANNUAL_LEAVE_SETTLEMENTS

> Per-employee **summary** for an `ANNUAL_LEAVE_SETTLEMENT_RUNS` batch — same narrow-table rationale
> and same `emp_code`/`line` paper-trail columns as `OT_SETTLEMENTS` (§OT_SETTLEMENTS,
> [06b-ot-settlement.md](06b-ot-settlement.md)) and `CONTRACT_SEVERANCE_SETTLEMENTS`
> (§CONTRACT_SEVERANCE_SETTLEMENTS, [06f-contract-severance.md](06f-contract-severance.md)).
> `rate_basis_used` snapshots which of `ANNUAL_LEAVE_PAYMENT_SETTING.payout_rate_basis`
> (§ANNUAL_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md))'s three
> values applied at calc time — same immutability reasoning as `pay_lines.ter_rate`, so a later
> config change doesn't retroactively alter an already-`CALCULATED` settlement. `rate_amount` is the
> resolved wage figure `rate_basis_used` produced: a flat snapshot of `basic_wage_monthly` for
> `BASIC_WAGE`, the average of the linked FDC/probation coverage's
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES.base_amount` for `AVERAGE_SEVERANCE_BASE`, or
> `AVG(annual_leave_settlement_lines.base_amount)` for `AVERAGE_12M_PAYROLL` — app-computed once and
> written here, not re-derived on every read, so this row stays self-contained even if its
> `ANNUAL_LEAVE_SETTLEMENT_LINES` children (below) are absent (as they are for the other two rate
> bases) or later change. `leave_days_paid` is the employee's annual leave balance —
> `total_annual_leave − used_annual_leave` — snapshotted from `LEAVE_BALANCES` (§09-ess.md:
> `total_available`/`days_used`) at calc time, same immutability reasoning as every other snapshot
> column in this doc: a later leave request shouldn't retroactively alter an already-`CALCULATED`
> settlement. **Open item, narrower than before**: *which* `LEAVE_BALANCES` row to snapshot is still
> unresolved — that table is keyed by calendar `year`, but `ANNIVERSARY` triggers off
> `employees.join_date`, a service-year cycle that doesn't line up with a calendar year; whether an
> anniversary mid-year draws from the current year's row, prorates across two, or something else
> isn't defined here — **flag for whoever owns the leave-balance/anniversary reconciliation.** Does
> not produce a `PAYSLIPS` row — disbursement fields double as the receipt, same as the other
> settlement tables.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| annual_leave_settlement_run_id | UUID | FK → annual_leave_settlement_runs(id) |
| employee_id | UUID | FK → employees(id) |
| emp_code | VARCHAR(30) | Snapshot of `employees.emp_code` at calc time — same paper-trail purpose as `OT_SETTLEMENTS.emp_code` (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)) |
| line | VARCHAR(10) | Snapshot of `production_lines.code` at calc time — same purpose as `OT_SETTLEMENTS.line` (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)) |
| rate_basis_used | ENUM | BASIC_WAGE / AVERAGE_SEVERANCE_BASE / AVERAGE_12M_PAYROLL — snapshot of `ANNUAL_LEAVE_PAYMENT_SETTING.payout_rate_basis` at calc time, see table note above |
| rate_amount | DECIMAL(12,2) | The resolved wage figure `rate_basis_used` produced — see table note above for how each value is derived |
| total_annual_leave | DECIMAL(5,1) | Snapshot of `LEAVE_BALANCES.total_available` (§09-ess.md) at calc time — which `year` row, see table note above |
| used_annual_leave | DECIMAL(5,1) | Snapshot of `LEAVE_BALANCES.days_used` (§09-ess.md) at calc time, same row as `total_annual_leave` |
| leave_days_paid | DECIMAL(5,1) | GENERATED — `total_annual_leave − used_annual_leave`; the employee's annual leave balance, see table note above |
| amount | DECIMAL(12,2) | GENERATED — `rate_amount × leave_days_paid` |
| bank_name / account_no_masked | VARCHAR(80) / VARCHAR(20) | |
| disbursement_status | VARCHAR(20) | Default PENDING |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(annual_leave_settlement_run_id, employee_id)`.
Indexes: `(annual_leave_settlement_run_id)`; `(employee_id, annual_leave_settlement_run_id)`.

## ANNUAL_LEAVE_SETTLEMENT_LINES

> The "list of the last 12 months of salary" behind an `AVERAGE_12M_PAYROLL` settlement — one row
> per trailing calendar month, existing **only** when the parent
> `ANNUAL_LEAVE_SETTLEMENTS.rate_basis_used = AVERAGE_12M_PAYROLL`; a `BASIC_WAGE` or
> `AVERAGE_SEVERANCE_BASE` settlement has zero rows here, since neither needs a monthly breakdown to
> resolve `rate_amount`. Structurally close to `CONTRACT_SEVERANCE_SETTLEMENT_LINES`
> (§CONTRACT_SEVERANCE_SETTLEMENT_LINES, [06f-contract-severance.md](06f-contract-severance.md)) —
> same idea of one row per month, `base_amount` combining multiple components — but a different
> purpose entirely: those lines *are* the payment (each line's `amount` gets disbursed). These lines
> are pure **evidence for how an average was derived** — nothing here pays out on its own;
> `ANNUAL_LEAVE_SETTLEMENTS.rate_amount` is just `AVG(base_amount)` across them. That difference
> matters for uniqueness: `OT_SETTLEMENT_LINES`/`CONTRACT_SEVERANCE_SETTLEMENT_LINES` need cross-run
> dedup so the same day/month is never *paid* twice; these lines carry no such constraint, since the
> same calendar month legitimately shows up in multiple different settlements' trailing-12-month
> windows (a different employee's anniversary, or the same employee's next anniversary a year later)
> without any double-payment risk — only `UNIQUE (annual_leave_settlement_id, salary_month)` applies,
> to stop one settlement from listing the same month twice.
> `meal_allowance_amount`/`contract_severance_amount`/`maternity_payment_amount` are each populated
> only when that tenant's matching `ANNUAL_LEAVE_PAYMENT_SETTING.avg12m_include_*` toggle
> (§ANNUAL_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)) is true; 0 otherwise. `maternity_payment_amount` is
> sourceable from `MATERNITY_LEAVE_SETTLEMENTS.amount` (§MATERNITY_LEAVE_SETTLEMENTS,
> [06e-maternity-leave.md](06e-maternity-leave.md)) for a tenant on
> `MATERNITY_LEAVE_PAYMENT_SETTING.is_separated = true`; still 0 for a tenant that isn't, same as
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES.maternity_payment_amount`
> (§CONTRACT_SEVERANCE_SETTLEMENT_LINES, [06f-contract-severance.md](06f-contract-severance.md)).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| annual_leave_settlement_id | UUID | FK → annual_leave_settlements(id) |
| salary_month | VARCHAR(7) | YYYY-MM — one of the trailing 12 calendar months this average covers |
| payroll_amount | DECIMAL(12,2) | That month's `PAY_LINES.gross_pay` (§PAY_LINES, [06-payroll.md](06-payroll.md)) |
| meal_allowance_amount | DECIMAL(12,2) | Default 0 — only populated when `avg12m_include_meal_allowance = true`, see table note above |
| contract_severance_amount | DECIMAL(12,2) | Default 0 — only populated when `avg12m_include_contract_severance = true`, see table note above |
| maternity_payment_amount | DECIMAL(12,2) | Default 0 — see table note above for sourcing |
| base_amount | DECIMAL(12,2) | GENERATED — `payroll_amount + meal_allowance_amount + contract_severance_amount + maternity_payment_amount` |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(annual_leave_settlement_id, salary_month)` — stops one settlement from listing the same month twice; no cross-settlement dedup, see table note above for why.
Indexes: `(annual_leave_settlement_id)`.

---

### Calculation Reference (§5) — annual leave payout

| Rule | Formula |
|---|---|
| Annual leave payout (`ANNIVERSARY`/`FIXED_MONTH`, out-of-cycle) | `rate_amount` resolved per `ANNUAL_LEAVE_SETTLEMENTS.rate_basis_used` (above): flat `basic_wage_monthly` for `BASIC_WAGE`; average of the linked severance coverage's `CONTRACT_SEVERANCE_SETTLEMENT_LINES.base_amount` for `AVERAGE_SEVERANCE_BASE`; `AVG(ANNUAL_LEAVE_SETTLEMENT_LINES.base_amount)` across the trailing 12 months for `AVERAGE_12M_PAYROLL`, each line optionally folding in meal allowance/contract severance per that tenant's `avg12m_include_*` toggles (above); `leave_days_paid = total_annual_leave − used_annual_leave`, both snapshotted from `LEAVE_BALANCES` (§09-ess.md) at calc time (which `year` row is still an open item, above); `amount = rate_amount × leave_days_paid`; no BPJS/PPh21 applied; not recovered against the `REGULAR` run |

---

*Prev: ← [06c-meal-allowance.md](06c-meal-allowance.md) · Next: → [06e-maternity-leave.md](06e-maternity-leave.md)*
