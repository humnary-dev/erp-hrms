# Module 4 — Payroll Engine (Meal Allowance Settlement)

Source: [modules/MOD-04_Payroll_Engine.md](../modules/MOD-04_Payroll_Engine.md) · Depends on: [02-setting.md](02-setting.md), [03-workforce.md](03-workforce.md), [04-roster-shift.md](04-roster-shift.md), [05-time-attendance.md](05-time-attendance.md), [06-payroll.md](06-payroll.md)

> Split out of [06-payroll.md](06-payroll.md) — see that file's intro for the full seven-file map.
> This file covers the off-cycle **meal allowance settlement** flow, fully decoupled from `PAY_RUNS`
> (§PAY_RUNS, [06-payroll.md](06-payroll.md)), structurally close to
> [06b-ot-settlement.md](06b-ot-settlement.md)'s OT settlement flow.

Tables: MEAL_ALLOWANCE_SETTLEMENT_RUNS, MEAL_ALLOWANCE_SETTLEMENTS, MEAL_ALLOWANCE_SETTLEMENT_LINES

```mermaid
erDiagram
    MEAL_ALLOWANCE_SETTLEMENT_RUNS ||--o{ MEAL_ALLOWANCE_SETTLEMENTS : "contains"
    MEAL_ALLOWANCE_SETTLEMENTS ||--o{ MEAL_ALLOWANCE_SETTLEMENT_LINES : "itemizes by day"
    ATTENDANCE_RECORDS ||--o| MEAL_ALLOWANCE_SETTLEMENT_LINES : "settled via attendance_record_id"
    EMPLOYEES ||--o{ MEAL_ALLOWANCE_SETTLEMENTS : "paid meal allowance via"
```

## MEAL_ALLOWANCE_SETTLEMENT_RUNS

