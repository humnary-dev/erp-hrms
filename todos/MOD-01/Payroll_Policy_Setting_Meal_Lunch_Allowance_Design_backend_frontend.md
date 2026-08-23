# Payroll Policy Setting — Design: Meal Allowance, Lunch Allowance, Exceed Overtime, Annual Leave, Maternity, Severance Contract, Seniority Payment

**Source of truth:** [db-blueprint/02-setting.md](../db-blueprint/02-setting.md), [db-blueprint/06c-meal-allowance.md](../db-blueprint/06c-meal-allowance.md), [db-blueprint/06b-ot-settlement.md](../db-blueprint/06b-ot-settlement.md), [db-blueprint/05-time-attendance.md](../db-blueprint/05-time-attendance.md) (§Overtime Compliance).
**Request:** design (not yet implement) six payment settings living together under one **"Payroll Policy Setting"** surface: **Meal Allowance Payment**, **Lunch Allowance Payment**, **Annual Leave Payment**, **Maternity Payment**, **Severance Contract Payment**, **Seniority Payment**. A seventh, **Exceed Overtime Payment**, was added to the same surface afterward — same `is_separated` shape as the others, plus a Riel-denominated per-hour meal top-up rate.

**Status: [x] DONE — Full implementation completed (SQL Migration 000043, backend DTOs & Go service logic, unit tests, frontend DTOs, API helpers, MSW mocks, and PolicySettingsModal UI).**

## Reality check — 4 of 6 already exist, 3 are net-new (2 from the original request, 1 added after), and the grouping itself doesn't match today's UI

