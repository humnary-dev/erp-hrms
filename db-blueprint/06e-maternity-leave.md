# Module 4 — Payroll Engine (Maternity Leave Payment)

Source: [modules/MOD-04_Payroll_Engine.md](../modules/MOD-04_Payroll_Engine.md) · Depends on: [02-setting.md](02-setting.md), [03-workforce.md](03-workforce.md), [04-roster-shift.md](04-roster-shift.md), [05-time-attendance.md](05-time-attendance.md), [06-payroll.md](06-payroll.md), [06d-annual-leave.md](06d-annual-leave.md)

> Split out of [06-payroll.md](06-payroll.md) — see that file's intro for the full seven-file map.
> This file covers Cambodia's statutory **maternity leave payment**: its
> event-driven (not cadence-based) out-of-cycle settlement flow. `MATERNITY_LEAVE_PAYMENT_SETTING`
> (the tenant policy/rate config) moved to [02-setting.md](02-setting.md).

Tables: MATERNITY_LEAVE_SETTLEMENT_RUNS, MATERNITY_LEAVE_SETTLEMENTS, MATERNITY_LEAVE_SETTLEMENT_LINES

```mermaid
erDiagram
    MATERNITY_LEAVE_SETTLEMENT_RUNS ||--o{ MATERNITY_LEAVE_SETTLEMENTS : "contains"
    MATERNITY_LEAVE_SETTLEMENTS ||--o{ MATERNITY_LEAVE_SETTLEMENT_LINES : "derives rate from"
    EMPLOYEES ||--o{ MATERNITY_LEAVE_SETTLEMENTS : "paid maternity leave via"
```

## MATERNITY_LEAVE_SETTLEMENT_RUNS

