# Settings — Tenant Payment & Payroll Policy Configuration

Source: [modules/MOD-01_HRM_Workforce.md](../modules/MOD-01_HRM_Workforce.md), [modules/MOD-04_Payroll_Engine.md](../modules/MOD-04_Payroll_Engine.md) · Depends on: [01-core-shared.md](01-core-shared.md)

> Tenant-wide payment/payroll **configuration** tables, collected here out of their originating
> module files: `TBL_PAYMENT_SETTING`/`TBL_COMPANY_PAYMENT_SETTING` out of
> [03-workforce.md](03-workforce.md) (MOD-01), and `ANNUAL_LEAVE_PAYMENT_SETTING`/
> `MATERNITY_LEAVE_PAYMENT_SETTING`/`CONTRACT_SEVERANCE_SETTING`/`SENIORITY_PAYMENT_SETTING` out of the
> payroll off-cycle settlement files (MOD-04: [06d-annual-leave.md](06d-annual-leave.md),
> [06e-maternity-leave.md](06e-maternity-leave.md), [06f-contract-severance.md](06f-contract-severance.md),
> [06g-seniority_payment.md](06g-seniority_payment.md)).
> **Per-employee assigned** values (`TBL_EMPLOYEE_PAYMENT_SETTING`) stay in
> [03-workforce.md](03-workforce.md) next to `EMPLOYEES` — only tenant-wide catalogs, defaults, and
> policy config live here. Each table's settlement/run tables stay in their original file; only the
> tenant config header row moved.

Tables: TBL_PAYMENT_SETTING, TBL_COMPANY_PAYMENT_SETTING, ANNUAL_LEAVE_PAYMENT_SETTING, ANNUAL_LEAVE_ENTITLE_SETTING, SENIORITY_BONUS_SETTING, SALARY_TAX_SETTING, MATERNITY_LEAVE_PAYMENT_SETTING, CONTRACT_SEVERANCE_SETTING, SENIORITY_PAYMENT_SETTING, PROFILE_SETTING

```mermaid
erDiagram
    TENANTS ||--o{ TBL_PAYMENT_SETTING : "catalog for"
    TBL_PAYMENT_SETTING ||--o{ TBL_COMPANY_PAYMENT_SETTING : "tenant default via"
    TENANTS ||--|| ANNUAL_LEAVE_PAYMENT_SETTING : "configures"
    TENANTS ||--o{ ANNUAL_LEAVE_ENTITLE_SETTING : "tiers for"
    TENANTS ||--o{ SENIORITY_BONUS_SETTING : "tiers for"
    TENANTS ||--o{ SALARY_TAX_SETTING : "brackets for"
    TENANTS ||--|| MATERNITY_LEAVE_PAYMENT_SETTING : "configures"
    TENANTS ||--|| CONTRACT_SEVERANCE_SETTING : "configures"
    TENANTS ||--|| SENIORITY_PAYMENT_SETTING : "configures"
    TENANTS ||--|| PROFILE_SETTING : "configures"
```

## TBL_PAYMENT_SETTING

> Tenant-wide catalog of pay components (earnings **and** deductions — Cambodia factory context).
> Replaces `COMPENSATION_HISTORY`'s fixed allowance columns with a configurable, extensible list.
> Typical `code`s: `BASIC_WAGE`, `OVERTIME_WAGE`, `SUNDAY_WAGE`, `HOLIDAY_WAGE`,
> `OT_MEAL_ALLOWANCE`, `MEAL_ALLOWANCE` (lunch), `TRANSPORTATION_ALLOWANCE`,
> `ATTENDANCE_ALLOWANCE`, `SENIORITY_BONUS`, `POSITION_BONUS`, `SKILL_BONUS`,
> `PERFORMANCE_BONUS` (category `BENEFIT`); `SALARY_TAX`, `REFUND_PLAN`, `PREPAID`, `DEDUCTION`,
> `UNION_CONTRIBUTION` (category `LOSS`); `TOTAL_BASIC_WAGE`, `GROSS_PAY`, `NET_PAY` (category
> `TOTAL` — see below). The formula is shared tenant-wide per code — individual employees opt
> in/out and supply their own base `value` via `TBL_EMPLOYEE_PAYMENT_SETTING`
> (§TBL_EMPLOYEE_PAYMENT_SETTING, [03-workforce.md](03-workforce.md)), they don't get
> their own formula. Some codes genuinely need full JS rather than a declarative rule table —
> `ATTENDANCE_ALLOWANCE` and `TRANSPORTATION_ALLOWANCE` in particular carry factory logic too
> irregular for a condition/threshold table to express cleanly — so `formula` stays arbitrary
> JavaScript. The trade-off that buys is a real execution sandbox plus a save-time test gate
> (below), not a lighter rule engine.
>
> **`category = TOTAL`** is for aggregate lines computed *from* other lines in the same run rather
> than earned/deducted on their own — `TOTAL_BASIC_WAGE`, `GROSS_PAY`, `NET_PAY`. These read prior
> lines' results via the calc engine's `computed`/`computed_subtotal` context
> ([06-payroll.md](06-payroll.md) §PAY_LINE_DETAIL) rather than an attendance/benefit input, and —
> because they're neither `BENEFIT` nor `LOSS` — they're excluded by construction from
> `pay_lines.gross_pay`/`total_deductions`'s `SUM(... WHERE category = 'BENEFIT'/'LOSS')`, so they
> never get double-counted alongside the individual lines they total.
>
> **`is_required`** marks a small set of system-defined lines (`GROSS_PAY`/`NET_PAY` and any
> statutory line a jurisdiction can't run payroll without, e.g. `SALARY_TAX`) that a tenant can
> retune but not remove — `is_required = true` blocks both hard delete and `is_active = false` at
> the API layer (not a DB constraint, same "enforced in the API" pattern as the self-approval rule
> below). `formula`/`value` stay fully editable through the normal `formula_test_cases` gate — only
> deletion/deactivation is blocked, not customization.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| code | VARCHAR(40) | e.g. `OVERTIME_WAGE` |
| name | VARCHAR(80) | |
| category | ENUM | `BENEFIT` / `LOSS` / `TOTAL` — `TOTAL` for aggregate lines (`GROSS_PAY`, `NET_PAY`, ...) computed from other lines rather than summed into them |
| calc_type | ENUM | `FIXED_AMOUNT` / `FORMULA` |
| is_required | BOOLEAN | Default false — true blocks delete/deactivate at the API layer; `formula`/`value` remain editable regardless |
| formula | TEXT | JavaScript, used when `calc_type = FORMULA`. Signature: `(context, baseValue) => amount`, where `baseValue` is that employee's `tbl_employee_payment_setting.value` and `context` is whatever object shape the calling calc defines — the only one built so far is `MEAL_ALLOWANCE`/`OT_MEAL_ALLOWANCE`'s attendance-day context, `{ normal_hours, ot_hour_part1, ot_hour_part2, ot_hours_dayoff, ot_hours_holiday, standard_hours_per_day }` (§MEAL_ALLOWANCE_SETTLEMENT_LINES, [06c-meal-allowance.md](06c-meal-allowance.md)); the broader `pay_lines` integration (§06-payroll.md top note) still needs its own context shape defined whenever it gets built — don't assume this same shape applies there. **Execution:** a real V8 isolate (`isolated-vm` or equivalent) — never Node's built-in `vm` module or `vm2`, neither is a real security boundary (`vm2` in particular has a history of sandbox-escape CVEs). Per-invocation wall-clock timeout and memory cap, since this runs per employee per attendance day at pay-run scale. No non-deterministic globals exposed (`Date.now`, `Math.random`, no network/filesystem) — a formula must return the same output for the same input every time, or a historical payslip becomes unreproducible on recalculation |
| formula_version | SMALLINT | Bumped only on a write that passes the `formula_test_cases` gate below. Past pay runs record which version they used, so an edit never silently recomputes historical pay |
| formula_test_cases | JSONB | Required non-empty when `calc_type = FORMULA`: `[{ context, base_value, expected_amount }, ...]`. The API sandbox-executes every case against the proposed `formula` text before the write is accepted; any mismatch rejects the save outright — `formula`/`formula_version` never change on a failing test run |
| formula_approved_by / formula_approved_at | UUID / TIMESTAMPTZ | approved_by FK → users(id), **must differ from the write's `updated_by`** — same self-approval-prohibited pattern as `tbl_employee_payment_setting.approved_by` (§TBL_EMPLOYEE_PAYMENT_SETTING, [03-workforce.md](03-workforce.md)). Both identities and a passing test run are required in the same write; there's no separate DB-level draft state — the editor's proposed `formula`/`formula_test_cases` are reviewed in the API/UI layer (a pending-change screen) *before* that write is ever sent, so the row only ever holds the currently-approved, currently-live formula |
| display_order | SMALLINT | Payslip line ordering |
| is_active | BOOLEAN | Default true |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) — who last edited `formula`; the counterpart `formula_approved_by` must differ from this |
| tenant_id | UUID | FK → tenants(id) |

