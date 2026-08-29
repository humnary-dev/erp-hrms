# Date Input — Keyboard Entry Loses Focus Mid-Type (Auto-Blur Fires Too Early)

**Source:** User, 2026-08-29: "date input cannot use keyboard to completed second keydown focus
will go to other control." Task file only, no code changed yet.

**Status:** Done

---

## Ask

Typing a date into any date field via keyboard doesn't work reliably — after a second keydown,
focus jumps away to another control on the page, interrupting keyboard entry before the user is
done.

## Root cause — confirmed by reading the code

- All date fields route through the shared `DateInput` wrapper
  (`frontend/src/components/ui/DateInput.tsx`), which was recently changed by
  [[Date_Input_Picker_Stays_Open_After_Select_frontend]] to auto-`blur()` the input as soon as its
  value becomes a complete `YYYY-MM-DD` string (`DateInput.tsx:44-49`), so the native
  active/expanded styling clears without requiring an outside click.
- That fix only considered the "pick a full date via the calendar popup" path. It didn't account
  for **editing one segment of an already-populated date via keyboard**: native `type="date"`
  inputs fire `onChange` after *every* segment edit, not just when the whole value first becomes
  complete.
- Concretely: a field already holds `2026-01-15`. The user clicks/tabs into the month segment and
  types `0` then `8` to change it to August. Day (`15`) and year (`2026`) are already filled, so
  the moment the second keydown completes the month segment, `e.target.value` is
  `2026-08-15` — a fully valid date — `isCompleteDateValue()` returns true, and
  `requestAnimationFrame(() => inputRef.current?.blur())` fires immediately, moving focus to the
  next control in tab order. The user never got a chance to continue editing day/year (or even
  realize the field jumped away) because this happens on every completing keystroke, not only on
  a genuinely-finished, freshly-typed date.
- This reproduces on **any** keyboard edit that happens to complete the value on that keystroke —
  not just re-editing the month; e.g. typing year digits into a field that already has a valid
  month/day will blur as soon as the 4th year digit is typed, even if the user meant to keep
  tabbing/typing further (e.g. re-checking the value, or the form has additional keyboard-driven
  steps expected right after).

## Recommended solution

The blur-on-complete behavior from `[[Date_Input_Picker_Stays_Open_After_Select_frontend]]` is
only actually needed to dismiss the **native calendar popup** after a mouse/pointer pick — not
after ordinary keyboard segment edits. Distinguish the two paths in `DateInput.tsx` instead of
blurring on every `onChange` that happens to be complete:

- Track whether the value change originated from a pointer interaction with the calendar popup
  (e.g. via `onChange`'s `nativeEvent` — pointer-originated date commits typically arrive as an
  `input`/`change` pair without intervening `keydown` on the input) vs. a `keydown`/`keypress` on
  the input itself, and only auto-blur for the former.
- Simpler alternative: only auto-blur when the value transitions from **empty or partial** to
  complete (i.e., this is the first time in this focus session the value became valid), not on
  every subsequent completing edit of an already-complete value. Track "was already complete
  before this change" (e.g. via a ref holding the previous value) and skip the blur if
  `isCompleteDateValue(previousValue)` was already true — that still blurs after a fresh pick from
  an empty/partial field but leaves an already-complete date's segment-by-segment keyboard edits
  alone.
- Whichever approach is chosen, verify against both original bugs it must not regress:
  [[Date_Input_Picker_Stays_Open_After_Select_frontend]] (calendar pick should still auto-close)
  and [[Date_Input_Year_Field_Accepts_5_Digits_frontend]] (5-digit year guard, unrelated code path,
  should be unaffected).

## Task Breakdown

1. Reproduce: focus a date field that already has a value, use keyboard only to edit one segment
   (e.g. retype the month) and confirm focus jumps away before the user finishes.
2. Update `DateInput.tsx`'s `handleChange` to only auto-blur on a genuine empty/partial → complete
   transition (previous value not already complete), not on every completing edit.
3. Re-verify the original "picker stays open" scenario still auto-collapses: select a date from the
   calendar popup on an empty field — should still blur immediately.
4. Re-verify keyboard-only full date entry into an **empty** field still works end-to-end (typing
   all three segments MM/DD/YYYY without the field losing focus mid-entry) and that editing a
   **populated** field's single segment via keyboard no longer blurs.
5. `npx tsc --noEmit` and check `DateInput.tsx` for new ESLint diagnostics.

## Explicitly Not Changing
- Not touching the 5-digit year guard (`yearSegmentTooLong`) — unrelated, already correct.
- Not introducing a custom calendar widget — still relying on the native `type="date"` control.
