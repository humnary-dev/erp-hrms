# Module 4 — Payroll Engine (OT Settlement)

Source: [modules/MOD-04_Payroll_Engine.md](../modules/MOD-04_Payroll_Engine.md) · Depends on: [02-setting.md](02-setting.md), [03-workforce.md](03-workforce.md), [04-roster-shift.md](04-roster-shift.md), [05-time-attendance.md](05-time-attendance.md), [06-payroll.md](06-payroll.md)

> Split out of [06-payroll.md](06-payroll.md) — see that file's intro for the full seven-file map.
> This file covers the off-cycle **excess-OT settlement** flow: the weekly/half-month payout for
> `attendance_records.ot_hour_part2` (excess beyond the legal daily cap), `ot_hours_dayoff` (weekly
> rest day), and `ot_hours_holiday` (public holiday), fully decoupled from `PAY_RUNS`
> (§PAY_RUNS, [06-payroll.md](06-payroll.md)).

Tables: OT_SETTLEMENT_RUNS, OT_SETTLEMENTS, OT_SETTLEMENT_LINES

```mermaid
erDiagram
    OT_SETTLEMENT_RUNS ||--o{ OT_SETTLEMENTS : "contains"
    OT_SETTLEMENTS ||--o{ OT_SETTLEMENT_LINES : "itemizes by day"
    EMPLOYEES ||--o{ OT_SETTLEMENTS : "paid excess OT via"
```

## OT_SETTLEMENT_RUNS

> Header/batch for an off-cycle excess-OT payout — the same run-level container `PAY_RUNS` used to
> provide when `OT_SETTLEMENT` was one of its `run_type`s (§PAY_RUNS, [06-payroll.md](06-payroll.md)),
> now split out on its own since this flow never needed `PAY_RUNS`' statutory `pay_period` rollup or
> 3-level approval chain. Same variable cadence as before — weekly for some factories, half-month for
> others — a tenant just opens a run on whatever `period_start`/`period_end` cadence it actually pays
> on; nothing here assumes a fixed interval.