Indexes: unique `(tenant_id, code)`.

## TBL_COMPANY_PAYMENT_SETTING

> Tenant-wide **default** membership + base value for `TBL_PAYMENT_SETTING` lines — the template an
> HR Admin's create/customize-employee-payment-setting screen copies from into that employee's own
> `TBL_EMPLOYEE_PAYMENT_SETTING` rows (§TBL_EMPLOYEE_PAYMENT_SETTING, [03-workforce.md](03-workforce.md)).
> Effective-dated the same way as
> `TBL_EMPLOYEE_PAYMENT_SETTING` — adding, dropping, or re-pricing a default line closes the current
> row (`valid_to`) and opens a new one; "current defaults" = every row for that tenant where
> `valid_to IS NULL`. `change_reason` is the free-text label for that change (e.g. *"return back
> transportation allowance to $7"*), not a separate versioned header row — one row per affected line
> is enough, same reasoning `TBL_EMPLOYEE_PAYMENT_SETTING` already gives for not storing a single
> `total_ctc` blob.
>
> **This is a one-time copy, not a live default.** The copy happens once, at the moment an
> employee's payment setting is created (or an HR Admin explicitly re-syncs it) — it reads this
> table's current rows and inserts one `TBL_EMPLOYEE_PAYMENT_SETTING` row per line, `value` seeded
> from `default_value`. After that, the employee's rows are independent: a later change here does
> **not** retroactively touch any existing employee, only employees created after the change (or
> explicitly re-synced) pick up the new default. From that copy, HR Admin can remove a copied line
> (close its `TBL_EMPLOYEE_PAYMENT_SETTING` row) or add one this tenant doesn't default to
> (insert a new row referencing any `TBL_PAYMENT_SETTING` line, default set or not) — both are just
> ordinary writes to `TBL_EMPLOYEE_PAYMENT_SETTING`'s existing effective-dated shape, nothing new
> needed there. The `PAY_LINE_DETAIL` calc engine ([06-payroll.md](06-payroll.md)
> §PAY_LINE_DETAIL) never reads this table directly — only the employee's own copied-and-customized
> `TBL_EMPLOYEE_PAYMENT_SETTING` rows, same as before this table existed.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| payment_setting_id | UUID | FK → tbl_payment_setting(id) |
| default_value | DECIMAL(12,2) | Seeds `tbl_employee_payment_setting.value` on copy |
| valid_from / valid_to | DATE / DATE | valid_to NULL = current default membership |
| change_reason | VARCHAR(120) | |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |

Indexes: unique `(tenant_id, payment_setting_id)` where valid_to IS NULL (one active default row per
line per tenant); `(tenant_id, valid_from DESC)`.

## ANNUAL_LEAVE_PAYMENT_SETTING

> One row per tenant — same pattern as `EMPLOYEE_CODE_CONFIG` (§03-workforce.md), and the single
> container for **everything** about how a tenant pays annual leave: the out-of-cycle payout
> *policy* (`policy_type` — when/whether it happens), and three independent *rate rules* (which wage
> figure to use), one per scenario, because those three scenarios genuinely differ per factory and
> aren't always answered the same way:
> - **`payout_rate_basis`** — the rate for the out-of-cycle payout `policy_type` triggers (below).
> - **`used_leave_rate_basis`** — the rate paid for a day of annual leave an employee actually
>   *takes*, inside the ordinary `REGULAR` run.
> - **`termination_rate_basis`** — the rate applied to *unused* annual leave paid out at
>   termination (the "penggantian hak" component of `FINAL_SETTLEMENT`, §Calculation Reference,
>   [06-payroll.md](06-payroll.md)).
>
> Each rate rule takes the same three values: **`BASIC_WAGE`** (flat `basic_wage_monthly` at calc
> time, no averaging), **`AVERAGE_SEVERANCE_BASE`** (average of
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES.base_amount`, §CONTRACT_SEVERANCE_SETTLEMENT_LINES,
> [06f-contract-severance.md](06f-contract-severance.md) — reuses the same
> payroll+meal+annual-leave+maternity wage base the 5% severance calc already assembles, rather than
> re-deriving it), or **`AVERAGE_12M_PAYROLL`** (average of `PAY_LINES.gross_pay`, §PAY_LINES,
> [06-payroll.md](06-payroll.md), across the trailing 12 calendar months; **assumption**: for an
> employee with under 12 months of `PAY_LINES` history, average over however many months exist so
> far — flag if a factory wants a minimum-tenure floor instead). Deliberately a closed 3-value enum,
> not a `TBL_PAYMENT_SETTING`-style sandboxed formula (§TBL_PAYMENT_SETTING above) —
> that catalog's JS-with-test-cases-and-approval pipeline is sized for a dozen unrelated pay codes;
> these three named bases cover what factories actually vary on here, and keeping this table
> plain-enum-only is the point of decoupling it from that catalog in the first place. A factory
> needing something genuinely outside these three isn't covered — **flag if a custom-formula escape
> hatch turns out to be needed after all.**
>
> **What "12 months of payroll" actually includes** is itself configurable, via the three
> `avg12m_include_*` toggles below — relevant only when at least one of the three rate rules above
> is set to `AVERAGE_12M_PAYROLL`; ignored otherwise. `PAY_LINES.gross_pay` alone is the default
> base, but for a tenant that pays meal allowance, contract severance, and/or maternity pay
> *out-of-cycle* (§MEAL_ALLOWANCE_SETTLEMENT_RUNS, [06c-meal-allowance.md](06c-meal-allowance.md);
> §CONTRACT_SEVERANCE_RUNS, [06f-contract-severance.md](06f-contract-severance.md)), those amounts
> live outside `PAY_LINES` entirely and would silently be missed from the 12-month average unless
> explicitly folded back in — each toggle does exactly that, per component, independently:
> `avg12m_include_meal_allowance` adds each covered month's `MEAL_ALLOWANCE_SETTLEMENT_LINES.amount`
> (and/or `OT_SETTLEMENT_LINES.meal_allowance`, whichever path that tenant uses,
> §MEAL_ALLOWANCE_SETTLEMENT_LINES, [06c-meal-allowance.md](06c-meal-allowance.md); §OT_SETTLEMENT_LINES,
> [06b-ot-settlement.md](06b-ot-settlement.md)) on top of that month's `PAY_LINES.gross_pay`;
> `avg12m_include_contract_severance` does the same for `CONTRACT_SEVERANCE_SETTLEMENTS.amount`
> attributable to that month (**caution**: since `AVERAGE_SEVERANCE_BASE` above already reuses the
> severance calc's own wage base, a tenant running `AVERAGE_12M_PAYROLL` *with* this toggle on is
> deliberately layering severance *payout* amounts into a *different* average — not obviously wrong,
> but worth confirming that's actually intended rather than accidental double-counting);
> `avg12m_include_maternity_payment` does the same for maternity pay — now sourceable from
> `MATERNITY_LEAVE_SETTLEMENTS.amount` (§MATERNITY_LEAVE_SETTLEMENTS,
> [06e-maternity-leave.md](06e-maternity-leave.md)) for a tenant on
> `MATERNITY_LEAVE_PAYMENT_SETTING.is_separated = true`; still a no-op for a tenant that isn't
> (maternity pay stays unmodeled outside that flow).
>
> `policy_type` values, unchanged from the original design: **`WITH_CONTRACT_SEVERANCE`** (rides
> along with the 5% contract severance indemnity, landing in
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES.annual_leave_payment_amount`,
> §CONTRACT_SEVERANCE_SETTLEMENT_LINES, [06f-contract-severance.md](06f-contract-severance.md));
> **`ANNIVERSARY`** (paid every `anniversary_interval_months` months of service, per employee, off
> `employees.join_date`, §03-workforce.md — "every 12th payroll" in the shorthand a factory uses,
> interval is a column, not a hardcoded 12); **`FIXED_MONTH`** (paid to every eligible employee in
> the same calendar month each year, `fixed_month`, regardless of individual join date); **`NONE`**
> (default — no separate payout; most tenants start here).
>
> **Scope note**: `WITH_CONTRACT_SEVERANCE` already has somewhere to land
> (`CONTRACT_SEVERANCE_SETTLEMENT_LINES`, [06f-contract-severance.md](06f-contract-severance.md)).
> `ANNIVERSARY` and `FIXED_MONTH` now have their own three-tier settlement flow too —
> `ANNUAL_LEAVE_SETTLEMENT_RUNS`/`ANNUAL_LEAVE_SETTLEMENTS`/`ANNUAL_LEAVE_SETTLEMENT_LINES`
> (§ANNUAL_LEAVE_SETTLEMENT_RUNS, [06d-annual-leave.md](06d-annual-leave.md)),
> structurally close to `OT_SETTLEMENT_RUNS` (§OT_SETTLEMENT_RUNS, [06b-ot-settlement.md](06b-ot-settlement.md)).
> `used_leave_rate_basis` and `termination_rate_basis` have an even bigger gap: **neither
> `PAY_LINES` (§PAY_LINES, [06-payroll.md](06-payroll.md)) nor `FINAL_SETTLEMENT`
> (§Calculation Reference, [06-payroll.md](06-payroll.md)) has a column that actually consumes them
> yet** — today a leave day presumably just rides inside `basic_wage`'s flat monthly figure with no
> separate rate calc, and "penggantian hak" is still an unexpanded placeholder term. Wiring these
> two rules in means adding a leave-pay column to `PAY_LINES` and expanding the `FINAL_SETTLEMENT`
> calc, neither built here. Days consumed by both rules — `used_leave_rate_basis` against
> `LEAVE_BALANCES.days_used`, `termination_rate_basis` against `LEAVE_BALANCES.days_remaining`
> (§09-ess.md) — do already exist and are real sources, unlike the rate application itself.

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) — one config row per tenant |
| policy_type | ENUM | NONE / WITH_CONTRACT_SEVERANCE / ANNIVERSARY / FIXED_MONTH, default NONE |
| fixed_month | SMALLINT | 1–12, nullable — required when `policy_type = FIXED_MONTH`, NULL otherwise; enforced in the API, not a DB CHECK |
| anniversary_interval_months | SMALLINT | Nullable, default 12 when set — required when `policy_type = ANNIVERSARY`, NULL otherwise |
| payout_rate_basis | ENUM | BASIC_WAGE / AVERAGE_SEVERANCE_BASE / AVERAGE_12M_PAYROLL — rate rule for the `policy_type`-triggered payout; irrelevant when `policy_type = NONE` |
| used_leave_rate_basis | ENUM | Same three values — rate rule for annual leave actually taken (`LEAVE_BALANCES.days_used`, §09-ess.md), paid within the `REGULAR` run; see scope note above on the missing `PAY_LINES` column |
| termination_rate_basis | ENUM | Same three values — rate rule for unused annual leave (`LEAVE_BALANCES.days_remaining`, §09-ess.md) paid at termination; see scope note above on the missing `FINAL_SETTLEMENT` expansion |
| avg12m_include_meal_allowance | BOOLEAN | Default false — fold out-of-cycle meal allowance into the `AVERAGE_12M_PAYROLL` base; see table note above. No-op unless `payout_rate_basis`/`used_leave_rate_basis`/`termination_rate_basis` = `AVERAGE_12M_PAYROLL` for at least one rule |
| avg12m_include_contract_severance | BOOLEAN | Default false — fold out-of-cycle contract severance payouts into the `AVERAGE_12M_PAYROLL` base; see table note above, including the double-counting caution against `AVERAGE_SEVERANCE_BASE` |
| avg12m_include_maternity_payment | BOOLEAN | Default false — fold maternity payment into the `AVERAGE_12M_PAYROLL` base; sourceable only for a tenant on `MATERNITY_LEAVE_PAYMENT_SETTING.is_separated = true` (§MATERNITY_LEAVE_PAYMENT_SETTING below), see table note above |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