> Header/batch for an off-cycle meal allowance payout — the same run-level container `PAY_RUNS`
> used to provide when `MEAL_ALLOWANCE_SETTLEMENT` was one of its `run_type`s (§PAY_RUNS, [06-payroll.md](06-payroll.md)),
> now split out on its own since this flow never needed `PAY_RUNS`' statutory `pay_period` rollup
> or 3-level approval chain. Same variable cadence as before — weekly for some factories, every
> 15/16 days for others — a tenant just opens a run on whatever `period_start`/`period_end` cadence
> it actually pays on; nothing here assumes a fixed interval. Structurally identical to
> `OT_SETTLEMENT_RUNS` (§OT_SETTLEMENT_RUNS, [06b-ot-settlement.md](06b-ot-settlement.md)) — same
> split, same reasoning, just for the meal allowance flow instead of the OT one, including the same
> post-approval governance (revoke/void columns below) covered in full under that section.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| period_start / period_end | DATE | The range this settlement run covers |
| run_date | DATE | |
| status | ENUM | DRAFT / CALCULATED / PENDING_APPROVAL / APPROVED / DISBURSED / VOIDED |
| total_employees | INTEGER | Default 0 |
| total_amount | DECIMAL(16,2) | Default 0 — sum of `meal_allowance_settlements.amount` for the run |
| approved_by / approved_at | UUID / TIMESTAMPTZ | Single L1 (HR_ADMIN) sign-off — no Finance/CEO level, same reasoning `PAY_RUNS` used to carry for this run_type: the amount is formula-driven and time-critical; **assumption, flag if the factory wants Finance in that loop too** |
| rejected_by / rejected_at / rejection_reason | UUID / TIMESTAMPTZ / TEXT | Sends run back to DRAFT; only valid pre-approval, from `PENDING_APPROVAL`; self-approval prohibited (approver ≠ initiator) — enforced in the API, not just the schema |
| revoked_by / revoked_at / revoke_reason | UUID / TIMESTAMPTZ / TEXT | Manager-authorized reopen of an `APPROVED` batch back to `DRAFT` for redo — only valid from `APPROVED`, never from `DISBURSED`/`VOIDED`; revoker ≠ original approver, enforced in the API |
| voided_by / voided_at / void_reason | UUID / TIMESTAMPTZ / TEXT | Cancels the batch outright (e.g. reversing a `DISBURSED` batch); terminal, not reopenable |
| disbursed_at / disbursement_ref | TIMESTAMPTZ / VARCHAR(80) | Bank transfer batch reference |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(tenant_id, period_start, period_end)` — one settlement run per period per tenant.
Indexes: `(tenant_id, period_start)`; `status`.

## MEAL_ALLOWANCE_SETTLEMENTS

> Per-employee **summary** for a `MEAL_ALLOWANCE_SETTLEMENT_RUNS` batch — same narrow-table
> rationale as `PAY_ADVANCES`, since a meal-allowance-only payout has none of `PAY_LINES`'
> statutory columns; the header it hangs off is `MEAL_ALLOWANCE_SETTLEMENT_RUNS` rather than
> `PAY_RUNS` (§MEAL_ALLOWANCE_SETTLEMENT_RUNS above) — meal allowance settlement is fully decoupled
> from the rest of payroll now, same as OT settlement. `MEAL_ALLOWANCE_SETTLEMENT_RUNS` owns the
> run-level approval chain, totals, and status. Immutable once the run leaves `DRAFT`/`CALCULATED`,
> with the same `disbursement_status` carve-out and rejection/revoke reopen path as `OT_SETTLEMENTS`
> (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md); §MEAL_ALLOWANCE_SETTLEMENT_RUNS
> above). Does not produce a `PAYSLIPS` row — disbursement fields here double as the receipt. Unlike
> `PAY_ADVANCES`, this amount is **not** recovered against a later `REGULAR` line — it's a separate
> benefit paid in full through its own channel, not a prepayment against basic wage, so `pay_lines`
> needs no deduction column for it (see `meal_allowance` note under §PAY_LINES, [06-payroll.md](06-payroll.md)).
> `amount` is no longer a flat `rate × days_present` — meal entitlement varies by *what kind* of
> hours were worked that day (normal / legal OT / excess OT / weekend-holiday OT, per the factory's
> practice of an extra meal for OT sessions), so the real calculation happens per day in
> `MEAL_ALLOWANCE_SETTLEMENT_LINES` below and rolls up here.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| meal_allowance_settlement_run_id | UUID | FK → meal_allowance_settlement_runs(id) |
| employee_id | UUID | FK → employees(id) |
| emp_code | VARCHAR(30) | Snapshot of `employees.emp_code` at calc time — same paper-trail purpose as `OT_SETTLEMENTS.emp_code` (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)): display-only, not a join key, kept so the printed/exported settlement matches whatever code was on the employee's paperwork that period even if `emp_code` has since changed (§03-workforce.md) |
| line | VARCHAR(10) | Snapshot of `production_lines.code` via the `line_id` on the `POSITION_HISTORY` row effective as of `pay_from` (below), not `employees.line_id` at calc time — same reasoning as `OT_SETTLEMENTS.line` (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)) |
| pay_from / pay_to | DATE | This employee's actual settled date range under this run — MIN/MAX `attendance_date` among their `meal_allowance_settlement_lines` rows here, which can be narrower than `meal_allowance_settlement_runs.period_start`/`period_end` if they had no settleable days on the run's edge dates. Same calc-time guard as `OT_SETTLEMENTS.pay_from`/`pay_to` (§OT_SETTLEMENTS, [06b-ot-settlement.md](06b-ot-settlement.md)): before a new settlement is written, the app checks `pay_from`–`pay_to` against every other `MEAL_ALLOWANCE_SETTLEMENTS` row for the same `employee_id` and **throws if the ranges overlap**, on top of `MEAL_ALLOWANCE_SETTLEMENT_LINES`' own `UNIQUE (attendance_record_id)` day-level dedup (§MEAL_ALLOWANCE_SETTLEMENT_LINES below). Enforced in the API, not the schema |
| amount | DECIMAL(12,2) | App-maintained — `SUM(meal_allowance_settlement_lines.amount)` for this employee's rows under this run. Not `GENERATED`: Postgres can't compute a column from child rows, same limitation as `attendance_records.status` (§05-time-attendance.md) |
| bank_name / account_no_masked | VARCHAR(80) / VARCHAR(20) | |
| disbursement_status | VARCHAR(20) | Default PENDING |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(meal_allowance_settlement_run_id, employee_id)`.
Indexes: `(meal_allowance_settlement_run_id)`; `(employee_id, meal_allowance_settlement_run_id)`; `(employee_id, pay_from, pay_to)` — supports the overlap-check query above.

## MEAL_ALLOWANCE_SETTLEMENT_LINES

