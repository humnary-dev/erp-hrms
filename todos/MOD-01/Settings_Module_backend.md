# Settings Module — Tenant Payment & Payroll Policy Config — Backend Task List

**Stack:** Go · [GoFrame](https://goframe.org) · PostgreSQL
**Source of truth:** [db-blueprint/02-setting.md](../db-blueprint/02-setting.md) (`db-blueprint`'s "1 · Settings" module — collects config tables originally scattered across `modules/MOD-01_HRM_Workforce.md` and `modules/MOD-04_Payroll_Engine.md`'s off-cycle settlement flows).
**Depends on:** [db-blueprint/01-core-shared.md](../db-blueprint/01-core-shared.md) (`tenants`, `users`) — already built. Feeds into: MOD-04 Payroll Engine (not yet started) — every table below is policy config a payroll calc reads, not a payroll table itself.

10 tables total. 3 already shipped as part of [MOD-01's backend](MOD-01_HRM_Workforce_backend.md) (needed by Workforce itself); 7 remain, all payroll-policy config with no owning module built yet.

---

## Already Implemented ✅ — see MOD-01 backend Phase 1/3

- [x] **TBL_PAYMENT_SETTING** — migration `000005`, tenant-wide pay-component catalog (`formula.go`'s sandboxed JS engine)
- [x] **TBL_COMPANY_PAYMENT_SETTING** — migration `000005`, tenant default membership/value template
- [x] **PROFILE_SETTING** — migration `000017`, one-row-per-tenant policy (age/national-ID/wage-ceiling/contract-end-pattern), consumed by `profilevalidation.go`

## Phase 1 — Database Migrations (remaining 7 tables) ✅ Done

Migration `000030_settings_module_payroll_policy` — follows the existing numbering convention, all FK to `tenants(id)`.

- [x] **`annual_leave_payment_setting`** (§ANNUAL_LEAVE_PAYMENT_SETTING) — one row per tenant (`tenant_id` PK). `policy_type` enum (`NONE`/`WITH_CONTRACT_SEVERANCE`/`ANNIVERSARY`/`FIXED_MONTH`), `fixed_month`, `anniversary_interval_months`, three rate-basis enums (`payout_rate_basis`/`used_leave_rate_basis`/`termination_rate_basis`, each `BASIC_WAGE`/`AVERAGE_SEVERANCE_BASE`/`AVERAGE_12M_PAYROLL`), 3× `avg12m_include_*` booleans
- [x] **`annual_leave_entitle_setting`** (§ANNUAL_LEAVE_ENTITLE_SETTING) — multi-row seniority-tiered table (`id` PK, `tenant_id`, `start_year`, `annual_leave_amount_per_year`). Unique `(tenant_id, start_year)`. Seed default tier (`start_year=0, annual_leave_amount_per_year=18`) added to `dev_seed.sql` and `testutil.NewTenant` — see Phase 2 note
- [x] **`seniority_bonus_setting`** (§SENIORITY_BONUS_SETTING) — same tiered shape (`seniority_start_year`, `seniority_bonus_per_month`). Unique `(tenant_id, seniority_start_year)`
- [x] **`salary_tax_setting`** (§SALARY_TAX_SETTING) — tiered tax brackets (`start_amount`, `rate_by_percentage`, `deduction_allowance`, all Riel-denominated). Unique `(tenant_id, start_amount)`
- [x] **`maternity_leave_payment_setting`** (§MATERNITY_LEAVE_PAYMENT_SETTING) — one row per tenant. `is_separated` (default false), `min_seniority_years` (default 1.0), `payment_multiplier` (default 1.5), 3× `avg12m_include_*` booleans
- [x] **`contract_severance_setting`** (§CONTRACT_SEVERANCE_SETTING) — one row per tenant. `is_separate` (default true), `last_salary_included`, `probation_severance_enabled`, `contract_severance_enabled`, `include_termination_payment`, 3× `separated_*_included` booleans
- [x] **`seniority_payment_setting`** (§SENIORITY_PAYMENT_SETTING) — one row per tenant. `seniority_payment_day_per_semester` (default 7.5), `minimum_working_days_threshold` (default 21), `is_separated` (default true), 4× `separated_*_included` booleans

All 7 tables have `created_at/created_by`, `updated_at/updated_by`; the 3 tiered tables (`annual_leave_entitle_setting`, `seniority_bonus_setting`, `salary_tax_setting`) have `id UUID PK`.

- [x] **RLS backfill (migration `000034_settings_module_rls`)** — migration 000030 built these tables without ever enabling RLS on them (000020's `tenant_tables` array predates them, and 000030 didn't add its own policies despite its own comment saying "none need RLS exemption"). Every tenant could read/write every other tenant's payroll policy config at the DB level until 000034 added `ENABLE`/`FORCE ROW LEVEL SECURITY` + a `<table>_tenant_isolation` policy per table, matching the per-table pattern every migration since 000021 uses. Verified with a real cross-tenant integration test (`internal/logic/settings/settings_rls_integration_test.go`) against a Postgres testcontainer.

## Phase 2 — API Layer ✅ Done

Two distinct shapes, matching the existing `EMPLOYEE_CODE_CONFIG`/`PROFILE_SETTING` pattern from MOD-01 (`internal/logic/workforce/employee_code_settings_service.go` was the template).

**One-row-per-tenant config (GET/PUT, no history):**
- [x] `GET/PUT /settings/annual-leave-payment`
- [x] `GET/PUT /settings/maternity-leave-payment`
- [x] `GET/PUT /settings/contract-severance`
- [x] `GET/PUT /settings/seniority-payment`

**Tiered schedules (list/create/update/delete rows):**
- [x] `GET/POST/PATCH/DELETE /settings/annual-leave-entitlement-tiers`
- [x] `GET/POST/PATCH/DELETE /settings/seniority-bonus-tiers`
- [x] `GET/POST/PATCH/DELETE /settings/salary-tax-brackets`

(PATCH was initially missing on all three tiered endpoints — only GET/POST/DELETE existed. Added `AnnualLeaveEntitleTierUpdate`/`SeniorityBonusTierUpdate`/`SalaryTaxBracketUpdate`, wired through the API/service/controller/RBAC layers.)

RBAC: `HR_ADMIN`/`SYSTEM_ADMIN`-only writes, `+PAYROLL_MANAGER` reads — matches `PROFILE_SETTING`'s existing gating, wired in `internal/consts/rbac.go`.

Two more bugs found and fixed via a real-Postgres integration test (DTO-only tests can't catch either):
- **Missing `dbkit.Transaction` wrapper** — every `settings_policy.go` method called `dbkit.Model(ctx, ...)` directly instead of wrapping it in `dbkit.Transaction`, so the RLS session var (`app.current_tenant`) was never set. This was silently masked while RLS was unset (previous bullet); once RLS was correctly enabled it would have broken every request. All 20 methods now wrap their DB calls in `dbkit.Transaction`, per the template.
- **`res.LastInsertId()` on UUID-PK tables** — the 3 tiered `*Create` methods used `LastInsertId()` (a MySQL auto-increment concept) to build the response `id`; against Postgres it silently returned `"0"` instead of the real generated UUID. Fixed by generating the UUID in Go (`uuid.NewString()`) and passing it explicitly into the insert.

## Open Items to Resolve Before/While Building (flagged directly in the blueprint text)

These aren't optional polish — several block correct payroll calc later. Carrying them forward here so they aren't lost:

- [ ] **`used_leave_rate_basis`/`termination_rate_basis` have no consumer yet** — neither `PAY_LINES` nor `FINAL_SETTLEMENT` (06-payroll.md) has a column that reads them. Needs a `pay_lines` leave-pay column + `FINAL_SETTLEMENT` calc expansion when MOD-04 is built.
- [ ] **`ANNUAL_LEAVE_ENTITLE_SETTING.start_year=0` may conflict with the 12-month-tenure gate** in `modules/MOD-07_ESS_SelfService.md` ("no entitlement in first 12 months") — the blueprint flags this as unresolved: does accrual start immediately but stay unusable, or is the zero-rate tier itself the gate? Needs an owner decision.
- [ ] **`SENIORITY_BONUS_SETTING`/`SALARY_TAX_SETTING` have no wiring into `PAY_LINE_DETAIL`'s calc engine** — that engine doesn't yet define how a `TBL_PAYMENT_SETTING` line resolves its amount from an external config table rather than its own `formula`/`value`. Build item for MOD-04, but the config tables themselves are independent and can land now.
- [ ] **Jurisdiction ambiguity** (00-overview.md's "Known Inconsistencies"): `SALARY_TAX_SETTING` is Cambodia-bracket-based, but `PAY_LINES`' `SALARY_TAX` formula context is documented as Indonesia's PPh21 TER inputs. `PROFILE_SETTING` has no jurisdiction-method flag yet despite being "the doc's usual home" for one. Pick a jurisdiction (or add the flag) before Phase 2 API work assumes one.
- [ ] **`avg12m_include_contract_severance` double-counting risk** — a tenant using `AVERAGE_SEVERANCE_BASE` *and* this toggle layers severance payout amounts into a different average than intended. Confirm this is deliberate before shipping the toggle as freely combinable in the UI.
- [ ] **`CONTRACT_SEVERANCE_SETTING.is_separate=false` / `SENIORITY_PAYMENT_SETTING.is_separated=false`** — neither has a modeled "merged into REGULAR run" alternative downstream. Either build that path or constrain the API to reject `false` until it's supported.
- [ ] **`PROFILE_SETTING.nssf_id_length_restriction`** assumes an `nssf_id` column on `employees` that doesn't exist — needs its own migration (encrypted + `_hash`, same pattern as `national_id`) before this setting means anything.
- [ ] **`PROFILE_SETTING.auto_promote_basic_wage_monthly_...`** depends on `tbl_employment_contract.default_basic_wage_monthly` — check this column actually exists (migration `000002` per MOD-01's todo — confirm it's really there before wiring this toggle's consumer logic).

## Explicitly Deferred

- Settlement/run tables that consume this config (`ANNUAL_LEAVE_SETTLEMENT_RUNS`, `CONTRACT_SEVERANCE_RUNS`, `SENIORITY_PAYMENT_RUNS`, `MATERNITY_LEAVE_SETTLEMENT_RUNS`, etc.) — all live in MOD-04 Payroll Engine, not here. This task list is config storage + CRUD API only.
- Seed defaults beyond the one statutory `annual_leave_entitle_setting` tier — a full Cambodia-statutory seed set (tax brackets, seniority tiers) is a data-entry task, not a schema one.
