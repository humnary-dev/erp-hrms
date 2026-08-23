# Employment Contract Stage Setting + Next-Contract Renewal Suggestion — Task List

**Source of truth:** [db-blueprint/02-setting.md §PROFILE_SETTING](../db-blueprint/02-setting.md) (existing
`contract_end_pattern`/`contract_end_day_threshold`, the rounding rule this feature composes with, not
replaces) and [db-blueprint/03-workforce.md §TBL_EMPLOYEE_CONTRACT](../db-blueprint/03-workforce.md).
Neither doc currently describes stage-duration configuration or a renewal-suggestion concept — this is
new; the blueprint needs a new `§EMPLOYMENT_CONTRACT_STAGE_SETTING` entry once this ships.
**Cross-reference:** [Cambodia_Garment_Factory_MockData_ContractPositionOrgChart_backend.md](Cambodia_Garment_Factory_MockData_ContractPositionOrgChart_backend.md)
— the mock data hand-computed exactly the progression (2mo `PROBATION` → 6mo `FDC` renewals capped at
24mo → 2mo `FDC` bridge → open-ended `PERMANENT`) that this task turns into a real, tenant-configurable,
UI-driven setting instead of a one-off Python script's hardcoded constants.

**Request:** two related pieces:
1. **Employment Contract Stage Setting** — a tenant-configurable setting for the contract-stage
   durations (probation months, FDC renewal months, FDC cumulative cap months, final bridge months,
   auto-convert-to-PERMANENT toggle) that currently exist only as hardcoded assumptions in the mock-data
   script, not as real tenant policy.
2. **Next Contract renewal suggestion** — when an employee's current `tbl_employee_contract` row is
   near/at `contract_to`, compute what the next contract *should* be (type + `contract_from`/
   `contract_to`) per the stage setting above, surface it to HR, and let them confirm (creating the real
   row via the existing create endpoint) or adjust it first. Not a stored/cached field — computed live
   from the setting + the employee's contract history each time it's requested.

**Status: superseded.** This system was built (by a different, larger effort than this doc scoped)
under [Contract_Evaluation_Batch_Renew_And_Worker_Confirmation_System.md](../Contract_Evaluation_Batch_Renew_And_Worker_Confirmation_System.md),
which also covers evaluation/batch-renewal/worker-confirmation beyond what this doc planned. That
doc's §6 Revision section documents a correction to the next-contract default logic and adds the
`profile_setting.contract_expiry_alert_days` field this doc anticipated in its Open Items. Kept here
for the original design rationale (the FK-vs-code-matching discussion in Open Items below still
applies to the shipped schema); treat the other doc as current for implementation status.

---

## Phase 1 — Backend

- [ ] **Migration**: new table `employment_contract_stage_setting` (one row per tenant, same shape as
  every other dedicated settings table — see `contract_severance_setting`/`seniority_bonus_setting` for
  precedent — rather than bolting onto `profile_setting`, which the research below found is already an
  unthemed grab-bag and has **no real backend endpoint at all today**, see Open Items):
  ```sql
  CREATE TABLE employment_contract_stage_setting (
    tenant_id                      UUID     PRIMARY KEY REFERENCES tenants(id),
    probation_duration_months      SMALLINT NOT NULL DEFAULT 2,
    fdc_renewal_duration_months    SMALLINT NOT NULL DEFAULT 6,
    fdc_cumulative_cap_months      SMALLINT NOT NULL DEFAULT 24,
    fdc_bridge_duration_months     SMALLINT NOT NULL DEFAULT 2,
    auto_convert_to_permanent_at_cap BOOLEAN NOT NULL DEFAULT TRUE,
    probation_contract_type_id     UUID     REFERENCES tbl_employment_contract(id),
    fdc_contract_type_id           UUID     REFERENCES tbl_employment_contract(id),
    permanent_contract_type_id     UUID     REFERENCES tbl_employment_contract(id),
    updated_at                     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by                     UUID     REFERENCES users(id)
  );
  ```
  The three `*_contract_type_id` FKs exist because `tbl_employment_contract` is tenant-customizable
  (its own comment: "a tenant customizes its own contract types") — the suggestion engine needs an
  explicit, non-string-matched way to know *which* of a tenant's contract-type rows represents
  "probation" vs "FDC" vs "permanent" rather than guessing off `code = 'PROBATION'`. See Open Items for
  the alternative (code-matching) if the explicit-FK approach turns out to be overkill.
