# Training Management — Move Active Filter Chips Right After "Filters" Button

**Source:** Conversation request, 2026-08-29. User: filtered result (active filter chips) must appear right after the "Filters" button, not at the bottom of the toolbar where it currently sits.

**Status:** Done

---

## Current state

In `TrainingBoard.tsx`, the toolbar is split into two stacked rows:

- Row 1 (`TrainingBoard.tsx:485-529`, `flex flex-wrap items-center justify-between`): "Filters" button on the left; Refresh / Schedule Report / Training Report buttons grouped on the right.
- Row 2 (`TrainingBoard.tsx:531-564`, separate `flex flex-wrap items-center gap-2` block below row 1): the active-filter chips (Programme, Position, Period summary) and "Clear all filters" link.

So the chips currently render **below the entire toolbar**, after the action buttons on the right — not adjacent to the "Filters" button that produced them.

This is inconsistent with the sibling convention in `ContractListBoard.tsx`: there, the Filters button, "Reset Filters" link, and the active-filter summary chips (`startRangeSummary`, `expiryRangeSummary`, etc.) all live **inline in the same row** (`ContractListBoard.tsx:505-560+`), immediately following the Filters button — not in a separate row underneath.

## Task Breakdown

1. In `TrainingBoard.tsx`, move the active-filter chips block (Programme chip, Position chip, Period chip, "Clear all filters") from its current standalone row (`531-564`) to sit **immediately after the "Filters" button**, inline in the same row — matching `ContractListBoard.tsx`'s ordering (Filters button → Reset/Clear link → summary chips, all in one `flex flex-wrap` row).
2. Keep the Schedule Report / Training Report (and Refresh, unless already removed by [[Training_Management_Toolbar_Container_And_Remove_Refresh_frontend]]) action buttons visually grouped on the right side of that same row, after the chips, so left side = filter state, right side = actions — same left/right split `ContractListBoard.tsx` uses.
3. Confirm wrapping behavior on narrow viewports: with chips now inline next to the Filters button instead of on their own row, verify `flex-wrap` still keeps the row readable (chips wrapping under the button group, not overlapping/truncating) in both light and dark mode.
4. This depends on / should be done together with [[Training_Management_Toolbar_Container_And_Remove_Refresh_frontend]] (merging toolbar + table into one bordered container) since both touch the same block of `TrainingBoard.tsx` — do the container wrap first, then reorder the chips inside it, to avoid re-doing line-number-based edits twice.

## Explicitly Not Changing
- Not changing which filters exist or how `activeFiltersCount` / chip content is computed — only where the chips render relative to the Filters button.
- Not touching `TrainingFilterModal` internals.