> Header/batch for the out-of-cycle maternity leave payout `MATERNITY_LEAVE_PAYMENT_SETTING.is_separated
> = true` triggers (§MATERNITY_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)). Unlike every other `*_SETTLEMENT_RUNS` table in this doc, this one isn't
> cadence-based (weekly/half-month) or anniversary/fixed-month — it's **event-driven**, off an
> approved `LEAVE_REQUESTS` row with `leave_type_id` resolving to `MATERNITY`
> (§05-time-attendance.md), so a tenant opens a run whenever it has maternity leaves to settle, not
> on a fixed schedule. `period_start`/`period_end` bound which leave requests (by `date_from`) this
> run is allowed to claim. Same structural split and same post-approval governance (`revoked_by`/
> `voided_by` below) as every other settlement-run table in this module.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| period_start / period_end | DATE | Bounds which maternity `LEAVE_REQUESTS` (by `date_from`) this run is settling — see table note above |
| run_date | DATE | |
| status | ENUM | DRAFT / CALCULATED / PENDING_APPROVAL / APPROVED / DISBURSED / VOIDED |
| total_employees | INTEGER | Default 0 |
| total_amount | DECIMAL(16,2) | Default 0 — sum of `maternity_leave_settlements.amount` for the run |
| approved_by / approved_at | UUID / TIMESTAMPTZ | Single L1 (HR_ADMIN) sign-off, same reasoning as the other settlement-run tables in this module; **assumption, flag if the factory wants Finance in that loop too** |
| rejected_by / rejected_at / rejection_reason | UUID / TIMESTAMPTZ / TEXT | Sends run back to DRAFT; only valid pre-approval, from `PENDING_APPROVAL`; self-approval prohibited (approver ≠ initiator) — enforced in the API, not just the schema |
| revoked_by / revoked_at / revoke_reason | UUID / TIMESTAMPTZ / TEXT | Manager-authorized reopen of an `APPROVED` batch back to `DRAFT` for redo — only valid from `APPROVED`, never from `DISBURSED`/`VOIDED`; revoker ≠ original approver, enforced in the API |
| voided_by / voided_at / void_reason | UUID / TIMESTAMPTZ / TEXT | Cancels the batch outright (e.g. reversing a `DISBURSED` batch); terminal, not reopenable |
| disbursed_at / disbursement_ref | TIMESTAMPTZ / VARCHAR(80) | Bank transfer batch reference |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(tenant_id, period_start, period_end)` — one settlement run per period per tenant.
Indexes: `(tenant_id, period_start)`; `status`.

## MATERNITY_LEAVE_SETTLEMENTS

> Per-employee **summary** for a `MATERNITY_LEAVE_SETTLEMENT_RUNS` batch — same narrow-table
> rationale and same `emp_code`/`line` paper-trail columns as the other settlement-summary tables
> in this module. `leave_request_id` pins this settlement to one specific `LEAVE_REQUESTS` row
> (§05-time-attendance.md) rather than just the employee, same reasoning as
> `CONTRACT_SEVERANCE_SETTLEMENTS.employee_contract_id` — an employee can have more than one
> maternity leave over a career, and each is its own entitlement, never a running total across them.
> `seniority_years_at_leave` snapshots the eligibility check itself (tenure at `leave_requests.date_from`,
> derived from `employees.join_date`, §03-workforce.md) against `MATERNITY_LEAVE_PAYMENT_SETTING.min_seniority_years`
> at calc time — an audit trail for *why* this settlement was allowed to exist at all, immutable even
> if the config's threshold later changes. `rate_amount` is `AVG(maternity_leave_settlement_lines.base_amount)`
> across the trailing 12 months (§MATERNITY_LEAVE_SETTLEMENT_LINES below), app-computed once and
> written here, same pattern as `ANNUAL_LEAVE_SETTLEMENTS.rate_amount` (§ANNUAL_LEAVE_SETTLEMENTS,
> [06d-annual-leave.md](06d-annual-leave.md)). `payment_multiplier` snapshots
> `MATERNITY_LEAVE_PAYMENT_SETTING.payment_multiplier` (default 1.5 — 3 months × 50%, see that
> table's note, §MATERNITY_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)) at calc time, same immutability reasoning as `rate_basis_used` elsewhere in
> this module. `amount = rate_amount × payment_multiplier` — a flat multiplier of the average, **not**
> prorated by `leave_days_paid`; that column is still recorded, from `leave_requests.date_from`–
> `date_to` for the linked row, but purely for record-keeping/eligibility evidence now, not as an
> input to `amount` — see `MATERNITY_LEAVE_PAYMENT_SETTING`'s open item (§MATERNITY_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)) on what should happen
> when actual days taken fall meaningfully short of the ~90-day statutory term this multiplier
> assumes. Does not produce a `PAYSLIPS` row — disbursement fields double as the receipt, same as the
> other settlement tables.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| maternity_leave_settlement_run_id | UUID | FK → maternity_leave_settlement_runs(id) |
| employee_id | UUID | FK → employees(id) |
| leave_request_id | UUID | FK → leave_requests(id) (§05-time-attendance.md) — the specific maternity leave instance this settlement is for |
| emp_code | VARCHAR(30) | Snapshot of `employees.emp_code` at calc time — same paper-trail purpose as `OT_SETTLEMENTS.emp_code` (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)) |
| line | VARCHAR(10) | Snapshot of `production_lines.code` via the `line_id` on the `POSITION_HISTORY` row effective as of `leave_requests.date_from` — not `employees.line_id` at calc time, same reasoning as `OT_SETTLEMENTS.line` (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)); same anchor date as `seniority_years_at_leave` below |
| seniority_years_at_leave | DECIMAL(4,1) | Snapshot of tenure at `leave_requests.date_from`, checked against `MATERNITY_LEAVE_PAYMENT_SETTING.min_seniority_years` at calc time — see table note above |
| rate_amount | DECIMAL(12,2) | `AVG(maternity_leave_settlement_lines.base_amount)` across the trailing 12 months — see table note above |
| payment_multiplier | DECIMAL(4,2) | Snapshot of `MATERNITY_LEAVE_PAYMENT_SETTING.payment_multiplier` (default 1.5) at calc time — see table note above |
| leave_days_paid | DECIMAL(5,1) | From `leave_requests.date_from`–`date_to` for the linked row — record-keeping only, not an input to `amount`; see table note above |
| amount | DECIMAL(12,2) | GENERATED — `rate_amount × payment_multiplier` |
| bank_name / account_no_masked | VARCHAR(80) / VARCHAR(20) | |
| disbursement_status | VARCHAR(20) | Default PENDING |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(maternity_leave_settlement_run_id, leave_request_id)`.
Indexes: `(maternity_leave_settlement_run_id)`; `(employee_id, maternity_leave_settlement_run_id)`; `(leave_request_id)`.

