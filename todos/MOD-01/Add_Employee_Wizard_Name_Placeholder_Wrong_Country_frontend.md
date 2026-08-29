# Add Employee Wizard — First/Last Name Placeholders Use Vietnamese Names, Not Local (Khmer)

**Source:** User, 2026-08-29: "placeholder of first name and last name don't use vietnamese name.
you can use plant's address as principle to calculate 'Local Name' format." Task file only, no
code changed yet.

**Status:** Done

---

## Ask

The First Name / Last Name input placeholders in the employee-creation flow show Vietnamese
example names, which doesn't match the tenant's actual locale. Placeholder examples should reflect
the **local name format for the plant's country** — derived from the plant's own address data,
not hardcoded to an unrelated country.

## Root cause — confirmed by reading the code

- `frontend/src/components/workforce/wizards/AddEmployeeWizard.tsx:215` — First Name input:
  `placeholder="Minh"`.
- `frontend/src/components/workforce/wizards/AddEmployeeWizard.tsx:219` — Last Name input:
  `placeholder="Nguyen"`. Both are Vietnamese given/family name examples.
- This is inconsistent with the rest of the app, which already uses **Khmer (Cambodian)** name
  examples everywhere else names are entered:
  - `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx:388` — `placeholder="e.g. Chea
    Sokha"` (English/Latin transliteration of a Khmer name).
  - `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx:408` — Khmer-script native name
    placeholder `e.g. ជា សុខា`.
  - `frontend/src/components/workforce/tabs/FamilyMembersTab.tsx:608` — `placeholder="e.g. Sok
    Vanna"`.
  - `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx:808` — Cambodian address example
    ("Phum Svay Thom, Sangkat Svay Dangkum, Krong Siem Reap, Siem Reap").
- The tenant's plant data itself is Cambodian: `frontend/src/components/core-shared/
  PlantDetailPage.tsx:112-113` has a plant `address` of "Phnom Penh Special Economic Zone,
  National Road 4, ... Phnom Penh, Cambodia" plus a parallel `address_khmer` field — confirming
  the app already treats the plant's `address` string as the signal for which country/script this
  tenant operates in (same "Native Khmer / Chinese / Local Name" concept referenced at
  `EmployeeDetailPage.tsx:292`).
- So `AddEmployeeWizard.tsx`'s Vietnamese placeholders are a one-off inconsistency — every other
  name-entry field in the app already independently converged on Khmer examples; the wizard was
  just never updated to match.

## Recommended solution

- Minimum fix: change `AddEmployeeWizard.tsx:215` and `:219` placeholders from `"Minh"` /
  `"Nguyen"` to Khmer examples consistent with the rest of the app, e.g. `"Sokha"` (first name) /
  `"Chea"` (last name) — matching the `PersonalPiiTab.tsx` "Chea Sokha" convention already in use.
- Better/matches the user's framing ("use plant's address as principle to calculate 'Local Name'
  format"): don't hardcode a single country's examples at all. Derive the placeholder from the
  **selected plant's `address`** (already available via `usePlantsQuery()` / `effectivePlantId` in
  `AddEmployeeWizard.tsx:34,66`, though `PlantListItemDTO` — `lib/api/types.ts:501-507` — currently
  only exposes `id/name/code/headcount/authorized_headcount`, not `address`; the full `address`
  field lives on the plant-detail fetch used by `PlantDetailPage.tsx`). This would need either:
  1. Extending `PlantListItemDTO`/`fetchPlants` to include `address` (or a lighter `country` field)
     so the wizard can read the selected plant's country without a second fetch, or
  2. A small static country → example-name-pair lookup keyed off a country name/code parsed from
     the plant's address, defaulting to the current tenant's Khmer examples when no match is found.
  Given this tenant is Cambodia-only in practice (every plant lives in Phnom Penh SEZ), the
  static-lookup approach is likely overkill for a placeholder string — flag this as an open
  question rather than pre-deciding it.

## Task Breakdown

1. Decide scope (see Open Questions): hardcode corrected Khmer placeholders vs. derive from plant
   address/country dynamically.
2. Update `AddEmployeeWizard.tsx:215` (`placeholder="Minh"` → local first-name example) and `:219`
   (`placeholder="Nguyen"` → local last-name example).
3. If deriving dynamically from plant address: extend `PlantListItemDTO` (`lib/api/types.ts:501`)
   and the backend plant-list response with a `country` (or reuse `address`) field, thread it
   through `usePlantsQuery()`/`effectivePlantId` in the wizard, and compute the placeholder pair
   from it.
4. Grep for any other raw Vietnamese-name placeholders in employee-related forms beyond this
   wizard (none found in this pass — `Minh`/`Nguyen` in `AddEmployeeWizard.tsx` were the only
   hits) to confirm this is the only occurrence before closing the task.

## Open Questions
- [ ] Hardcode corrected Khmer example names (fast, matches every other field in the app today) vs.
      build actual plant-address-driven placeholder logic (more general, but this tenant currently
      only operates in Cambodia — is the generality worth the extra plumbing)?