## ANNUAL_LEAVE_ENTITLE_SETTING

> Multiple rows per tenant — a seniority-tiered annual leave entitlement schedule, one row per tier.
> Supersedes the flat accrual the source module hardcodes: `entitled_days` today "Accrues monthly,
> 1.0/month, employees with ≥12 months tenure only" (§LEAVE_BALANCES, [09-ess.md](09-ess.md)), a
> straight port of `modules/MOD-07_ESS_SelfService.md`'s "Monthly cron (1st of month) increments
> `entitled_days` by 1.0 for all employees with tenure ≥ 12 months." This table makes that rate
> tenant-configurable and seniority-graded instead of a single flat number — matching Cambodia's
> statutory baseline (Labor Law Art. 166: 1.5 paid days/month = 18 days/year), with tenants free to
> grade it further by seniority on top of that floor. **Default seed data**: `start_year = 0`,
> `annual_leave_amount_per_year = 18` — seniority years 0 through 3 (i.e. up to the next-defined tier)
> get 18 days/year; a tenant that also wants the statutory +1 day per additional 3 years of seniority
> adds further rows (`start_year = 3` → 19, `start_year = 6` → 20, ...).
>
> **`start_year`** — whole years of service (from `employees.join_date`, §03-workforce.md) at which
> `annual_leave_amount_per_year` takes effect. The tier that applies to a given employee at accrual
> time is the row with the highest `start_year` that is `≤` that employee's current completed years of
> service — standard tiered-threshold lookup, same idea as `contract_end_day_threshold`'s single cutoff
> (§PROFILE_SETTING below) but as a multi-row schedule rather than one column. **Open conflict**: the
> `start_year = 0` default above accrues from an employee's first year, which contradicts
> `modules/MOD-07_ESS_SelfService.md`'s "Employees in first 12 months: no annual leave entitlement" —
> that 12-month gate may still need to apply as a separate eligibility check (accrual continues
> silently but can't be *used*/paid out until 12 months tenure) rather than a zero-rate tier. **Flag
> for whoever owns eligibility timing** before this table's `start_year = 0` row is taken as
> superseding that gate outright.
>
> **`annual_leave_amount_per_year`** — the *annual* total (days/year), not a monthly figure. The
> monthly accrual cron (§LEAVE_BALANCES above) divides by 12 and increments `entitled_days` by that
> amount each month, the same cadence as today, just no longer a hardcoded `1.0`. **Flag**:
> `LEAVE_BALANCES`'s note in [09-ess.md](09-ess.md) should be updated to point here instead of
> describing the flat rate directly, and the source `modules/MOD-07_ESS_SelfService.md` doc should be
> reconciled to match, per this blueprint's usual convention for changes not yet reflected upstream.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| start_year | SMALLINT | Completed years of service at which this tier begins applying; see table note above |
| annual_leave_amount_per_year | DECIMAL(5,1) | Annual (not monthly) entitlement days at this tier; divided by 12 for the monthly accrual increment. Statutory default at `start_year = 0`: 18 |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

Indexes: unique `(tenant_id, start_year)`; `(tenant_id, start_year DESC)` — the tier-lookup query reads
this descending and takes the first row where `start_year <= employee's completed years of service`.

## SENIORITY_BONUS_SETTING

> Multiple rows per tenant — a seniority-tiered monthly bonus schedule, one row per tier, same shape
> and lookup rule as `ANNUAL_LEAVE_ENTITLE_SETTING` above: the tier that applies to a given employee is
> the row with the highest `seniority_start_year` that is `≤` that employee's current completed years
> of service (from `employees.join_date`, §03-workforce.md).
>
> Feeds the `SENIORITY_BONUS` line in `TBL_PAYMENT_SETTING` (§TBL_PAYMENT_SETTING above, category
> `BENEFIT`) — a declarative tier lookup in place of hand-rolling the seniority ladder as arbitrary
> `formula` JS the way that catalog's line otherwise requires. **Flag**: `PAY_LINE_DETAIL`'s calc
> engine ([06-payroll.md](06-payroll.md) §PAY_LINE_DETAIL) doesn't yet define how a
> `TBL_PAYMENT_SETTING` line resolves its amount from a source outside its own `formula`/`value` —
> wiring `SENIORITY_BONUS` to read this table (instead of, or from within, a `formula`) is a build item,
> not yet modeled at the calc-engine level, same "not yet built" category as the broader `pay_lines`
> integration already flagged on `TBL_PAYMENT_SETTING.formula` above.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| seniority_start_year | SMALLINT | Completed years of service at which this tier begins applying; see table note above |
| seniority_bonus_per_month | DECIMAL(10,2) | Flat monthly bonus amount at this tier |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

Indexes: unique `(tenant_id, seniority_start_year)`; `(tenant_id, seniority_start_year DESC)` — same
descending tier-lookup pattern as `ANNUAL_LEAVE_ENTITLE_SETTING` above.

## SALARY_TAX_SETTING

> Multiple rows per tenant — a progressive tax-bracket schedule, one row per bracket, same tiered
> lookup rule as `ANNUAL_LEAVE_ENTITLE_SETTING`/`SENIORITY_BONUS_SETTING` above but keyed on taxable
> pay rather than seniority: the bracket that applies is the row with the highest `start_amount` that
> is `≤` the pay being taxed. `start_amount`/`deduction_allowance` are Riel-denominated — Cambodia's
> Tax on Salary brackets are published in Riel regardless of what currency payroll runs in — and
> `deduction_allowance` is the standard "quick deduction" constant per bracket, so a single-line
> formula (`amount × rate − deduction_allowance`) reproduces the same result as summing the tax owed
> bracket-by-bracket up to that amount, without the calc actually walking every lower bracket.
>
> **Calc flow this feeds, using the existing `PAY_LINES` lookup columns
> (§PAY_LINES, [06-payroll.md](06-payroll.md)) and `pay_runs.exchange_rate_for_salary_tax`
> (§PAY_RUNS, [06-payroll.md](06-payroll.md)):**
> 1. `gross_pay_for_tax_for_riel` = `gross_pay_for_salary_tax` (code `GROSS_PAY_FOR_SALARY_TAX`) ×
>    `exchange_rate_for_salary_tax` — the USD taxable-pay figure converted into Riel, since that's the
>    currency this table's brackets are defined in.
> 2. Look up the matching `salary_tax_setting` row for that amount → `rate_by_percentage` and
>    `deduction_allowance`.
> 3. `salary_tax_amount_by_riel` = `gross_pay_for_tax_for_riel × (rate_by_percentage ÷ 100) −
>    deduction_allowance`.
> 4. `salary_tax_amount_by_usd` = `salary_tax_amount_by_riel ÷ exchange_rate_for_salary_tax` — converted
>    back to USD so it can net against the rest of `pay_line_detail`'s USD-denominated lines toward
>    `NET_PAY`.
>
> **Flag**: same open item as `SENIORITY_BONUS_SETTING` above — `PAY_LINE_DETAIL`'s calc engine
> doesn't yet define how a `TBL_PAYMENT_SETTING` line (here, `SALARY_TAX_RATE`/`SALARY_TAX`) resolves
> its amount from an external config table rather than its own `formula`/`value`; wiring this bracket
> lookup in, and persisting `salary_tax_amount_by_riel`/`salary_tax_amount_by_usd` (as new
> `PAY_LINE_DETAIL` codes, or new `PAY_LINES` lookup columns alongside the existing `salary_tax`), is a
> build item. **Also flag**: `SALARY_TAX`'s formula `context` is currently documented
> (§PAY_LINES, [06-payroll.md](06-payroll.md)) as Indonesia's PPh21 TER inputs —
> `spouse`/`number_of_children`/`ter_category`/`ter_rate`/`annual_income_est` — this bracket table is
> the Cambodia-side equivalent; a tenant is presumably on one jurisdiction's method or the other, not
> both, but nothing here declares which, and `PROFILE_SETTING`
> (§PROFILE_SETTING below) — the doc's usual home for jurisdiction-wide toggles — has no such flag yet.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| start_amount | DECIMAL(14,2) | Riel — taxable-pay threshold at which this bracket begins applying; see table note above |
| rate_by_percentage | DECIMAL(5,2) | Percentage points (e.g. `5.00` = 5%), not a fraction — divided by 100 when applied |
| deduction_allowance | DECIMAL(14,2) | Riel — quick-deduction constant subtracted after applying `rate_by_percentage`, see table note above |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

Indexes: unique `(tenant_id, start_amount)`; `(tenant_id, start_amount DESC)` — same descending
bracket-lookup pattern as `ANNUAL_LEAVE_ENTITLE_SETTING`/`SENIORITY_BONUS_SETTING` above.

## MATERNITY_LEAVE_PAYMENT_SETTING

> One row per tenant — the policy/rate container for Cambodia's statutory **maternity leave
> payment**, same shape and same reasoning as `ANNUAL_LEAVE_PAYMENT_SETTING`
> (§ANNUAL_LEAVE_PAYMENT_SETTING above): a tenant on
> `is_separated = true` pays it out-of-cycle through its own settlement flow (`MATERNITY_LEAVE_SETTLEMENT_RUNS`/
> `MATERNITY_LEAVE_SETTLEMENTS`/`MATERNITY_LEAVE_SETTLEMENT_LINES`,
> §MATERNITY_LEAVE_SETTLEMENT_RUNS, [06e-maternity-leave.md](06e-maternity-leave.md)) rather than folding it
> into the `REGULAR` run some other way. Eligibility is statutory, not just a payment detail: Cambodia
> labor law requires the employee/worker to have **seniority above 1 year** at the time of leave to
> qualify at all — `min_seniority_years` makes that threshold a column rather than a hardcoded
> literal, defaulting to the statutory 1.0; **assumption**: nothing here stops a tenant from raising
> it, but nothing stops one from illegally lowering it below statutory either — flag if the API
> needs a hard floor rather than just a convention.
>
> Unlike `ANNUAL_LEAVE_PAYMENT_SETTING`'s three rate bases, there's only one calculation here:
> average of the trailing 12 months' payroll (§ANNUAL_LEAVE_PAYMENT_SETTING's `AVERAGE_12M_PAYROLL`
> above, same mechanics, just without the
> `BASIC_WAGE`/`AVERAGE_SEVERANCE_BASE` alternatives — Cambodia law doesn't offer maternity leave
> payment a choice of basis the way this doc treats annual leave). Same three optional
> `avg12m_include_*` toggles as `ANNUAL_LEAVE_PAYMENT_SETTING`, plus a fourth this table alone
> needs: `avg12m_include_annual_leave_payment` — folding in a tenant's own out-of-cycle annual leave
> payouts (§ANNUAL_LEAVE_SETTLEMENTS, [06d-annual-leave.md](06d-annual-leave.md)) into *this*
> average. (`ANNUAL_LEAVE_PAYMENT_SETTING` has no equivalent toggle for itself — that would be
> circular.) **Payout formula, now resolved**: `payment_multiplier` defaults to **1.5** — Cambodia's
> statutory 3 months of maternity leave paid at 50% of average wage (3 × 0.5 = 1.5), applied as a
> flat multiplier of the 12-month average, not a per-day proration. A column rather than a hardcoded
> literal for the same reason `severance_rate` is (§CONTRACT_SEVERANCE_SETTLEMENT_LINES,
> [06f-contract-severance.md](06f-contract-severance.md)) — a factory can pay more, and it's
> snapshotted per settlement so a later statutory change doesn't retroactively alter an
> already-`CALCULATED` one. **Open item this flat multiplier leaves unresolved**: it assumes the
> full statutory 3-month leave is always taken: `leave_days_paid` (§MATERNITY_LEAVE_SETTLEMENTS,
> [06e-maternity-leave.md](06e-maternity-leave.md)) still records the *actual* days off the linked leave request, but nothing here defines what
> happens if that's meaningfully short of ~90 days — paid the full 1.5× regardless, or prorated
> down — **flag for whoever owns the statutory-leave-shortfall rule.**

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) — one config row per tenant |
| is_separated | BOOLEAN | Default false — "Maternity Leave Payment Separation"; when true, maternity leave payment runs through its own out-of-cycle settlement flow (§MATERNITY_LEAVE_SETTLEMENT_RUNS, [06e-maternity-leave.md](06e-maternity-leave.md)) |
| min_seniority_years | DECIMAL(4,1) | Default 1.0 — Cambodia's statutory eligibility floor; see table note above |
| payment_multiplier | DECIMAL(4,2) | Default 1.5 — statutory 3 months × 50% of average wage; see table note above |
| avg12m_include_meal_allowance | BOOLEAN | Default false — fold out-of-cycle meal allowance into the trailing-12-month average base, same mechanics as `ANNUAL_LEAVE_PAYMENT_SETTING.avg12m_include_meal_allowance` (§ANNUAL_LEAVE_PAYMENT_SETTING above) |
| avg12m_include_contract_severance | BOOLEAN | Default false — fold out-of-cycle contract severance payouts into the average base |
| avg12m_include_annual_leave_payment | BOOLEAN | Default false — fold out-of-cycle annual leave payouts (§ANNUAL_LEAVE_SETTLEMENTS, [06d-annual-leave.md](06d-annual-leave.md)) into the average base |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

