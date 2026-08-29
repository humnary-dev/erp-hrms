# Add Employee Wizard — Step 1: Single Current Address Input, Auto-Fill Province/City/Postal Code

**Source:** User, 2026-08-29: "summary current address of add new employee page 1 like employee
edit, province, postal code, and city auto create by current address." Task file only, no code
changed yet.

**Status:** Open.

---

## Ask

On the Add Employee wizard, Step 1 ("Current Address" section), collapse the current
address-related inputs down to a single **Current Address** field — matching how the Personal PII
tab's edit mode already does it — and auto-derive **Province, City, and Postal Code** from that
address text instead of making the user type/pick them by hand.

## Current state — confirmed by reading the code

`frontend/src/components/workforce/wizards/AddEmployeeWizard.tsx`:
- State: `addressLine1` (`:69`), `addressLine2` (`:70`), `city` (`:71`), `state` (`:72`),
  `postalCode` (`:73`) — five separate pieces of state.
- Step 1 JSX (`:407-431`), under "Current Address (optional)": free-text `Address Line 1`,
  `Address Line 2`, `City`, `State / Province`, and `Postal Code` inputs — all typed manually by
  the user, no derivation logic at all.
- On submit (`:233-237`) these map straight through to `address_line1`, `address_line2`, `city`,
  `state`, `postal_code` on the create payload — all optional.

`frontend/src/components/workforce/tabs/PersonalPiiTab.tsx` — the referenced "employee edit"
pattern:
- `CAMBODIA_PROVINCES` (`:49-75`, 25 entries) + `autoDetectProvince(addressText)` (`:145-154`):
  lowercases the address text and returns the first province name found as a substring match.
- `handleCurrentAddressChange` (`:266-274`): on every keystroke in the address textarea, re-runs
  `autoDetectProvince` and auto-fills `form.state` **and** `form.city` (city is set equal to the
  detected province — Cambodia's "city/province" field is one and the same in this app's model),
  but only while the province hasn't already been explicitly overridden by the user.
- JSX (`:787-843`): a single "Current Residential Address" textarea (feeds `address_line1`), a
  `Country` dropdown, and a `Province / State` `<select>` (populated from `CAMBODIA_PROVINCES`,
  pre-filled by auto-detection, still user-editable). No separate City input is shown — city rides
  on the province value.
- **Postal Code is NOT auto-derived anywhere in the codebase today.** `form.postalCode` (`:137`)
  is only ever initialized from `employee.postalCode || ""` (`:184`) and sent back verbatim
  (`:309`) — it's a plain free-typed field with zero connection to address/province. There is no
  Cambodia province→postal-code table anywhere in `backend/` or `frontend/` (checked via
  repo-wide grep for `postal_code`/`postalCode`/`PostalCode`).

## What this task needs to add beyond the existing PersonalPiiTab pattern

Province and city auto-fill can be copied directly from `PersonalPiiTab.tsx`'s proven logic.
**Postal code auto-fill has no existing implementation to copy** — it needs new data:
1. A Cambodia province → postal code lookup table (Cambodia's postal system is
   province/district/commune-coded; for a simple auto-fill this should map each of the 25
   provinces in `CAMBODIA_PROVINCES` to one representative postal code, not a full
   commune-level lookup — flagged as an open question below).
2. Once that table exists, both `PersonalPiiTab.tsx` (which currently leaves Postal Code fully
   manual) and the new wizard Step 1 logic should derive postal code from the detected province,
   the same way city already derives from province.

## Recommended change

1. Extract `CAMBODIA_PROVINCES` + `autoDetectProvince` (and the new province→postal-code table)
   into a shared module, e.g. `frontend/src/lib/cambodiaProvinces.ts`, so
   `AddEmployeeWizard.tsx` and `PersonalPiiTab.tsx` both import one source of truth instead of
   maintaining copies that can drift.
2. In `AddEmployeeWizard.tsx`: collapse `addressLine1`/`addressLine2` into one `currentAddress`
   state value bound to a single textarea; wire its `onChange` through an
   `autoDetectProvince`-driven handler (mirroring `PersonalPiiTab.tsx:266-274`) that fills
   `state`, `city` (= detected province), and `postalCode` (from the new lookup table) — each only
   while the user hasn't already manually overridden that specific field.
3. Swap the free-text `State / Province` input for a `<select>` sourced from the shared province
   list (matching `PersonalPiiTab.tsx:829-843`).
4. Decide whether City and Postal Code stay visible as read-only/auto-filled-but-editable fields
   in Step 1, or are hidden entirely and only computed at submit time — see Open Questions.
5. Apply the same postal-code auto-fill to `PersonalPiiTab.tsx` once the lookup table exists, so
   edit mode and the wizard behave consistently (currently edit mode leaves postal code manual
   too).

## Task Breakdown

1. Source/confirm a Cambodia province → postal code table (25 entries) and add it alongside
   `CAMBODIA_PROVINCES` in a shared module.
2. Extract `CAMBODIA_PROVINCES` + `autoDetectProvince` out of `PersonalPiiTab.tsx` into
   `frontend/src/lib/cambodiaProvinces.ts`; update `PersonalPiiTab.tsx` to import from there.
3. In `AddEmployeeWizard.tsx`: replace `addressLine1`/`addressLine2` with one `currentAddress`
   field; add the auto-detect handler for province/city/postal code; swap the province input for
   a `<select>`.
4. Decide Step 1 layout for City/Postal Code (visible read-only vs. hidden-and-computed) and
   implement accordingly.
5. Wire the same postal-code auto-fill into `PersonalPiiTab.tsx`'s `handleCurrentAddressChange`.
6. Verify: `go build`/`tsc` are not applicable to this frontend-only change beyond `tsc --noEmit`;
   drive the Add Employee wizard in the browser and confirm typing a Phnom Penh / Battambang /
   etc. address auto-fills province, city, and postal code correctly, and that manually
   overriding any one of them doesn't get clobbered by later keystrokes in the address field.

## Open Questions

- [ ] Postal code precision: is a single representative postal code per province acceptable, or
      does this need finer (district/commune) granularity? If finer granularity is required, this
      task's scope grows significantly (need a real dataset, not a 25-row table).
- [ ] Should City and Postal Code remain visible in Step 1 as auto-filled-but-editable fields
      (consistent with how Province is shown), or be dropped from the visible form and only set
      on the submit payload?
- [ ] Extract province/postal-code data to a shared module now (recommended, avoids drift between
      `AddEmployeeWizard.tsx` and `PersonalPiiTab.tsx`), or copy into the wizard for a faster,
      more contained change?