- [ ] **DTO** (`backend/api/v1/settings/settings.go`, alongside the other settings Get/Put pairs):
  `EmploymentContractStageSettingGetRes` / `...PutReq` mirroring the columns above.
- [ ] **Service logic** (`backend/internal/logic/settings/settings_policy.go`, new numbered section
  following the existing `// N. <Setting Name>` block convention): `EmploymentContractStageSettingGet`/
  `Put`.
- [ ] **RBAC** (`backend/internal/consts/rbac.go`): follow the settings-module convention found in this
  repo (**not** a strict "GET/PUT must be identical" rule — the actual pattern across existing settings
  is "GET ⊇ PUT", e.g. `contract-severance`'s `GET: {HRAdmin, SystemAdmin, PayrollManager}` /
  `PUT: {HRAdmin, SystemAdmin}`):
  ```go
  "GET:/api/v1/workforce/settings/employment-contract-stage": {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
  "PUT:/api/v1/workforce/settings/employment-contract-stage": {RoleHRAdmin, RoleSystemAdmin},
  ```
  Whatever list is chosen, verify it manually with a **non-HR_ADMIN** token too — an HR_ADMIN dev-token
  is present in every role list in this codebase and will hide a real GET/PUT asymmetry in manual
  testing.
- [ ] **Suggestion engine** (`backend/internal/logic/workforce/`, likely a new
  `contract_renewal_suggestion.go` next to `position_compensation_contracts.go`): a function
  `SuggestNextContract(ctx, employeeID string) (*NextContractSuggestion, error)` that:
  1. Loads the employee's current `ACTIVE` `tbl_employee_contract` row and `employees.join_date`.
  2. Loads `employment_contract_stage_setting` for the tenant.
  3. Determines cumulative tenure in months from `join_date` to (today, or the current contract's
     `contract_to` if renewing ahead of expiry) and maps it to the next stage per the setting's
     durations (mirror the bucket logic the mock-data Python script used — see the cross-referenced
     todo — but as real, tested Go code, not a one-off script).
  4. Computes `contract_from` (= current contract's `contract_to + 1 day`) and `contract_to` by calling
     the **existing** `DeriveContractEndDate(ctx, contractFrom, durationMonths)` — do not duplicate that
     date math, this task only decides which `durationMonths`/`employment_contract_id` to feed it.
  5. Returns the suggestion; does **not** write anything. Actually creating the contract stays on the
     existing `POST /employees/:id/contracts` (`ContractCreate`) — the frontend calls that endpoint
     with the suggested values pre-filled (adjustable), so no new create/write logic is needed here.
- [ ] **New read endpoints** (`backend/api/v1/workforce/position_compensation.go`, next to the existing
  `/employees/:id/contracts` pair):
  - `GET /employees/:id/contracts/next` — single-employee suggestion preview (wraps
    `SuggestNextContract`).
  - `GET /workforce/contracts/renewal-queue?within_days=30` — tenant-wide list of employees whose
    current contract's `contract_to` falls within `within_days`, each row carrying its suggestion —
    needed so HR can *discover* who's coming due rather than only checking one employee at a time. Can
    be deferred to a follow-up if scope needs trimming — see Open Items.
- [ ] **Backend tests**: stage-duration boundary cases (probation→FDC transition, each FDC renewal
  boundary, the cap→bridge→permanent transition, an employee already past the cap with no renewal
  created), the `auto_convert_to_permanent_at_cap = false` path (what should the suggestion be then? —
  unresolved, see Open Items), and RBAC (both allowed and denied roles, not just HR_ADMIN).

## Phase 2 — Frontend

- [ ] **Decide which modal owns this** — `ProfileSettingsModal.tsx` (thematically closer: composes
  directly with its existing `contract_end_pattern`/`contract_end_day_threshold` fields) vs.
  `PolicySettingsModal.tsx` (where every other tenant-configurable setting toggle actually lives). See
  Open Items — `ProfileSettingsModal.tsx` currently has no real backend behind it at all today.
- [ ] **DTO** (`frontend/src/lib/api/types.ts`): `EmploymentContractStageSettingDTO` matching the
  backend shape.
- [ ] **Fetch/update pair** (`frontend/src/lib/api/settings.ts`) + React Query hook
  (`frontend/src/hooks/useSettings.ts`) + query key (`frontend/src/lib/api/queryKeys.ts`), following the
  existing per-setting pattern.
- [ ] **Settings form**: five inputs (4 month-counts + 1 toggle) plus 3 contract-type pickers (dropdown
  sourced from `EmploymentContractList`, the existing tenant contract-type master list).
- [ ] **Next-contract suggestion UI**: extend the existing `ContractHistoryTab.tsx` — it already has an
  "Extend Contract" modal that *previews* a computed `contract_to` via a client-side mirror of
  `DeriveContractEndDate` (`frontend/src/lib/contractEndDate.ts`) but never persists anything. Wire that
  preview to `GET /employees/:id/contracts/next` for the *type* + duration suggestion (not just the
  end-date math it already does), and make "Confirm" actually call `POST /employees/:id/contracts`
  instead of only setting local state as it does now.
- [ ] **Renewal queue UI** (if Phase 1's `renewal-queue` endpoint is built): a list/dashboard view —
  possibly replacing the static hardcoded `"2 Expiring"` badge already sitting unused in
  `Sidebar.tsx:30` under "Compliance & Safety", which is presumably what that badge was always meant to
  become.

## Open Items (flag, don't resolve here)

- [ ] **Explicit FK contract-type mapping vs. code-matching** — the migration above adds 3 nullable FK
  columns (`probation_contract_type_id`/`fdc_contract_type_id`/`permanent_contract_type_id`) so the
  suggestion engine doesn't have to assume a tenant's `tbl_employment_contract.code` values are
  literally `'PROBATION'`/`'FDC'`/`'PERMANENT'` (today's dev seed happens to use those codes, but
  nothing enforces it tenant-wide). If that's judged over-engineered for a single-tenant dev product
  today, code-matching is simpler but brittle the moment a tenant renames/adds contract types — decide
  before implementing, don't default to one silently.
- [ ] **`auto_convert_to_permanent_at_cap = false` behavior is undefined** — if a tenant turns this off,
  what does the suggestion engine do once tenure exceeds the cap + bridge? Keep suggesting another FDC
  renewal forever (silently non-compliant with the 2-year-cap premise the whole feature is modeled on)?
  Return an error/warning state instead of a suggestion? Not decided.
- [ ] **`profile_setting` has no real backend today** — discovered during research: `GET/PUT
  /settings/profile` exist only as MSW mocks in the frontend (`frontend/src/mocks/handlers.ts:714,724`);
  there is no controller/service/RBAC entry backing them at all. This is a **pre-existing, unrelated
  gap**, not something this task caused — flagging because Phase 2's "which modal owns this" decision
  interacts with it (if `ProfileSettingsModal.tsx` is chosen, that modal's save action currently has
  nothing real to call).
- [ ] **`EXPIRED` status is dead** — `tbl_employee_contract.status` has an `EXPIRED` value in its CHECK
  constraint that no code path ever sets (confirmed: no cron/job transitions `ACTIVE`→`EXPIRED` on
  `contract_to` passing). A renewal-queue feature makes this more visible (an employee past `contract_to`
  with no renewal still shows `status = 'ACTIVE'`), but adding a background job to flip status is a
  separate, larger piece of infrastructure that doesn't exist anywhere in this backend yet — don't take
  it on silently as part of this task.
- [ ] **Per-grade/position variation** — real Cambodian labor practice sometimes treats skilled vs.
  unskilled workers differently (e.g. a single longer FDC vs. renewed shorter ones). This spec assumes
  one tenant-wide rule with no per-grade/position override. Flag if that assumption is wrong before
  building.

## Explicitly Not Building Here

- Any cron/scheduled job that auto-flips `tbl_employee_contract.status` to `EXPIRED`.
- Payroll/severance calc-engine wiring for whatever contract type the renewal produces — that's
  `contract_severance_setting`'s and MOD-04's concern, already flagged as a gap elsewhere in this repo's
  settings docs.
- Per-grade/position stage-duration overrides (see Open Items) — single tenant-wide rule only, unless
  redirected.
- Any change to `DeriveContractEndDate`/`addMonthsClamped`/the rounding-pattern logic itself — this
  feature is purely a consumer of that existing function, not a modification of it.
