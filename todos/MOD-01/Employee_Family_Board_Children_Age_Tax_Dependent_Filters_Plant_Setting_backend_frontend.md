# Employee Family — Board with Age & Tax-Dependent Filters, Children-Age Cutoff as Plant Setting

**Source:** User, 2026-08-28: "create task employee family (filterd ages and taxable inlucde) list
focus children age (cambodia salary law tax allowance for children, age is under 25 years olds)
should setting in plant setting." Task file only, per the standing task-creation convention — no
code changed yet.

**Status:** Done

---

## Ask

A list/board of employee family members, filterable by:
- **Age** (of the family member, e.g. the child)
- **Taxable / included** (whether the member counts as a tax dependent)

...focused on **children**, because Cambodian salary tax law grants a dependent-deduction tax
allowance for children **under 25 years old**. That age cutoff must be a **Plant Setting**
(tenant/plant-configurable), not hardcoded.

## Current state — confirmed by reading the code

**Per-employee family CRUD exists and already has an `is_tax_dependent` flag and a child-age
display — but the age-25 rule itself is not implemented anywhere, and there is no cross-employee
list/board.**

- **Schema** (`backend/manifest/sql/migrations/000013_tbl_employee_family.up.sql`,
  `000059_add_living_together_to_family.up.sql`): `tbl_employee_family` — `id, employee_id,
  family_type CHECK IN ('FATHER','MOTHER','SPOUSE','CHILD'), name, other_name, date_of_birth,
  telephone (encrypted), job, is_living_together, is_tax_dependent, tenant_id`. No age column, no
  check constraint or trigger tying `is_tax_dependent` to `date_of_birth`/age at all.
- **Backend — per-employee only** (`backend/internal/logic/workforce/position_compensation_family.go`,
  RBAC `backend/internal/consts/rbac.go:82-85`): `GET/POST /employees/:id/family`,
  `PATCH/DELETE .../family/:familyId`. `is_tax_dependent` is accepted and stored as a **plain
  user-supplied boolean** — `FamilyCreate`/`FamilyPatch` never read `date_of_birth`, compute an age,
  or validate it against any threshold before persisting the flag. **No cross-employee list/board
  endpoint exists** — same gap as every board before it was built (Transfer, Union, Disciplinary,
  and the just-filed Employee Document board todo).
- **Frontend — per-employee tab only, age is cosmetic** (`FamilyMembersTab.tsx`):
  - `calculateChildAge(dobStr)` (line 49) computes an age purely to render a `"{age} yrs"` badge
    next to a `CHILD` row's date of birth (line 427-431). **It is never used to gate, validate, or
    warn about the `is_tax_dependent` checkbox** — an HR user can mark a 40-year-old `CHILD` record
    as `is_tax_dependent = true` today with zero pushback.
  - The tab's own copy already assumes the Cambodian statutory-deduction use case ("child date of
    birth used for statutory salary tax deduction", "automatically calculate Cambodian salary tax
    dependent allowances" — lines 247, 293) — the UI's language promises automatic calculation that
    doesn't exist yet.
  - No filter UI of any kind on this tab (it's a single employee's full list, not filterable) and,
    per the per-employee-only backend, no board page exists to filter across employees either.
