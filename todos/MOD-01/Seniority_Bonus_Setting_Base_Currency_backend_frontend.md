# Seniority Bonus Setting — Amount Base Currency (USD) — Task List

**Source of truth:** [db-blueprint/02-setting.md](../db-blueprint/02-setting.md) §SENIORITY_BONUS_SETTING.
**Existing table:** `seniority_bonus_setting`, migration `000030_settings_module_payroll_policy.up.sql` — `seniority_bonus_per_month DECIMAL(12,2)`, no currency column at all.
**Cross-reference:** [Plant_Payroll_Currency_backend.md](Plant_Payroll_Currency_backend.md) (`plant_payroll_currency_setting`, migration `000038`) — the only existing precedent in this codebase for a currency-denominated setting (`primary_currency`/`secondary_currency` CHAR(3), ISO 4217).

**Request:** the `seniority_bonus_per_month` amount on `SENIORITY_BONUS_SETTING` has no currency attached today — it's an unlabeled `DECIMAL(12,2)`. Add an explicit base currency, fixed to **USD**, so the tiered bonus amount is unambiguous.

**Why this matters now:** the frontend already assumes a currency and gets it wrong — `PolicySettingsModal.tsx:652` hardcodes the tier amount display as `{t.seniority_bonus_per_month.toLocaleString()} KHR`, with no field anywhere backing that label. Whatever currency the number is actually entered in today is undocumented and unenforced.

**Status: not started.**

## Phase 1 — Backend

- [ ] **Migration**: add `base_currency CHAR(3) NOT NULL DEFAULT 'USD'` to `seniority_bonus_setting` (new migration, e.g. `00004X_seniority_bonus_setting_base_currency`). Decide first: fixed constant (always `'USD'`, column exists only for explicitness/future-proofing) vs. genuinely editable per tenant — see open item below before choosing `v:"required|length:3,3"` validation vs. a hardcoded default with no PATCH exposure.
- [ ] **DTO** (`backend/api/v1/settings/settings.go`): add `BaseCurrency` to `SeniorityBonusTierItem`, `SeniorityBonusTierCreateReq`, `SeniorityBonusTierUpdateReq`.
- [ ] **Service logic** (`backend/internal/logic/settings/settings_policy.go`, `SeniorityBonusTiersGet`/`Create`/`Update`, ~lines 216-290): read/write `base_currency` alongside `seniority_bonus_per_month`.
- [ ] **Backend tests**: cover default-USD behavior on create, and whatever validation Phase 1's fixed-vs-editable decision lands on.

## Phase 2 — Frontend

- [ ] **Fix the hardcoded `KHR` label** — [PolicySettingsModal.tsx:652](../frontend/src/components/workforce/settings/PolicySettingsModal.tsx#L652) currently renders `{t.seniority_bonus_per_month.toLocaleString()} KHR`. Change to `USD` (or render the new `base_currency` field once Phase 1 ships it) so the label matches what's actually stored.
- [ ] **DTO** (`frontend/src/lib/api/types.ts`): add `base_currency` to the seniority bonus tier type.
- [ ] **Form inputs** — the add/edit tier form (`PolicySettingsModal.tsx`, `newSnBonus`/`editSnBonus` state around lines 237-252) should show the currency next to the amount input, not just in the table row.

## Open Items (flag, don't resolve here)

- [ ] **Fixed `USD` vs. editable per tenant** — not decided. If fixed, this is a display/documentation fix only (no PATCH field, no validation beyond the DB default). If editable, needs the same effective-dating/audit questions `plant_payroll_currency_setting` already answered.
- [ ] **Relationship to `plant_payroll_currency_setting`** — that table defines a plant's `primary_currency` (commonly `USD`) and `secondary_currency` with an exchange rate. If a plant's primary currency isn't `USD`, decide whether `seniority_bonus_per_month` needs runtime conversion at payroll time, or whether it's always meant to be entered/paid in USD regardless of plant. Same "not decided" flag [Plant_Payroll_Currency_backend.md](Plant_Payroll_Currency_backend.md) Phase 3 already raises for `PAY_RUNS.exchange_rate` — don't resolve independently here.
- [ ] **`SENIORITY_BONUS_SETTING` has no wiring into `PAY_LINE_DETAIL`'s calc engine yet** (already flagged in [Settings_Module_backend.md](Settings_Module_backend.md) line 62 and the blueprint) — this task only fixes the setting's own currency labeling, not how/whether currency conversion happens when the bonus is actually paid.

## Explicitly Not Building Here

- Any `PAY_RUNS`/MOD-04 calc engine wiring — doesn't exist in the backend yet, same gap every other settings table in this blueprint flags.
- Currency conversion logic — this task only labels/stores the currency the amount is already in, it does not convert between currencies.