## MATERNITY_LEAVE_SETTLEMENT_LINES

> The "list of the last 12 months of salary" behind a maternity leave settlement's `rate_amount` —
> same purpose, same "evidence, not payment" reasoning, and same no-cross-settlement-dedup logic as
> `ANNUAL_LEAVE_SETTLEMENT_LINES` (§ANNUAL_LEAVE_SETTLEMENT_LINES, [06d-annual-leave.md](06d-annual-leave.md));
> the same calendar month can legitimately appear across multiple different settlements (a different
> employee's maternity leave, or this employee's next pregnancy years later) with no double-payment
> risk, since nothing here pays out on its own. One difference from that table: there's no
> `BASIC_WAGE`/`AVERAGE_SEVERANCE_BASE` alternative that skips this table entirely — every
> `MATERNITY_LEAVE_SETTLEMENTS` row has exactly 12 (or however many exist so far, per the same
> under-12-months assumption `ANNUAL_LEAVE_PAYMENT_SETTING` makes, §ANNUAL_LEAVE_PAYMENT_SETTING,
> [02-setting.md](02-setting.md)) of these rows, since the average is the only
> calculation this flow has. `annual_leave_payment_amount` here (unlike on
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES`/`ANNUAL_LEAVE_SETTLEMENT_LINES`) is a real, sourceable
> component — that month's `ANNUAL_LEAVE_SETTLEMENTS.amount` attributable to this employee, when
> `avg12m_include_annual_leave_payment = true` (§MATERNITY_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| maternity_leave_settlement_id | UUID | FK → maternity_leave_settlements(id) |
| salary_month | VARCHAR(7) | YYYY-MM — one of the trailing 12 calendar months this average covers |
| payroll_amount | DECIMAL(12,2) | That month's `PAY_LINES.gross_pay` (§PAY_LINES, [06-payroll.md](06-payroll.md)) |
| meal_allowance_amount | DECIMAL(12,2) | Default 0 — only populated when `avg12m_include_meal_allowance = true`, see table note above |
| contract_severance_amount | DECIMAL(12,2) | Default 0 — only populated when `avg12m_include_contract_severance = true` |
| annual_leave_payment_amount | DECIMAL(12,2) | Default 0 — only populated when `avg12m_include_annual_leave_payment = true`, see table note above |
| base_amount | DECIMAL(12,2) | GENERATED — `payroll_amount + meal_allowance_amount + contract_severance_amount + annual_leave_payment_amount` |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(maternity_leave_settlement_id, salary_month)` — stops one settlement from listing the same month twice; no cross-settlement dedup, see table note above for why.
Indexes: `(maternity_leave_settlement_id)`.

---

### Calculation Reference (§5) — maternity leave payment

| Rule | Formula |
|---|---|
| Maternity leave payment (Cambodia, out-of-cycle, seniority ≥ 1 year) | Per maternity `LEAVE_REQUESTS` row: `MATERNITY_LEAVE_SETTLEMENT_LINES.base_amount = payroll_amount + meal_allowance_amount + contract_severance_amount + annual_leave_payment_amount` per trailing month, each optional component per that tenant's `avg12m_include_*` toggle (§MATERNITY_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)); `MATERNITY_LEAVE_SETTLEMENTS.rate_amount = AVG(base_amount)` across the trailing 12 months; `amount = rate_amount × payment_multiplier` (`payment_multiplier` default 1.5 — statutory 3 months × 50% of average wage, flat, not prorated by actual days taken — §MATERNITY_LEAVE_PAYMENT_SETTING, [02-setting.md](02-setting.md)); eligibility requires `seniority_years_at_leave ≥ min_seniority_years` (default 1.0); no BPJS/PPh21 applied; not recovered against the `REGULAR` run |

---

*Prev: ← [06d-annual-leave.md](06d-annual-leave.md) · Next: → [06f-contract-severance.md](06f-contract-severance.md)*
