# Plant Detail — Settings Tab Policy Groups (Profile / Attendance / Payroll / Payment) — Backend Task List

**Source of truth:** [db-blueprint/02-setting.md](../db-blueprint/02-setting.md), [db-blueprint/05-time-attendance.md](../db-blueprint/05-time-attendance.md) §ATTENDANCE_SETTING.
**Depends on:** [Settings_Module_backend.md](Settings_Module_backend.md) (built — 7 of the settings named below already ship from there) and [Plant_Payroll_Currency_backend.md](Plant_Payroll_Currency_backend.md) (built — the only existing precedent for a genuinely plant-scoped policy table).
**Request:** group the Plant Detail page's Settings tab into four labeled sections — **Profile Policy**, **Attendance Policy**, **Payroll Policy** (`seniority_bonus_setting`, `annual_leave_extra_setting`, `salary_tax_setting`, `transportation_allowance_setting`), **Payment Policy** (Meal Allowance, Overtime, 5% Severance Contract, Annual Leave, Maternity Leave, Seniority Payment).

**Status (2026-08-15): Phase 1 & Phase 2 built.** Migrations `000039`/`000040`, API layer, service logic, RBAC wiring, and both DTO-level and real-Postgres integration tests are all in place — `go build ./...`, `go vet ./...`, `gofmt` on touched files, and `go test ./internal/logic/settings/... ./internal/logic/workforce/...` (against a real testcontainer Postgres) all pass. Building this surfaced two real, previously-uncaught bugs in the *already-shipped* code this task builds alongside — see "Bugs Found While Building" below; both are flagged, not fixed, since fixing them touches files outside this task's scope.

## Reality check before scoping work — most of this already exists