## CONTRACT_SEVERANCE_SETTING

> One row per tenant — same shape as `MATERNITY_LEAVE_PAYMENT_SETTING`
> (§MATERNITY_LEAVE_PAYMENT_SETTING above) and
> `ANNUAL_LEAVE_PAYMENT_SETTING` (§ANNUAL_LEAVE_PAYMENT_SETTING above):
> the policy container for Cambodia's 5% contract severance indemnity, turning several things this
> file previously left as open items/assumptions into tenant-visible config.
>
> `is_separate` makes explicit what `CONTRACT_SEVERANCE_RUNS`
> (§CONTRACT_SEVERANCE_RUNS, [06f-contract-severance.md](06f-contract-severance.md)) already assumes structurally —
> that the indemnity is its own standalone off-cycle payment, never folded into a `PAY_RUNS` batch,
> and paid **in lieu of** ordinary seniority indemnity rather than on top of it
> (§Calculation Reference, [06f-contract-severance.md](06f-contract-severance.md)). Default true preserves that existing behavior; `false` is reserved
> for a tenant that wants the two merged into one payout instead — **not otherwise modeled here,
> since nothing downstream currently supports a merged payout; flag if that case needs building out
> before shipping `false` as a real option, rather than just a placeholder.**
>
> `probation_severance_enabled` and `contract_severance_enabled` resolve the **open item** previously
> flagged on `CONTRACT_SEVERANCE_RUNS` (§CONTRACT_SEVERANCE_RUNS, [06f-contract-severance.md](06f-contract-severance.md)): whether a tenant extends the 5% payment to
> probation-period workers (`coverage_type = PROBATION`) versus FDC-contract workers
> (`coverage_type = CONTRACT`) wasn't modeled as a flag anywhere — the app just decided out-of-band.
> Each now independently gates whether a `CONTRACT_SEVERANCE_RUNS` batch may open a settlement of that
> `coverage_type` for this tenant at all; both default true (today's assumed behavior — both
> coverages apply), enforced when the app builds a run's eligible-employee list, not a DB constraint.
> Still no per-province granularity for a multi-province tenant that needs to differ by province —
> not modeled here.
>
> `last_salary_included` controls whether the covered term's final calendar month — the one
> containing `contract_to` (`CONTRACT`) or `probation_end_date` (`PROBATION`) — gets its own
> `CONTRACT_SEVERANCE_SETTLEMENT_LINES` row at all. Default true. **Assumption**: when included, that
> month still counts as a full month's `payroll_amount`/etc. even if the covered term ends mid-month,
> same as every other month here — no proration modeled; flag if a partial-month proration is wanted
> instead of this binary include/exclude.
>
> `include_termination_payment` and the three `separated_*_included` toggles gate the optional
> components of `CONTRACT_SEVERANCE_SETTLEMENT_LINES.base_amount`
> (§CONTRACT_SEVERANCE_SETTLEMENT_LINES, [06f-contract-severance.md](06f-contract-severance.md)),
> making explicit as config what that table's note
> previously described only as automatic-by-source-availability.
> `separated_meal_allowance_included` gates whether *out-of-cycle* meal allowance
> (`MEAL_ALLOWANCE_SETTLEMENT_LINES.amount` / `OT_SETTLEMENT_LINES.meal_allowance`) folds into
> `meal_allowance_amount` on top of `PAY_LINES.meal_allowance`, which is unaffected by this flag and
> always counts. `separated_annual_leave_payment_included` gates whether a
> `WITH_CONTRACT_SEVERANCE`-policy tenant's annual leave amount (§ANNUAL_LEAVE_PAYMENT_SETTING above)
> counts toward `annual_leave_payment_amount`.
> `separated_maternity_leave_payment_included` gates whether an `is_separated = true` tenant's
> maternity settlement (§MATERNITY_LEAVE_PAYMENT_SETTING above)
> counts toward `maternity_payment_amount`. All three default true, matching the always-on behavior
> those tables' notes previously described. New this round: `include_termination_payment` (default
> false) gates a fifth `base_amount` component, `termination_payment_amount` — that month's
> `PAY_LINES.gross_pay` off the employee's `FINAL_SETTLEMENT` run (`PAY_RUNS.run_type`,
> [06-payroll.md](06-payroll.md)), as distinct from `payroll_amount`'s `REGULAR`-run source — for a
> tenant that wants a termination payout itself folded back into the severance base.

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) — one config row per tenant |
| is_separate | BOOLEAN | Default true — "Contract Severance Payment Separation"; see table note above |
| last_salary_included | BOOLEAN | Default true — include the covered term's final (possibly partial) calendar month as its own settlement line; see table note above |
| probation_severance_enabled | BOOLEAN | Default true — whether this tenant pays the 5% indemnity to probation-period workers (`coverage_type = PROBATION`); resolves the open item on `CONTRACT_SEVERANCE_RUNS` (§CONTRACT_SEVERANCE_RUNS, [06f-contract-severance.md](06f-contract-severance.md)) |
| contract_severance_enabled | BOOLEAN | Default true — whether this tenant pays the 5% indemnity to FDC-contract workers (`coverage_type = CONTRACT`); see table note above |
| include_termination_payment | BOOLEAN | Default false — fold that month's `FINAL_SETTLEMENT`-run `PAY_LINES.gross_pay` into `termination_payment_amount`; see table note above |
| separated_meal_allowance_included | BOOLEAN | Default true — fold *out-of-cycle* meal allowance into `meal_allowance_amount`, on top of `PAY_LINES.meal_allowance`; see table note above |
| separated_annual_leave_payment_included | BOOLEAN | Default true — fold a `WITH_CONTRACT_SEVERANCE`-policy tenant's annual leave amount into `annual_leave_payment_amount`; see table note above |
| separated_maternity_leave_payment_included | BOOLEAN | Default true — fold an `is_separated = true` tenant's maternity settlement into `maternity_payment_amount`; see table note above |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