> One row per attendance day within a `MEAL_ALLOWANCE_SETTLEMENT_RUNS` batch's period — the
> line-item behind `MEAL_ALLOWANCE_SETTLEMENTS.amount`. Exists because attendance can be corrected
> *after* a settlement already paid out (§ATTENDANCE_RECORDS post-lock override,
> [05-time-attendance.md](05-time-attendance.md)) — this table snapshots each day's hour breakdown
> at calc time so a later attendance edit can't silently change what was already disbursed; only a
> still-`DRAFT` run's recalculation reads live attendance again. `employee_id` itself isn't stored
> on this table — it's denormalized one level up, on `MEAL_ALLOWANCE_SETTLEMENTS` (§MEAL_ALLOWANCE_SETTLEMENTS
> above), and reached from here via `meal_allowance_settlement_id`; unlike `OT_SETTLEMENT_LINES`
> (§OT_SETTLEMENT_LINES, [06b-ot-settlement.md](06b-ot-settlement.md)), that's a pure denormalization
> cleanup, not a dedup-mechanism change — this table's `UNIQUE (attendance_record_id)` below never
> needed `employee_id` in the first place, since `attendance_record_id` already pins the row to one
> employee's one day. The five hour buckets mirror where the source data actually lives:
> `normal_hours`, `ot_hours_dayoff`, and `ot_hours_holiday` are read off that day's
> `attendance_segments`/`attendance_records` (§05-time-attendance.md, same split as
> `OT_SETTLEMENT_LINES` uses — rest day and public holiday are kept apart there because Cambodia
> pays them at different rates, and this table's `context` object mirrors that same shape rather
> than inventing a separate one), `ot_hour_part1`/`ot_hour_part2` are copied straight from that
> day's `attendance_records` columns of the same name — legal-cap OT vs. OT beyond it.
> Double-settlement is prevented from this side only — `UNIQUE (attendance_record_id)`
> below means a given day can appear in at most one row here, ever, across every
> `MEAL_ALLOWANCE_SETTLEMENT_RUNS` batch; a worklist query is an anti-join against this table
> (`attendance_records` rows with no matching `attendance_record_id` here), not a stamped column on
> `attendance_records` itself. Deliberately not mirroring `ot_part2_settled_pay_line_id`'s
> stamp-on-the-parent pattern — that column exists because `ot_hour_part2` is itself an
> attendance-side compliance field (`exceeds_legal_ot` reads it directly); meal allowance has no
> equivalent reason for `attendance_records`/MOD-03 to know it was settled, so MOD-04 keeps that
> bookkeeping to itself. `amount = lunch_allowance + over_time_meal` — the two `tbl_payment_setting`
> codes this table combines (`MEAL_ALLOWANCE` "lunch" and `OT_MEAL_ALLOWANCE`, §02-setting.md).
> Some factories pay only the OT component out-of-cycle and leave lunch in the `REGULAR` run instead
> — for those tenants `lunch_allowance_base`/`lunch_allowance` just stay 0 here, same
> zero-means-opt-out pattern as `PAY_ADVANCES.position_bonus`/`skill_bonus`. Neither `lunch_allowance`
> nor `over_time_meal` hardcodes an eligibility rule — each is whatever that tenant's `MEAL_ALLOWANCE`/
> `OT_MEAL_ALLOWANCE` `tbl_payment_setting.formula` returns (sandboxed JS, contract defined on
> `tbl_payment_setting.formula` in 02-setting.md), so one factory's "lunch if `normal_hours >= 4`"
> and another's "lunch only on a full `standard_hours_per_day`" — or "OT meal flat `0.5`" vs.
> "`ot_hour_part1 × 0.25`" — are all just different formula text on the same two columns, not schema
> differences. `lunch_allowance_formula_version`/`ot_meal_formula_version` snapshot which version ran,
> same immutability reason `tbl_payment_setting.formula_version` exists at all: a later formula edit
> must not silently recompute an already-disbursed settlement.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| meal_allowance_settlement_id | UUID | FK → meal_allowance_settlements(id) |
| attendance_record_id | UUID | FK → attendance_records(id) — source day, for traceability back to the exact attendance state this was calculated from |
| attendance_date | DATE | Denormalized from `attendance_records.attendance_date` |
| normal_hours | DECIMAL(5,2) | That day's regular hours (from `attendance_segments`) |
| ot_hour_part1 | DECIMAL(4,2) | Snapshot of that day's `attendance_records.ot_hour_part1` — legal daily OT (≤2h) |
| ot_hour_part2 | DECIMAL(5,2) | Snapshot of that day's `attendance_records.ot_hour_part2` — OT beyond the legal cap |
| ot_hours_dayoff | DECIMAL(5,2) | Snapshot of that day's `attendance_records.ot_hours_dayoff` (weekly rest day) — its own meal-entitlement bucket, not part of `ot_hour_part1`/`ot_hour_part2` |
| ot_hours_holiday | DECIMAL(5,2) | Snapshot of that day's `attendance_records.ot_hours_holiday` (public holiday) — same reasoning, kept apart from `ot_hours_dayoff` since a factory's meal formula may treat the two differently |
| standard_hours_per_day | DECIMAL(4,2) | Snapshot of the employee's `tbl_shift.working_hour_per_day` (§03-workforce.md) at calc time — the "must be a full day" input some factories' `MEAL_ALLOWANCE` formula checks `normal_hours` against |
| lunch_allowance_base | DECIMAL(12,2) | Default 0 — snapshot of the employee's active `MEAL_ALLOWANCE` (`tbl_employee_payment_setting.value`) at calc time; 0 for a tenant that leaves lunch in the `REGULAR` run's `pay_lines.meal_allowance` instead of bundling it here |
| lunch_allowance_formula_version | SMALLINT | Nullable — snapshot of `tbl_payment_setting.formula_version` for `MEAL_ALLOWANCE` at calc time, if that tenant's `calc_type = FORMULA`; NULL when `FIXED_AMOUNT` |
| ot_meal_base | DECIMAL(12,2) | Snapshot of the employee's active `OT_MEAL_ALLOWANCE` (`tbl_employee_payment_setting.value`) at calc time |
| ot_meal_formula_version | SMALLINT | Nullable — same pattern as `lunch_allowance_formula_version`, for `OT_MEAL_ALLOWANCE` |
| lunch_allowance | DECIMAL(12,2) | App-computed — `FIXED_AMOUNT` ? `lunch_allowance_base` : that tenant's `MEAL_ALLOWANCE` formula run against `({ normal_hours, ot_hour_part1, ot_hour_part2, ot_hours_dayoff, ot_hours_holiday, standard_hours_per_day }, lunch_allowance_base)` (§TBL_PAYMENT_SETTING, [02-setting.md](02-setting.md)) |
| over_time_meal | DECIMAL(12,2) | App-computed — same contract, against `OT_MEAL_ALLOWANCE`'s formula and `ot_meal_base` |
| amount | DECIMAL(12,2) | GENERATED — `lunch_allowance + over_time_meal`. Still same-row `GENERATED` since the formula evaluation already happened at the app layer before insert; only the sum is SQL's job |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(attendance_record_id)` — a day can be settled at most once, full stop; this alone also satisfies `(meal_allowance_settlement_id, attendance_record_id)` uniqueness, so no separate compound constraint is needed.
Indexes: `(meal_allowance_settlement_id)`; `(attendance_date)`.

---

### Calculation Reference (§5) — meal allowance settlement

| Rule | Formula |
|---|---|
| Meal allowance settlement (out-of-cycle) | Per attendance day: `lunch_allowance`/`over_time_meal` = that tenant's `MEAL_ALLOWANCE`/`OT_MEAL_ALLOWANCE` `tbl_payment_setting.formula(context, base)` (per-tenant JS — see §MEAL_ALLOWANCE_SETTLEMENT_LINES above and §TBL_PAYMENT_SETTING, [02-setting.md](02-setting.md) for the contract), or the flat `base` value if that code's `calc_type = FIXED_AMOUNT`; `MEAL_ALLOWANCE_SETTLEMENT_LINES.amount = lunch_allowance + over_time_meal`; `MEAL_ALLOWANCE_SETTLEMENTS.amount = SUM` of those rows for the `MEAL_ALLOWANCE_SETTLEMENT_RUNS` batch's `period_start`–`period_end`; no BPJS/PPh21 applied; not recovered against the `REGULAR` run |

---

*Prev: ← [06b-ot-settlement.md](06b-ot-settlement.md) · Next: → [06d-annual-leave.md](06d-annual-leave.md)*