Cross-referencing every named setting against `db-blueprint/` and the actually-built code turned up: **7 of the ~10 settings the grouping names are already built end-to-end** (migration `000030` + `000034` RLS backfill, API, RBAC) and **already surfaced on this exact page** via `PolicySettingsModal` (`frontend/src/components/workforce/settings/PolicySettingsModal.tsx`, opened from `PlantDetailPage.tsx`'s Settings tab, [PlantDetailPage.tsx:738-759](../frontend/src/components/core-shared/PlantDetailPage.tsx#L738-L759)). Its own copy says as much: *"Tenant-wide leave, tax, and severance policy — applies across all facility plants"* ([PlantDetailPage.tsx:747](../frontend/src/components/core-shared/PlantDetailPage.tsx#L747)). None of the 7 have a `plant_id` column — they're tenant-wide config that happens to have its entry point on the plant page, not per-plant settings.

| Requested item | Table | Status |
|---|---|---|
| `seniority_bonus_setting` | `SENIORITY_BONUS_SETTING` | Built — tenant-wide, tiered |
| `annual_leave_extra_setting` | `ANNUAL_LEAVE_ENTITLE_SETTING` | Built — tenant-wide, tiered |
| `salary_tax_setting` | `SALARY_TAX_SETTING` | Built — tenant-wide, tiered brackets |
| 5% Severance Contract Payment | `CONTRACT_SEVERANCE_SETTING` | Built — tenant-wide, `severance_rate` default 0.05 |
| Annual Leave Payment | `ANNUAL_LEAVE_PAYMENT_SETTING` | Built — tenant-wide |
| Maternity Leave Payment | `MATERNITY_LEAVE_PAYMENT_SETTING` | Built — tenant-wide |
| Seniority Payment | `SENIORITY_PAYMENT_SETTING` | Built — tenant-wide |
| Profile Policy | `PROFILE_SETTING` | Backend built (migration `000017`), **no frontend ever shipped** — still open, see [Plant_Settings_Policy_Groups_frontend.md](Plant_Settings_Policy_Groups_frontend.md) Phase 2 |
| Meal Allowance Payment | `MEAL_ALLOWANCE`/`OT_MEAL_ALLOWANCE` codes in `TBL_PAYMENT_SETTING` | Built as a generic pay-component catalog entry (JS formula), not a distinct settings table |
| Overtime Payment | — | Statutory multipliers (1.5×/2.0× weekday, 2.0× rest day, 1.0× holiday) are hardcoded in the blueprint's Calculation Reference, not a config table anywhere. `OVERTIME_WAGE` exists only as a `TBL_PAYMENT_SETTING` catalog code. |
| Attendance Policy | `ATTENDANCE_SETTING` | **Built** — migration `000039`, `GET/PUT /settings/attendance`, RBAC wired. See Phase 1. |
| `transportation_allowance_setting` | `plant_transportation_allowance_setting` | **Built** — migration `000040`, plant-scoped, effective-dated. See Phase 2. Reversed the blueprint's earlier call that this logic was *"too irregular for a condition/threshold table"* ([02-setting.md:33-38](../db-blueprint/02-setting.md)). |

**So the actual net-new backend work is two tables** (Phase 1, Phase 2) plus zero backend work for everything else — the other 7 settings need no schema/API change, only a frontend regrouping (see [Plant_Settings_Policy_Groups_frontend.md](Plant_Settings_Policy_Groups_frontend.md)).

## Phase 1 — `attendance_setting` (Attendance Policy) ✅ Done

Migration `000039_attendance_setting`. Exact shape already specified in the blueprint — no design work needed, just built it:

- [x] **Table**, one row per tenant (`tenant_id UUID PK, FK → tenants(id)`), same pattern as `profile_setting`/`contract_severance_setting`:
  - `flexible_shift BOOLEAN DEFAULT false`
  - `compliance_flag_normal_day BOOLEAN DEFAULT true`
  - `compliance_flag_sunday BOOLEAN DEFAULT true`
  - `compliance_flag_holiday BOOLEAN DEFAULT true`
  - `employee_accommodations_can_calculate_overtime BOOLEAN DEFAULT false`
  - `second_day_becomes_first_if_month_starts_on_day_off_or_holiday BOOLEAN DEFAULT false`
  - `auto_clear_attendance_log_after_download BOOLEAN DEFAULT false`
  - `allowance_employee_used_annual_leave_over_annual_leave_balance BOOLEAN DEFAULT false`
  - `updated_at TIMESTAMPTZ`, `updated_by UUID REFERENCES users(id)`
- [x] **RLS** — `ENABLE`/`FORCE ROW LEVEL SECURITY` + `attendance_setting_tenant_isolation` policy in the *same* migration this time (didn't repeat the `000030`→`000034` gap where RLS was bolted on four migrations later).
- [x] **API** — `GET/PUT /settings/attendance`, added to the existing `internal/logic/settings/settings_policy.go`/`api/v1/settings/settings.go`/`internal/controller/settings/settings.go` (8th entry in that file, same one-row-per-tenant shape as `contract-severance`), wrapped in `dbkit.Transaction` from the start.
- [x] **No seed row** — matches `contract_severance_setting`/`seniority_payment_setting`'s existing convention (only `profile_setting` and `annual_leave_entitle_setting` get a `dev_seed.sql`/`testutil.NewTenant` row; every other one-row-per-tenant table's `Get()` just returns Go-level defaults when the row is missing, which is what `AttendanceSettingGet` does too). Verified via a real-Postgres test (`TestAttendanceSettingRLSAndPutGet`) that `Get()` before any `Put()` returns the correct defaults rather than erroring.
- [ ] Still open, not resolved here (flagged only): the two blueprint open items on this table — `flexible_shift = true` has no modeled behavior anywhere in `roster_entries`/`attendance_segments` yet; `second_day_becomes_first_if_month_starts_on_day_off_or_holiday` doesn't specify which cycle it shifts. Both toggles are stored and can be surfaced in the UI as inert config — acting on them is separate, larger work.

## Phase 2 — `transportation_allowance_setting` (Payroll Policy) ✅ Done

**This is new design, not a lookup from the blueprint.** The blueprint deliberately kept `TRANSPORTATION_ALLOWANCE` as an arbitrary-JS catalog entry rather than a structured table ([02-setting.md:33-38](../db-blueprint/02-setting.md)). The user's request specifies a concrete rule that doesn't exist anywhere in the codebase today:
- `transportation_amount` — the full monthly allowance amount.
- **New employee**: `normal_working_day ≤ 13` in the pay period → **half** of `transportation_amount`; otherwise → **full**.
- **Old employee**: always **full** `transportation_amount`, regardless of `normal_working_day`.

Proposed as a **plant-scoped**, effective-dated table — following the [`plant_payroll_currency_setting`](Plant_Payroll_Currency_backend.md) precedent (migration `000038`), since transportation cost is naturally plant-specific (commute distance/routes differ by factory location), unlike the other 7 tenant-wide policies above:

- [x] **`plant_transportation_allowance_setting` table**, migration `000040_plant_transportation_allowance_setting`:
  - `id UUID PK`
  - `plant_id UUID NOT NULL REFERENCES plants(id)`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id)` — RLS convention
  - `transportation_amount NUMERIC(10,2) NOT NULL`
  - `normal_working_day_threshold SMALLINT NOT NULL DEFAULT 13` — kept the "13" configurable rather than hardcoding it, same reasoning `minimum_working_days_threshold` on `SENIORITY_PAYMENT_SETTING` uses a column instead of a magic number
  - `valid_from DATE NOT NULL`, `valid_to DATE` (nullable = current) — same close-current/open-new pattern as `plant_payroll_currency_setting`
  - `change_reason VARCHAR(120)`
  - `created_at/created_by`, unique partial index `(plant_id) WHERE valid_to IS NULL`, index `(plant_id, valid_from DESC)`
  - RLS: standard `tenant_isolation` policy, `ENABLE`+`FORCE`
- [ ] **Still open, not resolved here — "new employee" threshold is undefined.** Nothing in the request or the blueprint specifies what makes an employee "new" vs. "old" (tenure in months? still on probation per `EMPLOYEES`/`TBL_EMPLOYEE_CONTRACT`? a fixed hire-date cutoff?). **Did not guess this into a column** — the table stores only `transportation_amount` and `normal_working_day_threshold`; get the exact "new employee" definition before building any calc logic that reads this table. Candidate: reuse `PROFILE_SETTING`'s "recently hired" framing or add a `new_employee_tenure_months` column here once the threshold is known, and derive "new" as `employees.hire_date` within that many months of the pay period.
- [x] **API** — `GET /plants/:id/transportation-allowance` (current row or empty shape), `GET /plants/:id/transportation-allowance/history`, `PUT /plants/:id/transportation-allowance` (close-current/insert-new, 409 on non-increasing `valid_from`) — mirrors `plant_payroll_currency_setting`'s three endpoints in `internal/logic/workforce/plant_transportation_allowance_service.go`, verified against a real Postgres (`TestPlantTransportationAllowanceEffectiveDatingAndRLS`: empty-shape Get, first Put, same-date conflict rejection, later-date close-and-reopen, history ordering, cross-tenant isolation).
- [x] **Calc consumption is out of scope here.** Like every other settlement/payment table in this blueprint, actually applying `transportation_amount`/the half-vs-full rule to a pay run requires MOD-04 (`pay_runs`), which has zero backend implementation today (no migration, no Go code — confirmed against `internal/logic` and `backend/manifest/sql/migrations`). This phase only stores the policy; wiring it into payroll calc is blocked on MOD-04 same as `Plant_Payroll_Currency_backend.md` Phase 3 already flags for exchange rates.

## RBAC ✅ Done

- [x] `attendance_setting` (Phase 1): `HR_ADMIN`/`SYSTEM_ADMIN` write, `+PAYROLL_MANAGER` read — same gate `PROFILE_SETTING`/the 7 built settings already use (`internal/consts/rbac.go`).
- [x] `transportation_allowance_setting` (Phase 2): `HR_ADMIN`/`SYSTEM_ADMIN`/`PAYROLL_MANAGER` read+write, `PLANT_MANAGER` read-only — same reasoning `Plant_Payroll_Currency_backend.md` used (`FINANCE_DIRECTOR`/`CEO` aren't real roles in this codebase's closed role set).

## Bugs Found While Building (in already-shipped code, not fixed here — flagged)

Building Phase 2 against a real Postgres testcontainer (rather than just `go build`/`go vet`, which is all `Plant_Payroll_Currency_backend.md` was ever verified with) surfaced two correctness bugs in `plant_payroll_currency_service.go` — the template Phase 2 was copied from — and its shared `resolvePlant` helper (`plant_registration_service.go`). Both are fixed in the new `plant_transportation_allowance_service.go`; **neither is fixed in the pre-existing files**, since that's outside this task's scope. Flagging for whoever picks it up:

1. **`resolvePlant` and its callers never set the RLS session var.** `resolvePlant` (and `plant_payroll_currency_service.go`'s `Get`/`Put`/`History`, and `plant_registration_service.go`'s `Get`/`Put`/`UpdatePlant`) call `dbkit.Model(ctx, ...)` directly, never wrapped in `dbkit.Transaction`. Per `internal/dbkit/tx.go`'s own doc comment, **only** `dbkit.Transaction`/`TransactionAsRole` sets `app.current_tenant` — a bare `dbkit.Model` call never does. Since `plants` has `FORCE ROW LEVEL SECURITY` (migration `000020`), any environment where the app's runtime DB role is a genuine non-owner role (the documented production security model — see `000020`'s own comment) will have every one of these calls silently return zero rows: `resolvePlant` always fails with "plant not found." This was caught here because `testutil.Setup`'s testcontainer actually enforces that boundary and no prior integration test ever called these methods against it (`plant_payroll_currency_service.go` has no test file at all; `plant_registration_test.go` only does DTO-shape checks). Same root cause the Settings Module's own migration `000034` postmortem already documented and fixed for its 7 tables — never applied here.
2. **`.Time()` on a DATE column compares in the wrong timezone.** Postgres returns a `DATE` column through this stack as a bare `"2026-01-01"` string (confirmed directly against a real Postgres, not assumed); GoFrame's `gconv.Time()` parses a zone-less string using the **server's local timezone**, not UTC. `plant_payroll_currency_service.go`'s `Put` compares `current["valid_from"].Time().Before(validFrom)` — on any host whose local timezone isn't UTC (this one runs `Asia/Phnom_Penh`, +07:00), that silently shifts the stored value by the UTC offset, making a same-day resubmission compare as "before" the new date and **skip the effective-dating conflict check it exists to enforce**. Reproduced and fixed in `plant_transportation_allowance_service.go`'s `Put` by parsing `current["valid_from"].String()` with the same UTC-defaulting `time.Parse("2006-01-02", ...)` used for `validFrom`, instead of `.Time()`. `plant_payroll_currency_service.go` has the identical bug, unfixed.

## Explicitly Not Building Here

- Any regrouping of the API surface for the 7 already-built settings — their routes (`/settings/annual-leave-payment`, `/settings/seniority-bonus-tiers`, etc.) stay exactly as `Settings_Module_backend.md` shipped them; "Payroll Policy"/"Payment Policy" are frontend-only groupings layered on top, not a backend reorganization.
- Configurable overtime multipliers — today's 1.5×/2.0×/2.0×/1.0× rates are hardcoded statutory constants, not a settings table. Turning "Overtime Payment" into an editable policy (vs. just a read-only reference display) is a separate design decision, not assumed here.
- Any MOD-04 (`PAY_RUNS`) work — see Phase 2's calc-consumption note.
- Frontend UI for any of the above — see [Plant_Settings_Policy_Groups_frontend.md](Plant_Settings_Policy_Groups_frontend.md).