| Requested item | Backend table | Where it lives in the UI today |
|---|---|---|
| Annual Leave Payment | `annual_leave_payment_setting` — **built** | `PolicySettingsModal.tsx` **"payroll"** group (`ALL_SECTIONS.payroll`, [line 82](../frontend/src/components/workforce/settings/PolicySettingsModal.tsx#L82)) |
| Maternity Payment | `maternity_leave_payment_setting` — **built** | **"payment"** group ([line 88](../frontend/src/components/workforce/settings/PolicySettingsModal.tsx#L88)) — different group than Annual Leave Payment |
| Severance Contract Payment | `contract_severance_setting` — **built** | **"payment"** group ([line 89](../frontend/src/components/workforce/settings/PolicySettingsModal.tsx#L89)) |
| Seniority Payment | `seniority_payment_setting` — **built** | **"payment"** group ([line 90](../frontend/src/components/workforce/settings/PolicySettingsModal.tsx#L90)) |
| Meal Allowance Payment | **Doesn't exist.** `MEAL_ALLOWANCE`/`OT_MEAL_ALLOWANCE` are `TBL_PAYMENT_SETTING` catalog codes with an arbitrary JS `formula`, and `MEAL_ALLOWANCE_SETTLEMENT_RUNS` (§06c-meal-allowance.md) runs unconditionally — no `is_separated`-style policy row anywhere | Not surfaced anywhere as a policy section |
| Lunch Allowance Payment | **Doesn't exist**, and its relationship to "Meal Allowance Payment" is genuinely ambiguous — see Open Items | Not surfaced anywhere |
| Exceed Overtime Payment | **Doesn't exist.** `attendance_records.ot_hour_part2` (OT beyond Cambodia's legal daily cap) settles via `OT_SETTLEMENT_RUNS` (§06b-ot-settlement.md) unconditionally today — no `is_separated`-style gate, and no structured per-hour meal-top-up rate, only the opaque `OT_MEAL_ALLOWANCE` formula | Not surfaced anywhere as a policy section — net-new addition to this request, not one of the original six |

Today's UI already has the exact split this request implicitly asks to undo: `PolicySettingsModal.tsx` groups sections into `"payroll"` (Annual Leave Payment + 3 tier/bracket sections) vs. `"payment"` (Maternity/Severance/Seniority Payment), toggled by a `policySettingsGroup` prop set at two separate entry-point buttons on `PlantDetailPage.tsx` ([line 813](../frontend/src/components/core-shared/PlantDetailPage.tsx#L813) opens `"payroll"`, [line 838](../frontend/src/components/core-shared/PlantDetailPage.tsx#L838) opens `"payment"`). Putting all six requested items under one **"Payroll Policy Setting"** surface means merging that split, not just adding two new tables.

## Part 1 — Net-new design: Meal Allowance Payment / Lunch Allowance Payment / Exceed Overtime Payment

The blueprint already names the two underlying pay components precisely: `MEAL_ALLOWANCE` is explicitly annotated **"(lunch)"** and `OT_MEAL_ALLOWANCE` is the overtime-session meal (§TBL_PAYMENT_SETTING, [02-setting.md:38](../db-blueprint/02-setting.md#L38); §MEAL_ALLOWANCE_SETTLEMENT_LINES, [06c-meal-allowance.md:115-127](../db-blueprint/06c-meal-allowance.md#L115-L127)). Both are 100% opaque sandboxed-JS formulas today (`tbl_payment_setting.formula`) with **zero structured policy fields** — unlike the other four sibling settings, there's no `is_separated`, no rate basis, no eligibility threshold, nothing a non-engineer could configure without editing JS.

Proposed shape, modeled directly on the four already-built one-row-per-tenant settings (`contract_severance_setting` in particular, since meal allowance's out-of-cycle flow is structurally the same "own settlement batch, own approval chain" pattern as severance/maternity):

### `meal_allowance_payment_setting` (one row per tenant)

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) |
| is_separated | BOOLEAN | Default false — same naming/meaning as `maternity_leave_payment_setting.is_separated`/`contract_severance_setting.is_separate`: when true, meal allowance runs through its own out-of-cycle `MEAL_ALLOWANCE_SETTLEMENT_RUNS` flow; when false, presumably folds into the `REGULAR` run's `pay_lines.meal_allowance` instead. **This directly resolves the open item already flagged in [Annual_Leave_Payment_Setting_Separated_Toggles_backend_frontend.md](Annual_Leave_Payment_Setting_Separated_Toggles_backend_frontend.md)** — that task's "Include Separated Meal Allowance" toggle had nothing to gate on; this field is exactly that missing gate. |
| ot_meal_included | BOOLEAN | Default true — whether the OT-session meal (`OT_MEAL_ALLOWANCE`) is part of this tenant's meal allowance policy at all, independent of the lunch component below |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

### `lunch_allowance_payment_setting` (one row per tenant) — the lunch-specific (`MEAL_ALLOWANCE` code) policy

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) |
| is_separated | BOOLEAN | Default false — added after [Maternity_Leave_Payment_Setting_Separated_Toggles_backend_frontend.md](Maternity_Leave_Payment_Setting_Separated_Toggles_backend_frontend.md) surfaced that "Include Separated Lunch Allowance" needs its own gate, distinct from `meal_allowance_payment_setting.is_separated` above — same naming/meaning as that field, just for the lunch component specifically, since a tenant could plausibly separate one component's payout without the other |
| eligibility_basis | ENUM | e.g. `NORMAL_HOURS_MIN` / `FULL_SHIFT_ONLY` / `ALWAYS` — today this is buried inside arbitrary formula text (§MEAL_ALLOWANCE_SETTLEMENT_LINES notes: *"one factory's 'lunch if `normal_hours >= 4`' and another's 'lunch only on a full `standard_hours_per_day`'"*); making the common cases a declarative enum (with formula as an escape hatch, same reasoning `ANNUAL_LEAVE_PAYMENT_SETTING.payout_rate_basis` gave for staying a closed enum rather than sandboxed JS, §02-setting.md:147-152) is new design, not a blueprint lookup |
| minimum_normal_hours | DECIMAL(4,2) | Nullable — the threshold when `eligibility_basis = NORMAL_HOURS_MIN`, mirroring `plant_transportation_allowance_setting.normal_working_day_threshold`'s "column, not a magic number" reasoning ([Plant_Settings_Policy_Groups_backend.md](Plant_Settings_Policy_Groups_backend.md) Phase 2) |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

### `exceed_overtime_payment_setting` (one row per tenant) — policy for OT beyond Cambodia's legal daily cap (`attendance_records.ot_hour_part2`, §Overtime Compliance, [05-time-attendance.md:141-150](../db-blueprint/05-time-attendance.md#L141-L150))

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) |
| is_separated | BOOLEAN | Default false — same naming/meaning as `meal_allowance_payment_setting.is_separated` above: when true, `ot_hour_part2` settles through its own out-of-cycle `OT_SETTLEMENT_RUNS` batch (§06b-ot-settlement.md) rather than folding into the `REGULAR` run's monthly aggregate that today reads the `ot_part2_settled_pay_line_id` worklist ([05-time-attendance.md:130](../db-blueprint/05-time-attendance.md#L130)). `OT_SETTLEMENT_RUNS` itself currently runs unconditionally with no policy gate at all — same "settlement flow exists, nothing decides whether it should run" gap `meal_allowance_payment_setting.is_separated` was introduced to close for meal allowance |
| ot_meal_allowance_per_hour_riel | DECIMAL(10,2) | Default 0 — flat Riel rate paid per hour of `ot_hour_part2` (exceed-OT), as a declarative alternative to `OT_MEAL_ALLOWANCE`'s sandboxed-JS formula (§TBL_PAYMENT_SETTING, [02-setting.md](../db-blueprint/02-setting.md)) for the common "extra meal money per excess-OT hour" case — same "column, not a magic number" reasoning `lunch_allowance_payment_setting.minimum_normal_hours` gave above. Riel-denominated regardless of what currency payroll runs in, same convention `SALARY_TAX_SETTING.start_amount`/`deduction_allowance` already use ([02-setting.md:295-296](../db-blueprint/02-setting.md#L295-L296)) — factory floors quote per-hour meal top-ups in Riel even when base pay runs in USD |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

**This three-table split (meal / lunch / exceed-overtime) is a proposal, not a confirmed design — see Open Items below before building any of them.**

## Part 2 — UI regrouping: put all six under one "Payroll Policy Setting" surface

- [ ] Merge `ALL_SECTIONS.payroll` and `ALL_SECTIONS.payment` ([PolicySettingsModal.tsx:80-92](../frontend/src/components/workforce/settings/PolicySettingsModal.tsx#L80-L92)) into a single list carrying all six (plus wherever `annual_leave_tiers`/`seniority_bonus_tiers`/`salary_tax_brackets` end up — not named in this request, see Open Items), and add three new sections for `meal_allowance_payment`/`lunch_allowance_payment`/`exceed_overtime_payment` once Part 1 lands.
- [ ] Collapse the two `PlantDetailPage.tsx` entry-point buttons ([line 813](../frontend/src/components/core-shared/PlantDetailPage.tsx#L813) / [line 838](../frontend/src/components/core-shared/PlantDetailPage.tsx#L838)) into one, or decide they should stay two buttons that both open the same merged list at a different default tab — not decided here.
- [ ] `isPaymentGroup`-driven copy (modal title/subtitle at [PolicySettingsModal.tsx:339-344](../frontend/src/components/workforce/settings/PolicySettingsModal.tsx#L339-L344)) needs new copy once there's only one group.

## Open Items (flag, don't resolve here)

- [x] **Is "Meal Allowance Payment" vs. "Lunch Allowance Payment" actually two settings, or one?** Resolved by [Maternity_Leave_Payment_Setting_Separated_Toggles_backend_frontend.md](Maternity_Leave_Payment_Setting_Separated_Toggles_backend_frontend.md): that task requests independent "Include Separated Meal Allowance" *and* "Include Separated Lunch Allowance" toggles, each gated on its own setting's `is_separated` — confirming two settings, each with its own `is_separated` (added to `lunch_allowance_payment_setting` above). Still unconfirmed: whether `ot_meal_included` on `meal_allowance_payment_setting` is the right way to relate the two, or whether they should be fully independent with no cross-reference at all.
- [ ] **What does `annual_leave_tiers`/`seniority_bonus_tiers`/`salary_tax_brackets` do in a merged "Payroll Policy Setting"** — the request names six *payment* settings only, not the three tier/bracket sections currently sharing the `"payroll"` group with Annual Leave Payment. Left in place, split out, or merged too — not specified.
- [ ] **Server-side consequence of `meal_allowance_payment_setting.is_separated = false`** — same "not otherwise modeled here" gap `CONTRACT_SEVERANCE_SETTING.is_separate = false` already carries (§02-setting.md:399-402): nothing downstream currently reads a false value differently, it would just stay stored config until the `REGULAR`-run fold-in path is actually built.
- [ ] **`lunch_allowance_payment_setting.eligibility_basis` enum values are a guess** — only two examples exist in the blueprint's prose (`normal_hours >= 4`, full-shift-only); the real range of factory rules in use isn't documented anywhere in this repo. Confirm against actual tenant formulas before finalizing the enum.
- [ ] **`exceed_overtime_payment_setting.ot_meal_allowance_per_hour_riel` vs. the existing `OT_MEAL_ALLOWANCE` formula** — both would compute an OT-session meal top-up; not specified whether the new flat-Riel-per-hour field *replaces* `OT_MEAL_ALLOWANCE` for tenants that set it, sits alongside it as an additive second component, or is meant only as the eventual default when a tenant hasn't written a custom `OT_MEAL_ALLOWANCE` formula. Also unclear whether "per hour" means `ot_hour_part2` only (this table's stated scope) or should also cover `ot_hours_dayoff`/`ot_hours_holiday`, which `MEAL_ALLOWANCE_SETTLEMENT_LINES.over_time_meal` already treats as separate meal-entitlement buckets (§06c-meal-allowance.md).
- [ ] **Server-side consequence of `exceed_overtime_payment_setting.is_separated = false`** — same unmodeled gap as `meal_allowance_payment_setting.is_separated = false` above: `OT_SETTLEMENT_RUNS` has no conditional read of this flag yet, so a false value would just sit as stored config until a `REGULAR`-run fold-in path for `ot_hour_part2` is actually built.

## Explicitly Not Building Here

- Any change to `TBL_PAYMENT_SETTING.formula` for `MEAL_ALLOWANCE`/`OT_MEAL_ALLOWANCE`, or to the calc engine that reads it — this design only proposes a policy *container*, same "stored config, not wired to calc yet" scope every sibling settings table in this blueprint ships with.
- Migration, DTO, service, or frontend code — this file is a design proposal per the request ("design ... setting"), not an implementation task list.