> **Post-approval governance**, same principle as `PAY_RUNS` (§PAY_RUNS, [06-payroll.md](06-payroll.md)),
> just with a single approver instead of an L1/L2/L3 chain and no `PAYSLIPS` side effect to worry
> about. Once `status = APPROVED` or later, this row and its `OT_SETTLEMENTS` children are frozen
> except `disbursement_status` on the child rows (§OT_SETTLEMENTS below) and `disbursed_at`/
> `disbursement_ref` here, which move once `DISBURSED`. `revoked_by`/`revoked_at`/`revoke_reason`
> (below) lets a manager reopen an `APPROVED` batch back to `DRAFT` for redo — only from `APPROVED`,
> never from `DISBURSED`. `voided_by`/`voided_at`/`void_reason` (below) is the non-reopening
> terminal alternative — cancels the batch outright rather than redoing it.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| period_start / period_end | DATE | The range this settlement run covers |
| run_date | DATE | |
| status | ENUM | DRAFT / CALCULATED / PENDING_APPROVAL / APPROVED / DISBURSED / VOIDED |
| total_employees | INTEGER | Default 0 |
| total_amount | DECIMAL(16,2) | Default 0 — sum of `ot_settlements.amount` for the run |
| approved_by / approved_at | UUID / TIMESTAMPTZ | Single L1 (HR_ADMIN) sign-off — no Finance/CEO level, same reasoning `PAY_RUNS` used to carry for this run_type: the amount is formula-driven and time-critical; **assumption, flag if the factory wants Finance in that loop too** |
| rejected_by / rejected_at / rejection_reason | UUID / TIMESTAMPTZ / TEXT | Sends run back to DRAFT; only valid pre-approval, from `PENDING_APPROVAL`; self-approval prohibited (approver ≠ initiator) — enforced in the API, not just the schema |
| revoked_by / revoked_at / revoke_reason | UUID / TIMESTAMPTZ / TEXT | Manager-authorized reopen of an `APPROVED` batch back to `DRAFT` for redo — only valid from `APPROVED`, never from `DISBURSED`/`VOIDED`; revoker ≠ original approver, enforced in the API |
| voided_by / voided_at / void_reason | UUID / TIMESTAMPTZ / TEXT | Cancels the batch outright (e.g. reversing a `DISBURSED` batch); terminal, not reopenable |
| disbursed_at / disbursement_ref | TIMESTAMPTZ / VARCHAR(80) | Bank transfer batch reference |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(tenant_id, period_start, period_end)` — one settlement run per period per tenant.
Indexes: `(tenant_id, period_start)`; `status`.

## OT_SETTLEMENTS

> Per-employee **summary** for an `OT_SETTLEMENT_RUNS` batch — same narrow-table rationale as
> `PAY_ADVANCES`/`MEAL_ALLOWANCE_SETTLEMENTS`, except the header it hangs off is
> `OT_SETTLEMENT_RUNS` rather than `PAY_RUNS` (§OT_SETTLEMENT_RUNS above) — OT settlement is fully
> decoupled from the rest of payroll now, not just narrow-tabled the way `ADVANCE` still is under
> `PAY_RUNS`; `MEAL_ALLOWANCE_SETTLEMENT` got the identical decoupling treatment, via its own
> `MEAL_ALLOWANCE_SETTLEMENT_RUNS` header (§MEAL_ALLOWANCE_SETTLEMENT_RUNS, [06c-meal-allowance.md](06c-meal-allowance.md)).
> `OT_SETTLEMENT_RUNS` owns the run-level approval, totals, and status. Immutable once the run leaves
> `DRAFT`/`CALCULATED`, with the same `disbursement_status` carve-out as `PAY_LINES`
> (§PAY_LINES, [06-payroll.md](06-payroll.md)) and the same rejection/revoke reopen path
> (§OT_SETTLEMENT_RUNS above). Does not produce a `PAYSLIPS` row — disbursement fields double as the
> receipt. Not recovered against a later `REGULAR` line — once a day's OT is paid here, the
> `*_settled_pay_line_id` stamps on `attendance_records` (§05-time-attendance.md) exclude it from a
> `REGULAR` run's OT aggregation going forward (§PAY_LINES, [06-payroll.md](06-payroll.md), "Open
> item"), rather than this table feeding a deduction column the way `PAY_ADVANCES` does.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| ot_settlement_run_id | UUID | FK → ot_settlement_runs(id) |
| employee_id | UUID | FK → employees(id) |
| emp_code | VARCHAR(30) | Snapshot of `employees.emp_code` at calc time — display-only, not a join key (`emp_code` is mutable under line-scoped schemes, §03-workforce.md), kept here purely so the printed/exported settlement matches whatever code was on the employee's badge and paperwork that period, even if it's since changed |
| line | VARCHAR(10) | Snapshot of `production_lines.code` via the `line_id` on the `POSITION_HISTORY` row (§POSITION_HISTORY, [03-workforce.md](03-workforce.md)) effective as of `pay_from` (below) — not `employees.line_id` at calc time, since that's the employee's *current* line, and the paper-trail purpose here is the line they were actually on for the settled period, which can differ if they transferred since |
| pay_from / pay_to | DATE | This employee's actual settled date range under this run — MIN/MAX `attendance_date` among their `ot_settlement_lines` rows here, which can be narrower than `ot_settlement_runs.period_start`/`period_end` if they had no excess/rest-day/holiday OT on the run's edge days. Calc-time guard: before a new settlement is written, the app checks `pay_from`–`pay_to` against every other `OT_SETTLEMENTS` row for the same `employee_id` and **throws if the ranges overlap** — a coarser, earlier rejection than `OT_SETTLEMENT_LINES`' own app-enforced per-day dedup (§OT_SETTLEMENT_LINES below), which would otherwise only surface the conflict one day at a time. Enforced in the API, not the schema — a DB-level exclusion constraint would need the `btree_gist` extension, not assumed available here |
| amount | DECIMAL(12,2) | App-maintained — `SUM(ot_settlement_lines.amount)` for this employee's rows under this run. Not `GENERATED`, same child-row limitation as `meal_allowance_settlements.amount` |
| bank_name / account_no_masked | VARCHAR(80) / VARCHAR(20) | |
| disbursement_status | VARCHAR(20) | Default PENDING |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(ot_settlement_run_id, employee_id)`.
Indexes: `(ot_settlement_run_id)`; `(employee_id, ot_settlement_run_id)`; `(employee_id, pay_from, pay_to)` — supports the overlap-check query above.

## OT_SETTLEMENT_LINES

