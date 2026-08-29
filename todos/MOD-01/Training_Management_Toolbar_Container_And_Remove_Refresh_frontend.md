# Training Management — Wrap Filter Toolbar + List in One Container, Remove Refresh Button

**Source:** Conversation request, 2026-08-29. User asked to add a container around the "filter toolbar and list" and remove the Refresh button in Training Management (`frontend/src/components/workforce/training/TrainingBoard.tsx`).

**Status:** Done

---

## Current state

`TrainingBoard.tsx` currently renders the filter toolbar and the sessions table as two **separate** top-level blocks:

- Filter toolbar (`TrainingBoard.tsx:484-565`) — bare `<div className="flex flex-col gap-2">` wrapper, no card/border. Contains the Filters button, active-filter chips, and the **Refresh** button (`TrainingBoard.tsx:500-507`, `RefreshCw` icon, calls `boardQuery.refetch()`).
- Sessions table (`TrainingBoard.tsx:576` onward) — its own `rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs overflow-hidden` card.

This is inconsistent with sibling boards in the same module family, which wrap **both** the filter toolbar and the list/table inside a single bordered container. See `ContractListBoard.tsx:504` (`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 shadow-xs space-y-3`), which opens right before the toolbar row and doesn't close until after the table's `overflow-x-auto` wrapper (`ContractListBoard.tsx:573`). Same pattern in `TerminationBoard.tsx`, `DisciplinaryBoard.tsx`, `EmployeeDocumentBoard.tsx`, `PositionCompensationBoard.tsx`, `TransferBoard.tsx`, `EmployeeUnionBoard.tsx`.

## Task Breakdown

1. **Merge toolbar + table into one container** in `TrainingBoard.tsx`:
   - Wrap the filter toolbar block (currently `484-565`) and the table block (currently `576` onward, through its closing tag) in a single `rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 shadow-xs space-y-3` container, matching `ContractListBoard.tsx:504`.
   - Drop the table's own separate `rounded-xl border ... shadow-xs overflow-hidden` styling on its outer div since the new parent container now provides the card chrome (keep `overflow-x-auto` on the inner scroll wrapper, matching `ContractListBoard.tsx:573`'s `overflow-x-auto rounded-lg border ...` inner treatment for the table itself).
   - Keep the `boardQuery.isError` alert block (`567-574`) positioned between the toolbar and the table, still inside the new outer container (or immediately above it — check how `ContractListBoard.tsx` positions its own error/empty states and mirror that).
2. **Remove the Refresh button** (`TrainingBoard.tsx:500-507`):
   - Delete the `<button onClick={() => boardQuery.refetch()}>` with `RefreshCw` icon and its wrapping conditional spin class.
   - Remove the now-unused `RefreshCw` import (`TrainingBoard.tsx:15`) if nothing else in the file uses it.
   - Confirm no other UX depends on manual refresh (e.g. check whether `boardQuery` already refetches on filter change / window focus via React Query defaults — if so, removing the button loses no functionality).
3. Verify the "Filters" button, active-filter chips, and "Clear all filters" row (`531-564`) still render correctly inside the merged container's padding/spacing.
4. Visually check both the empty state and populated state render with the merged container in light and dark mode — the table's `overflow-hidden` removal shouldn't clip the filter chips or double the border on the table itself.

## Explicitly Not Changing
- Not touching `TrainingFilterModal` internals.
- Not touching the print/report buttons (`Schedule Report`, `Training Report`) — only the Refresh button is being removed.
- Not applying this container change to other boards (Contracts, Terminations, etc.) — they already have it; only Training Management is out of sync.
