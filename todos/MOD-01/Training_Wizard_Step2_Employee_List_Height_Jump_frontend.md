# Training Wizard — Step 2 "Enroll employees" Panel Resizes on Filter Change

**Source:** User, 2026-08-29: "fix height size for training add/edit 'Page 2', filted selectted it
change size" — on the training session wizard's step 2 (enroll employees), changing a filter
(department/line/position/search) makes the modal/panel change height instead of staying a fixed
size.

**Status:** Done

## Root cause (confirmed by reading the code)

`frontend/src/components/workforce/training/TrainingSessionWizard.tsx`, step 2 employee results
panel (~line 361-402):

```tsx
<div className="rounded-lg border ... overflow-hidden">
  {eligibleQuery.isLoading ? (
    <div className="... py-10 ...">Loading employees...</div>
  ) : eligibleItems.length === 0 ? (
    <div className="py-10 ...">No eligible employees match the current filters.</div>
  ) : (
    <ul className="... max-h-[320px] overflow-y-auto">
      {eligibleItems.map(...)}
    </ul>
  )}
</div>
```

The three branches (loading / empty / populated list) have no shared fixed height — the populated
list uses `max-h-[320px]` (shrinks to fit however many rows match), and the loading/empty states
use `py-10` padding instead of a matching height. Every time `departmentId`, `lineId`,
`positionId`, or `employeeSearch` changes, `eligibleQuery` re-fetches (`TrainingSessionWizard.tsx:76-87`)
and the result count changes, so this container — and with it the whole modal
(`w-[720px] max-h-[90vh] flex flex-col`) — visibly grows/shrinks on every filter change. The
"Back"/"Enroll" footer and the filter row above jump position as a result.

## Fix direction

Give the results container (all three branches: loading, empty, populated) the same fixed height
— e.g. `h-[320px]` instead of `max-h-[320px]` on the `<ul>`, and give the loading/empty
placeholder `<div>`s `h-[320px] flex items-center justify-center` instead of `py-10` — so
selecting a filter never changes the panel's or modal's overall size, only what scrolls inside it.

## Scope

Frontend only, single file: `frontend/src/components/workforce/training/TrainingSessionWizard.tsx`.
No backend changes.