- **Salary tax bracket settings exist but know nothing about dependents.**
  `backend/internal/logic/settings/settings_policy.go:312-410` — `salary_tax_setting` (tenant-wide,
  one row per bracket: `start_amount, rate_by_percentage, deduction_allowance`), managed via
  `PolicySettingsModal.tsx`'s "Salary Tax Brackets" section (`frontend/src/components/workforce/
  settings/PolicySettingsModal.tsx`, `activeSection === "salary_tax_brackets"`). This models
  Cambodia's progressive PIT brackets but has **no concept of a per-dependent deduction amount or a
  dependent age-eligibility cutoff** — those would need to be added, and today live nowhere.
- **No plant-level setting of this shape exists yet.** The two precedents for plant-scoped settings
  are effective-dated tables — `plant_payroll_currency_setting` (000038) and
  `plant_transportation_allowance_setting` (000040), both `plant_id + tenant_id`, `valid_from/
  valid_to`, one active row per plant via a partial unique index. Tenant-wide policy settings (leave,
  seniority bonus, salary tax brackets) instead live in `settings_policy.go`/`PolicySettingsModal.tsx`
  and are surfaced from `PlantDetailPage.tsx`'s "Payroll Policy" card, which is explicitly labeled
  **"Tenant & Plant"** scope (line 880) even though the settings underneath (`salary_tax_setting`
  etc.) are tenant-only today — worth noting since the user is explicitly asking for **plant**-level
  configurability for the age cutoff, which is a step this feature area hasn't taken for anything
  tax-bracket-adjacent yet.
- Next free migration number: `000095` (current head is `000094`, two files at that number
  — `.up`/`.down` pair).

## Recommended solution shape

1. **New age-cutoff setting**, plant-scoped per the ask. Two shape options to decide between (see
   open questions): a simple current-value column (e.g. `plant.child_tax_dependent_max_age` or a
   one-row-per-plant table with no history), or an effective-dated table mirroring
   `plant_transportation_allowance_setting`'s `valid_from/valid_to` pattern, in case the statutory
   age ever changes and past payroll periods need the old value preserved. Default value `25`.
2. **Backend board endpoint**: new `GET /employee-family` (or `/family-board`, naming TBD) — cross-
   employee list joining `tbl_employee_family ef` → `employees e`, scoped via
   `dbkit.ScopeEmployeeOwned`, with filters:
   - **Age** — computed from `date_of_birth` (min/max range, or "under the plant's configured
     cutoff" as a boolean toggle — see open questions on exact filter shape).
   - **Tax dependent / taxable included** — `is_tax_dependent = true/false/either`.
   - Likely also `family_type` (defaulting to `CHILD` given the ask's focus, but not exclusively —
     the underlying table covers all four types).
   - Surface a computed **"exceeds age cutoff"** flag per row (age vs. the plant setting) so HR can
     spot children still marked `is_tax_dependent = true` past the statutory cutoff — this is the
     concrete gap the ask is pointing at.
3. **Backend validation** (new): when `is_tax_dependent = true` is set on a `CHILD` row via
   `FamilyCreate`/`FamilyPatch`, compare `date_of_birth` against the plant's cutoff setting. Decide
   whether to hard-reject (`apierr.Validation`) or just let the board's flag surface it as a
   warning — Cambodian PIT law may or may not carve out exceptions (e.g. disabled adult dependents)
   that a hard block would wrongly prevent; confirm before choosing enforcement level.
4. **RBAC**: add `GET/POST .../employee-family(/export|/report)`-style entries if report/export are
   wanted here too (not explicitly asked this time, unlike the Document board todo) — otherwise just
   the list route. Recommend matching the existing per-employee family routes' role set (`HRAdmin`,
   `HROfficer`).
5. **Frontend**:
   - Plant Settings — add the age-cutoff field to `PlantDetailPage.tsx`'s settings tab, most likely
     as a new field inside (or alongside) the existing "Payroll Policy" card/`PolicySettingsModal.tsx`,
     since that's where `salary_tax_setting` already lives and the two are conceptually paired
     (bracket deductions + dependent eligibility).
   - New board page + `FamilyFilterModal.tsx`, cloning `TransferFilterModal.tsx`'s shape
     (`size="fit"` per [[modal_size_convention]]) with age-range and tax-dependent-included filters.
   - Reuse/extract `calculateChildAge` (currently local to `FamilyMembersTab.tsx`) into a shared
     util so the board and the per-employee tab compute age identically.
   - Consider surfacing the same "exceeds cutoff" flag on `FamilyMembersTab.tsx` itself, not just the
     new board, so HR sees the warning at the point of data entry too.
6. i18n labels (EN/KM/ZH per [[i18n_system]]) for the new filter modal and settings field.

## Open questions

- [ ] **Plant-scoped or tenant-wide?** The ask says "plant setting" explicitly, but the one setting
      it's meant to pair with (`salary_tax_setting`) is tenant-wide, and Cambodian PIT law is
      national, not plant-specific — plant-scoping only matters if different plants represent
      different registered tax entities. Confirm plant-scoping is intentional rather than "plant
      setting" being used loosely to mean "a configurable setting."
- [ ] **Effective-dated or a plain current-value setting?** Mirrors the transportation-allowance
      table's history pattern vs. a simpler single row per plant with no valid_from/valid_to.
- [ ] **Enforcement level**: hard-block `is_tax_dependent = true` past the age cutoff, or just flag/
      warn on the board and leave the checkbox editable? Depends on whether Cambodian law allows any
      exceptions past 25 (e.g. disabled dependents) — needs a real answer, not an assumption.
- [ ] **Exact filter shape for "age"**: a free min/max range, or a single "under the plant's cutoff"
      toggle (simpler, ties directly to the tax-eligibility use case), or both?
- [ ] **Is this a genuinely cross-employee board** (new page, like Transfer/Union Boards) or a
      **filtered view scoped to the current employee's own family list** (i.e., just adding filters
      to `FamilyMembersTab.tsx`)? "List focus children age" reads as the former — a management-wide
      view — but that's a materially larger backend scope (new list endpoint + RBAC) than the latter
      and should be confirmed before starting.
- [ ] **Report/Export**: not explicitly requested this time (unlike the sibling Employee Document
      board todo) — confirm whether they're wanted here too, since the board pattern this mirrors
      always ships with both.