## SENIORITY_PAYMENT_SETTING

> One row per tenant — policy config for [`SENIORITY_PAYMENT_RUNS`](06g-seniority_payment.md#seniority_payment_runs)
> (Cambodia's semi-annual seniority back-pay for UDC employees, [06g-seniority_payment.md](06g-seniority_payment.md)),
> same reasoning as `CONTRACT_SEVERANCE_SETTING` above: turns the statutory constants that flow
> generates into tenant-visible config rather than hardcoded literals.
>
> **`seniority_payment_day_per_semester`** — default **7.5**, Cambodia's statutory days' wage paid
> per semester (15 days/year total across the June and December runs), the same "column not a
> hardcoded literal because a factory can pay more" reasoning as `CONTRACT_SEVERANCE_SETTING.severance_rate`
> (§CONTRACT_SEVERANCE_SETTLEMENT_LINES, [06f-contract-severance.md](06f-contract-severance.md)).
>
> **`minimum_working_days_threshold`** — default **21**. Gates
> [`seniority_payments.is_eligible`](06g-seniority_payment.md#seniority_payments) — see that table's
> note for the **open item** on exactly which period (the settlement month vs. the full semester) this
> threshold counts working days over, and what happens below it (zero payment vs. proration); this
> column only makes the number itself tenant-configurable, it doesn't resolve that ambiguity.
>
> **`is_separated`** — default true. Named to match `MATERNITY_LEAVE_PAYMENT_SETTING.is_separated`/
> `CONTRACT_SEVERANCE_SETTING.is_separate` above, but unlike those two,
> [`SENIORITY_PAYMENT_RUNS`](06g-seniority_payment.md#seniority_payment_runs) has never modeled an
> alternative to being a standalone off-cycle flow — there's no `REGULAR`-run `TBL_PAYMENT_SETTING`
> code seniority payment could fold into instead. **Open item**: what `false` would actually change
> here isn't modeled, same "not otherwise modeled here" caveat `CONTRACT_SEVERANCE_SETTING.is_separate
> = false` carries above; flag if a merged-into-`REGULAR` path is ever wanted before shipping `false`
> as a real option.
>
> **`separated_meal_allowance_included`** / **`separated_5_percent_severance_contract_included`** /
> **`separated_annual_leave_payment_included`** / **`separated_maternity_leave_payment_included`** —
> all default true, gating whether each of
> [`seniority_payment_lines`](06g-seniority_payment.md#seniority_payment_lines)'
> `meal_allowance_amount`/`five_percent_severance_contract_amount`/`annual_leave_payment_amount`/
> `maternity_leave_payment_amount` populates for a given month, or stays 0 — resolves the open item
> that table left flagged, same always-on-by-default shape as `CONTRACT_SEVERANCE_SETTING`'s
> equivalent toggles above. `separated_5_percent_severance_contract_included` in particular only
> matters for a month where the employee's contract type wasn't yet UDC (see that column's own open
> item, [06g-seniority_payment.md](06g-seniority_payment.md)) — turning it off is how a tenant that
> doesn't want that edge case folded in at all can suppress it outright.

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) — one config row per tenant |
| seniority_payment_day_per_semester | DECIMAL(4,2) | Default 7.5 — days' wage paid per semester when eligible; see table note above |
| minimum_working_days_threshold | SMALLINT | Default 21 — working-day eligibility threshold; see table note above, including the unresolved scope-of-period open item |
| is_separated | BOOLEAN | Default true — "Seniority Payment Separation"; see table note above, no modeled `false` alternative yet |
| separated_meal_allowance_included | BOOLEAN | Default true — gate `seniority_payment_lines.meal_allowance_amount`; see table note above |
| separated_5_percent_severance_contract_included | BOOLEAN | Default true — gate `seniority_payment_lines.five_percent_severance_contract_amount`; see table note above |
| separated_annual_leave_payment_included | BOOLEAN | Default true — gate `seniority_payment_lines.annual_leave_payment_amount`; see table note above |
| separated_maternity_leave_payment_included | BOOLEAN | Default true — gate `seniority_payment_lines.maternity_leave_payment_amount`; see table note above |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

## PROFILE_SETTING

> One row per tenant — same one-row-per-tenant pattern as `EMPLOYEE_CODE_CONFIG`
> (§EMPLOYEE_CODE_CONFIG, [03-workforce.md](03-workforce.md)), collecting the remaining tenant-wide
> policy restrictions/defaults that don't belong to any single settlement's own config table:
> minimum hiring age, national ID / NSSF ID format validation, a monthly basic-wage ceiling, and the
> FDC/probation contract end-date rounding rule. `emp_code` generation itself stays in
> `EMPLOYEE_CODE_CONFIG` next to `EMPLOYEES` rather than duplicated here.
>
> **`nssf_id_length_restriction` assumes an `nssf_id` column on `EMPLOYEES`** (Cambodia's National
> Social Security Fund member ID) that isn't actually modeled there yet — only `national_id` exists
> today (§EMPLOYEES, [03-workforce.md](03-workforce.md)). **Flag before shipping**: adding it would
> follow the same `★` encrypted-at-rest + `_hash` duplicate-detection pattern as `national_id`/
> `national_id_hash`.
>
> **`max_basic_wage_monthly`** is a ceiling enforced at the API layer (not a DB CHECK, same
> enforced-in-the-API pattern as `TBL_PAYMENT_SETTING.is_required`, [above](#tbl_payment_setting))
> against `EMPLOYEES.basic_wage_monthly` / `POSITION_HISTORY.basic_wage_monthly`
> (§POSITION_HISTORY, [03-workforce.md](03-workforce.md)) on write — a wage adjustment that would
> exceed it is rejected rather than silently clamped.
>
> **`contract_end_pattern`** controls how `TBL_EMPLOYEE_CONTRACT.contract_to`
> (§TBL_EMPLOYEE_CONTRACT, [03-workforce.md](03-workforce.md)) gets derived from `contract_from` +
> `duration` (months) when a contract is created — three patterns, all operating on the same two
> inputs:
> - **`NORMAL`** — exact calendar arithmetic, no month-end rounding: `contract_to = (contract_from +
>   duration months) − 1 day`. E.g. `contract_from = 2026-08-12`, `duration = 2` →
>   `contract_to = 2026-10-11`.
> - **`ROUND_DOWN_MONTH_END`** — always rounds down so the actual span never exceeds `duration`
>   months, regardless of what day of the month `contract_from` falls on:
>   `contract_to = LAST_DAY_OF_MONTH(contract_from's month + duration − 1)`. E.g. same inputs →
>   `contract_to = 2026-09-30` (a 49-day span, safely under the 2-month cap).
> - **`DAY_THRESHOLD_SPLIT`** — hybrid, keyed off `contract_end_day_threshold`: if
>   `DAY(contract_from) ≤ contract_end_day_threshold`, behaves like `ROUND_DOWN_MONTH_END`
>   (`contract_to = LAST_DAY_OF_MONTH(contract_from's month + duration − 1)`); otherwise rounds up
>   instead — `contract_to = LAST_DAY_OF_MONTH(contract_from's month + duration)`. E.g. `duration =
>   2`, threshold = 15: `contract_from = 2026-08-12` (day 12 ≤ 15) → `contract_to = 2026-09-30`;
>   `contract_from = 2026-08-16` (day 16 > 15) → `contract_to = 2026-10-31`.
>
> `contract_end_day_threshold` is only consulted under `DAY_THRESHOLD_SPLIT`; a no-op under the
> other two patterns.
>
> **`auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly`** — when
> true, a change to `EMPLOYEES.employment_contract_id` (e.g. a probation `TBL_EMPLOYEE_CONTRACT`
> converting to permanent, or any renewal that switches contract type) auto-promotes the employee's
> wage to that new type's default: closes the current `POSITION_HISTORY` row and opens a new one
> with `basic_wage_monthly` set from the destination `tbl_employment_contract`'s default, the same
> effective-dating any other wage change already goes through (§POSITION_HISTORY,
> [03-workforce.md](03-workforce.md)). Default false — without it, `basic_wage_monthly` stays
> whatever was last explicitly negotiated/set, independent of contract-type changes. **Depends on a
> column this doc doesn't define yet**: `TBL_EMPLOYMENT_CONTRACT` itself is referenced throughout
> (`EMPLOYEES.employment_contract_id`, `TBL_EMPLOYEE_CONTRACT.employment_contract_id`) as "drives
> contract duration and default basic salary" but has never had its own column table here — this
> toggle presumes a `default_basic_wage_monthly` column on it. **Flag**: `TBL_EMPLOYMENT_CONTRACT`
> needs its own table definition (duration, default basic wage, at minimum) before this toggle has
> anything concrete to promote from.

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) — one config row per tenant |
| age_restriction | SMALLINT | Default 18 — minimum hiring age, enforced at the API layer against `EMPLOYEES.date_of_birth` vs `join_date` |
| national_id_length_restriction | SMALLINT | Default 8 — expected length of `EMPLOYEES.national_id` before encryption |
| nssf_id_length_restriction | SMALLINT | Default 14 — expected length of an `nssf_id` on `EMPLOYEES`; see table note above, that column doesn't exist yet |
| max_basic_wage_monthly | DECIMAL(12,2) | Default 3000 — ceiling on `EMPLOYEES.basic_wage_monthly` / `POSITION_HISTORY.basic_wage_monthly`; see table note above |
| contract_end_pattern | ENUM | `NORMAL` / `ROUND_DOWN_MONTH_END` / `DAY_THRESHOLD_SPLIT`, default `NORMAL`; see table note above |
| contract_end_day_threshold | SMALLINT | Default 15 — day-of-month cutoff, only consulted when `contract_end_pattern = DAY_THRESHOLD_SPLIT` |
| auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly | BOOLEAN | Default false — auto-promote `basic_wage_monthly` to the new `employment_contract_id`'s default on a contract-type change; see table note above, depends on a not-yet-defined `TBL_EMPLOYMENT_CONTRACT.default_basic_wage_monthly` |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

---

*Prev: ← [01-core-shared.md](01-core-shared.md) · Next: → [03-workforce.md](03-workforce.md)*