> One row per attendance day within an `OT_SETTLEMENT_RUNS` batch's period — the line-item behind
> `OT_SETTLEMENTS.amount`, and the source of truth for keeping a day's excess/holiday OT from being
> paid twice. Same immutability reasoning as `MEAL_ALLOWANCE_SETTLEMENT_LINES` (attendance can be
> corrected after a settlement already paid out, so each day's hours are snapshotted at calc time).
> No FK to `attendance_records` — this table doesn't hold a technical relationship to MOD-03's row
> at all, only the plain values (`attendance_date`, hours) it read from there at calc time; MOD-04
> stays decoupled from MOD-03's internal id scheme. `employee_id` itself isn't stored on this table —
> it's denormalized one level up, on `OT_SETTLEMENTS` (§OT_SETTLEMENTS above), and reached from here
> via `ot_settlement_id`. `UNIQUE (ot_settlement_id, attendance_date)` below stops one settlement
> from listing the same day twice, but the real guarantee — a given employee's day can be settled at
> most once, ever, across every `OT_SETTLEMENT_RUNS` batch — is now enforced in the app via a join
> through `ot_settlement_id` to `OT_SETTLEMENTS.employee_id`, rather than a local natural-key
> constraint; the app's worklist/anti-join queries join the same way. Same app-level-not-schema
> pattern as the `pay_from`/`pay_to` overlap check (§OT_SETTLEMENTS above). No stamp column on
> `attendance_records` for this path either (a `REGULAR` run's aggregation still needs
> `ot_part2_settled_pay_line_id`/`dayoff_settled_pay_line_id`/`holiday_settled_pay_line_id` on
> `attendance_records` itself, since `PAY_LINES` has no per-day rows to anti-join against — see
> those columns' notes in §05-time-attendance.md for why the OT paths aren't symmetric).
> `ot_hour_part2`, `ot_hours_dayoff`, and `ot_hours_holiday` are three independent pay components on
> the same line, same "N components, one row" shape as `MEAL_ALLOWANCE_SETTLEMENT_LINES` — in
> practice `attendance_records` keeps all three mutually exclusive per day (§05-time-attendance.md),
> so only one of the three pay columns below is ever non-zero on a given row. Cambodia pays
> rest-day and public-holiday OT as **flat multipliers of the hourly rate** (200% / 100%
> respectively) — not the tiered Indonesian "OT weekend/holiday" formula this doc otherwise carries
> (§Calculation Reference below) — so `ot_dayoff_pay`/`ot_holiday_pay` are plain same-row `GENERATED`
> columns, simpler than `ot_part2_pay`'s app-computed tiering. `basic_wage_monthly` is snapshotted
> for the same reason as `PAY_ADVANCES.basic_wage_monthly` (§PAY_ADVANCES, [06-payroll.md](06-payroll.md))
> — a later comp change shouldn't retroactively alter a settlement that's already `CALCULATED`. The
> value snapshotted is resolved from `POSITION_HISTORY` (§POSITION_HISTORY, [03-workforce.md](03-workforce.md))
> as of this row's own `attendance_date` — not `EMPLOYEES`'s current denormalized column, and not the
> date the `OT_SETTLEMENT_RUNS` batch actually calculates on, since an out-of-cycle settlement can run
> well after the attendance day and a wage change in between must not retroactively apply to work
> already performed: `overtime_basic_wage_monthly` on the `POSITION_HISTORY` row effective for
> `attendance_date` if set, else that same row's `basic_wage_monthly`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| ot_settlement_id | UUID | FK → ot_settlements(id) |
| attendance_date | DATE | The source day this OT was worked — plain value read from `attendance_records.attendance_date` at calc time, no FK; see table note above on why |
| ot_hour_part2 | DECIMAL(5,2) | Snapshot of that day's `attendance_records.ot_hour_part2` |
| ot_hours_dayoff | DECIMAL(5,2) | Snapshot of that day's `attendance_records.ot_hours_dayoff` (weekly rest day, e.g. Sunday) |
| ot_hours_holiday | DECIMAL(5,2) | Snapshot of that day's `attendance_records.ot_hours_holiday` (public holiday) |
| basic_wage_monthly | DECIMAL(12,2) | Snapshot resolved from `POSITION_HISTORY` as of this row's `attendance_date` — `overtime_basic_wage_monthly` if set on that row, else `basic_wage_monthly` (see table note above) |
| hourly_rate | DECIMAL(12,2) | GENERATED — `basic_wage_monthly ÷ 173` (§Calculation Reference "Hourly rate" below; fixed allowances omitted from the base here — same simplification the existing Hourly Rate formula already carries, not a new assumption) |
| ot_part2_pay | DECIMAL(12,2) | App-computed from `ot_hour_part2` and `hourly_rate` per §Calculation Reference "OT weekday" tiering below. Where exactly `ot_hour_part2`'s hours fall in that tiering depends on how much of the day's `ot_hour_part1` already consumed the 1.5× first hour — pre-existing ambiguity this doc doesn't fully resolve elsewhere either |
| ot_dayoff_pay | DECIMAL(12,2) | GENERATED — `ot_hours_dayoff × hourly_rate × 2.0` (§Calculation Reference "OT rest day (Cambodia)" below) |
| ot_holiday_pay | DECIMAL(12,2) | GENERATED — `ot_hours_holiday × hourly_rate × 1.0`, on top of that day's already-paid holiday wage which this table doesn't touch (§Calculation Reference "OT public holiday (Cambodia)" below) |
| meal_allowance | DECIMAL(12,2) | Default 0 — the OT-session meal allowance for this day, paid alongside the settlement itself rather than left for a later `MEAL_ALLOWANCE_SETTLEMENT`/`REGULAR` run to pick up; same `OT_MEAL_ALLOWANCE` `tbl_payment_setting` value/formula that `MEAL_ALLOWANCE_SETTLEMENT_LINES.over_time_meal` uses (§TBL_PAYMENT_SETTING, [02-setting.md](02-setting.md); §MEAL_ALLOWANCE_SETTLEMENT_LINES, [06c-meal-allowance.md](06c-meal-allowance.md)), computed independently here since a day settled through `OT_SETTLEMENT_RUNS` may never reach a meal-allowance settlement at all. **Open item**: nothing currently stops the same day's OT meal from also being paid via `MEAL_ALLOWANCE_SETTLEMENT_LINES.over_time_meal` if that tenant also runs `MEAL_ALLOWANCE_SETTLEMENT` — no cross-table exclusion exists yet, unlike the `attendance_records` stamp columns that guard `PAY_LINES` vs. `OT_SETTLEMENT_LINES`; flag if a tenant runs both flows |
| amount | DECIMAL(12,2) | GENERATED — `ot_part2_pay + ot_dayoff_pay + ot_holiday_pay + meal_allowance` |
| calculated_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

UNIQUE `(ot_settlement_id, attendance_date)` — prevents a duplicate day within one settlement; the cross-run "at most once, ever, per employee" guarantee is app-enforced via a join to `OT_SETTLEMENTS.employee_id` (see table note above), not a DB constraint.
Indexes: `(ot_settlement_id)`; `(attendance_date)` — supports the join-based dedup/worklist queries.

---

### Calculation Reference (§5) — OT settlement

| Rule | Formula |
|---|---|
| Hourly rate | (1/173) × (basic wage + fixed allowances) |
| OT weekday | Hour 1: 1.5×; hours 2–7: 2.0× hourly rate |
| OT weekend/holiday *(Indonesian, PP 35/2021 — inherited placeholder, not what Cambodia's OT settlement actually uses; see the two Cambodia rows below)* | Hours 1–8: 2.0×; hour 9: 3.0×; hour 10+: 4.0× |
| OT rest day (Cambodia) | Flat 200% (×2.0) of hourly rate, no tiering — e.g. Sunday work under `ot_hours_dayoff` |
| OT public holiday (Cambodia) | Flat 100% (×1.0) of hourly rate, no tiering, **in addition to** that day's already-paid holiday wage (paid whether worked or not, handled elsewhere — not part of this OT calc, no double-count) — `ot_hours_holiday` |
| OT settlement (out-of-cycle) | Per attendance day: `OT_SETTLEMENT_LINES.hourly_rate = basic_wage_monthly ÷ 173`; `ot_part2_pay` from `ot_hour_part2` per "OT weekday" tiering above; `ot_dayoff_pay`/`ot_holiday_pay` from `ot_hours_dayoff`/`ot_hours_holiday` per the two Cambodia rows above; `amount = ot_part2_pay + ot_dayoff_pay + ot_holiday_pay`; `OT_SETTLEMENTS.amount = SUM` of those rows for the `OT_SETTLEMENT_RUNS` batch's `period_start`–`period_end`; not recovered against the `REGULAR` run — a settled day is simply excluded from that run's own `ot_hour_part2_hours`/`ot_hours_dayoff_hours`/`ot_hours_holiday_hours` aggregation instead |

---

*Prev: ← [06-payroll.md](06-payroll.md) · Next: → [06c-meal-allowance.md](06c-meal-allowance.md)*
