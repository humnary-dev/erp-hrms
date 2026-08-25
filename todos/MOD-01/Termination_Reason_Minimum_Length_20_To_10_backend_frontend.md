# Termination Reason — Lower Minimum Length from 20 to 10

**Source:** User, 2026-08-25: "minimum termination reason from 20 words to 10." Task file only —
no code changed yet.

**Status:** Done

---

## Ask

Lower the minimum length required for `termination_reason` when terminating an employee, from 20
to 10.

## Important correction found while scoping this — read before implementing

**The existing rule is a minimum of 20 *characters*, not 20 *words*.** Confirmed at every layer:

- `backend/internal/logic/workforce/termination.go:20-21`: `const MinTerminationReasonLength = 20`,
  commented as "§5.4's floor on `termination_reason`", enforced by character count
  (`len(in.TerminationReason) < MinTerminationReasonLength`, line 43).
- `backend/api/v1/workforce/employees.go:246`: `TerminationReason string
  \`json:"termination_reason" v:"required|min-length:20"\`` — GoFrame's `min-length` validator is
  also a character-count check, not a word-count check.
- `frontend/src/components/workforce/modals/TerminateModal.tsx` (5 occurrences of the literal `20`:
  lines 28-29, 76, 129, 140-141) — the UI's own copy calls it "Min 20 characters" / "20 min chars",
  and the live counter (`reason.length`) counts characters.

No word-count logic (e.g. splitting on whitespace) exists anywhere in this path. Assuming the ask
means "characters" (matching how the existing rule actually works and is worded everywhere) unless
told otherwise — genuinely computing a *word* minimum would be new logic, not a threshold tweak,
and is a materially different (and unusual) validation rule. **Confirm this assumption before
implementing** if there's any doubt.

## Where the number 20 needs to change (all confirmed by reading the code)

1. **`backend/internal/logic/workforce/termination.go:21`** — `MinTerminationReasonLength = 20` →
   `10`. This single constant drives the `Terminate()` function's own check (line 43-44); no other
   backend logic duplicates the number.
2. **`backend/api/v1/workforce/employees.go:246`** — validator tag `min-length:20` → `min-length:10`
   on `TerminationReq.TerminationReason` (or whatever the exact struct name is — confirm at that
   line). This is a separate, independently-enforced copy of the same rule at the API-input-
   validation layer, not derived from the `termination.go` constant — both must be changed together
   or the two layers will disagree (API layer would still reject 10-19 char reasons even after the
   logic-layer constant changes).
3. **`frontend/src/components/workforce/modals/TerminateModal.tsx`** — five separate hardcoded `20`
   literals, all needing to become `10` together:
   - Line 28-29: client-side validation check + error message text
     ("must be at least 20 characters long (backend MinTerminationReasonLength rule)").
   - Line 76: submit-button `disabled` condition (`reason.length < 20`).
   - Line 129: field label ("Termination Audit Reason (Min 20 characters)").
   - Line 88: warning banner copy ("Reason must be audit-compliant (min 20 chars)").
   - Line 140-141: live character counter ("`{reason.length} / 20 min chars`") and its
     pass/fail color condition (`reason.length >= 20`).
4. **`modules/MOD-01_HRM_Workforce.md:981`** — the module spec itself documents this as
   "`termination_reason` — required (min 20 characters)" under "5.4 Termination Rules". This is the
   spec `termination.go`'s own comment (`§5.4's floor`) traces back to — the spec doc should be
   updated to say 10 alongside the code change, or the spec and implementation will silently
   diverge.

## Not affected

- `backend/internal/integrationtest/e2e_test.go:62` and `employee_test.go:90` already use
  termination-reason test strings well over 10 characters (and over 20), so lowering the minimum
  doesn't break either existing integration test. No test changes required, though a new test
  asserting a 10-19 character reason is now accepted (and <10 is still rejected) would be worth
  adding to actually cover the new boundary.

## Open questions

- [ ] Confirm "20 words" in the ask really means the existing 20-*character* rule (see correction
      above) — this determines whether this is a one-number threshold change or new word-counting
      logic.
