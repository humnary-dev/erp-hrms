# Date Input — Native Picker Doesn't Collapse After Selecting a Date

**Source:** User, 2026-08-29: "date control, I selected 1/8/2026 and I need another click outside
date control to return normal state." Task file only, no code changed yet.

**Status:** Done.

---

## Ask

After picking a date from the native calendar popup on a date field (e.g. typing/selecting
1/8/2026), the field visually stays in its "active/expanded" state — it doesn't return to its
normal resting appearance until the user clicks somewhere else on the page. Expected: the control
should return to its normal state as soon as a date is chosen, without a separate dismiss click.

## Root cause

- All date fields use the shared `DateInput` wrapper (`frontend/src/components/ui/DateInput.tsx`)
  around a native `<input type="date">` — no raw `type="date"` call sites remain.
- No custom calendar widget exists in the app; the lingering "active" appearance is the browser's
  native date-input focus/active styling (especially WebKit/Safari), not app-rendered markup.
- Same family of issue as `[[Safari_Select_Height_Control_Fix_frontend]]` — a WebKit native-control
  quirk where focus stays on the input after a calendar pick until the user clicks elsewhere.

## Solution

In `DateInput.tsx`, after `onChange` commits a complete `YYYY-MM-DD` value, call
`inputRef.current.blur()` inside `requestAnimationFrame` so focus/active styling clears immediately
without waiting for an outside click. Partial or invalid values (including 5-digit year rejects) do
not blur, so keyboard date entry is unaffected mid-typing.

## Verification

- [x] All date fields route through `DateInput` (grep: zero raw `type="date"` outside the wrapper).
- [x] `npx tsc --noEmit` passes with 0 errors.
- [x] `DateInput.tsx` has no new ESLint diagnostics.
