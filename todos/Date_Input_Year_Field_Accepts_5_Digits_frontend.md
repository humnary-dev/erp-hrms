# Date Inputs — Year Field Accepts More Than 4 Digits, Producing Garbage Dates

**Source:** User, 2026-08-29: "creat task date control, year cannot type 5 digit." Raised right
after reporting the Employee Contract List Board's "Start Contract Period" custom range (FDC +
Active + 1/8/2026–31/8/2026) returned wrong results — very likely the same root cause: a mistyped
5-digit year in one of the native date inputs silently producing an out-of-range `contract_from`
value. Task file only, no code changed yet.

**Status:** Not started.

---

## Ask

Native `<input type="date">` fields across the app let the year segment accept a 5th (or more)
digit — e.g. typing "20266" instead of "2026" — instead of stopping at 4 digits or rejecting the
extra keystroke. The browser's own date input has no year-length cap by default, so a fat-fingered
extra digit silently produces a technically-valid but nonsensical date (year 20266) that gets sent
straight to the backend as a filter/field value with no client-side guard catching it.

## Current state — confirmed by reading the code

- **No shared date-input component exists anywhere in the frontend.** Every date field in the app
  is a raw native `<input type="date">` — 20 files total, no wrapper, no `maxLength`/`max` year
  guard on any of them:
  `roster/ShiftSwapModal.tsx`, `roster/RosterBulkAssignModal.tsx`, `roster/ShiftAssignmentModal.tsx`,
  `roster/HolidaySwapManagerModal.tsx`, `workforce/tabs/FamilyMembersTab.tsx`,
  `workforce/tabs/DisciplinaryRecordsTab.tsx`, `workforce/tabs/EmployeeUnionsTab.tsx`,
  `workforce/tabs/AuditTrailTab.tsx`, `workforce/tabs/CompensationHistoryTab.tsx`,
  `workforce/unions/EmployeeUnionBoard.tsx`, `workforce/terminations/TerminationBoard.tsx`,
  `workforce/modals/TransferModal.tsx`, **`workforce/contracts/ContractFilterModal.tsx`** (the one
  involved in the "wrong result" report), `workforce/transfers/TransferFilterModal.tsx`,
  `workforce/documents/DocumentFilterModal.tsx`, `workforce/modals/TerminateModal.tsx`,
  `workforce/disciplinary/DisciplinaryFilterModal.tsx`, `workforce/wizards/AddEmployeeWizard.tsx`,
  `admin/HolidayCalendarModal.tsx`, `core-shared/PlantDetailPage.tsx`.
- Some of these already pass a `min`/`max` prop (e.g. `ContractFilterModal.tsx`'s `customStartTo`
  uses `min={customStartFrom || undefined}` to stop the *end* date landing before the *start* date),
  but none of them constrain the **year segment's digit count** — `min`/`max` bound the date value
  once it's a complete, valid date, they don't stop a 5th digit from being typed into the year
  sub-field in the first place.
- **This is a genuine browser quirk, not an app bug per se** — Chromium's native date control lets
  you keep typing digits into the year segment past 4 (Firefox and Safari behave similarly to
  varying degrees). The resulting `.value` is either an oddly-large year (e.g. `20266-08-01`,
  still a syntactically valid ISO date string) or an empty string if the browser decides the result
  is unparseable — either way nothing in this codebase currently catches it before it's sent as a
  query param or form field.
- **Directly reproduces the just-investigated "wrong result" report**: the backend's `contract_from`
  range filter on the Employee Contract List Board was independently verified correct today (fresh
  integration-test run + a live API call with `contract_from_from=2026-08-01&contract_from_to=
  2026-08-31` returned exactly the 5 expected FDC/ACTIVE rows). The most plausible explanation for
  the user seeing a wrong result while using that same custom start-date range picker is a stray
  extra digit in one of the two year fields, not a query-logic bug.

## Recommended solution

Build one shared date-input component and swap all 20 raw `<input type="date">` usages over to it,
rather than patching each file individually:

- New `frontend/src/components/ui/DateInput.tsx` wrapping `<input type="date">`, adding an
  `onChange`/`onInput` guard that rejects (or clamps) any value whose year segment exceeds 4 digits
  — e.g. parse `e.target.value.split("-")[0]`, and if its length is `> 4`, either revert to the
  last valid value or truncate to the first 4 digits before calling the caller's `onChange`.
- Preserve existing props already in use (`value`, `onChange`, `min`, `max`, `className`,
  `aria-label`) so swapping call sites is close to a drop-in replacement.
- Swap all 20 files listed above to the new component (mechanical, one import + tag rename per
  file).

## Open questions

- [ ] Reject-and-revert vs. clamp-to-4-digits on overflow — which behavior reads better to the
      user typing into the field? (Reject/revert avoids ever showing a wrong value; clamping is more
      forgiving of a paste with extra characters.)
- [ ] Should this also guard against a *too-few*-digit year being submitted (e.g. a 1-2 digit year
      left mid-type when the field loses focus), or is that already handled by the native control's
      own validity state? Needs checking per-browser before deciding whether extra handling is
      needed there too.
