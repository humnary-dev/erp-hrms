# Contract Evaluation Board — Metric Cards as Interactive Filters

**Source:** User request, 2026-08-24. User asked to "create task employee contract evalation page filtered card use as filter when suer click. Task store todos folder."

**Status:** Shipped 2026-08-24.

---

## Ask

On the Contract Evaluation & Batch Renewal Board (`/workforce/contracts`), there are four metric cards at the top displaying different contract alert metrics:
1. **Expiring in ≤ 60 Days** (Total active expiring contracts)
2. **Urgent (≤ 15 Days)**
3. **Expiring in 16–30 Days**
4. **24-Month Cap (Auto-UDC)**

Currently, these cards are static informational displays. The goal is to make them interactive: clicking any of these cards should apply the corresponding filter to the contract list table below, keeping the cards synced with the filters and dropdowns.

## Current State

- **Urgency Filtering**: Currently, the dropdown `<select>` element updates the `urgencyFilter` state which is passed directly as `urgency_tier` to the backend query `useContractExpiringQuery`.
- **Backend Behavior**: When `urgency_tier` is supplied, the backend only returns rows matching that specific urgency. If active, this changes the dataset returned by `expiringQuery.data`, causing the computed `metrics` counts for other tiers to drop to `0`.
- **Missing Filters**: There is currently no option in either the select dropdown or the query to filter specifically by the UDC Cap Reached status (`is_udc_cap_reached` boolean flag on the expiring items).

## Recommended Solution

1. **Client-side Urgency and UDC Cap Filtering**:
   - Update `useContractExpiringQuery` inside `ContractEvaluationBoard.tsx` to not pass the `urgency_tier` to the backend (i.e. keep `urgency_tier` out of the query params).
   - This ensures the frontend receives the full list of contracts expiring within 60 days, so the metric cards always display the true, unfiltered counts for the selected Plant and Department.
   - Apply both the `urgencyFilter` and the text `search` in the client-side `useMemo` for `filteredList`.

2. **Add "UDC_CAP" to the Filter Options**:
   - In `filteredList`, if `urgencyFilter === "UDC_CAP"`, filter the rows to only show items where `item.is_udc_cap_reached` is `true`.
   - Update the filter `<select>` dropdown to include an option for the UDC Cap: `<option value="UDC_CAP">24-Month Cap (Auto-UDC)</option>`.

3. **Interactive Metric Cards**:
   - Make the four cards clickable by adding `cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md` styling.
   - Add `onClick` handlers:
     - Total Card: sets `urgencyFilter` to `""` (clear filter).
     - Urgent Card: sets `urgencyFilter` to `"URGENT_15"`.
     - Soon Card: sets `urgencyFilter` to `"SOON_30"`.
     - Cap Reached Card: sets `urgencyFilter` to `"UDC_CAP"`.
   - Visually highlight the currently active card using borders or rings matching their colors to make it clear which filter is active.

## Verification
- [x] Click each card; the table rows filter correctly to show only matching items.
- [x] The dropdown select updates in sync when a card is clicked.
- [x] Clicking a card highlights it visually.
- [x] All other cards maintain their accurate counts instead of dropping to 0 when a filter is active.
- [x] TypeScript compilation (`npx tsc --noEmit`) and ESLint pass with 0 errors.
