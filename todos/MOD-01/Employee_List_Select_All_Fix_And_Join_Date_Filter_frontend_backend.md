# Employee List — Fix "Select All" Checkbox + Add "Joined" Date Filter (with Presets)

**Source:** User, 2026-08-25: "employee list, fixed select all checked box (right now don't update
check/unchecked employee list at all) and filtered modal add joined (last month, this month, 10
days ago, 5 days ago, last 5 days." Task file only — no code changed yet.

**Status:** Done — verified 2026-08-25, one integration gap found and fixed during review (see
amendment below).

---

## Amendment, 2026-08-25 — review findings

**Ask #1 (Select All):** implemented exactly per the recommended fix — `WorkforceTable.tsx`'s
header checkbox now reads/writes `selectedRowIds` directly via `selectAllRows`/`clearRowSelection`
(scoped to the current page's `employees`, resolving the "select all" scope question as assumed).
`useReactTable`'s own `rowSelection` state was never added, matching the recommendation. Confirmed
by reading the code — clean.

**Ask #2 (Joined Date filter):** implemented end-to-end — `joinedFilter` store state
(`useWorkforceStore.ts:99`/`175`/`213`), `SegmentedRadio` UI in `AdvancedFilterModal.tsx:105-111`/
`212-223`, `joinedFilterToRange()` bucket→date-range translation and wiring into
`useEmployeesQuery` in `WorkforceTable.tsx:54-76`/`252`, and backend `JoinDateFrom`/`JoinDateTo`
params + `WHERE join_date BETWEEN` clause in `employees.go:129-132` /
`employee_registry_service.go:149-154`, following the `AgeMin`/`AgeMax` pattern as recommended.
`go build ./...` and `tsc --noEmit` both clean.

The preset-semantics open question was resolved (not explicitly confirmed with the user
beforehand, but a coherent, defensible reading) by collapsing the ask's five phrases into four
buckets: **This Month** / **Last Month** (calendar-month, as expected), **Last 10 Days** (rolling
window, today back to and including 9 days ago — resolves "10 days ago"), and a single **Last 5
Days** bucket (rolling window) that folds "5 days ago" and "last 5 days" into one option rather
than two, on the reasoning that they're wording variants of the same idea. Flagging this decision
here rather than silently accepting it — if a literal single-day "joined exactly N days ago" filter
was actually wanted, that's still not built.

**Bug found and fixed during this review:** `joinedFilter` was wired into the actual employee query
but never added to `RegistryToolbar.tsx`'s `advancedFiltersCount` or `handleResetAll`, even though
every sibling filter (sex, age, nationality, bank/NSSF status) participates in both. Net effect
before the fix: setting a Joined Date preset silently filtered the list without incrementing the
"Filters" badge, and "Clear all filters" did not clear it. Fixed by adding `joinedFilter`/
`setJoinedFilter` to both in `RegistryToolbar.tsx`. `tsc --noEmit` clean after the fix.

---

## Ask

1. Fix the Employee List's header "select all" checkbox — clicking it currently does not
   check/uncheck any row in the table at all.
2. Add a "Joined" date filter to the Advanced Filters modal, with quick presets: last month, this
   month, 10 days ago, 5 days ago, last 5 days.

## Ask #1 — Select All checkbox: root cause confirmed by reading the code

- **Two separate, disconnected selection states exist, and the header checkbox reads/writes the
  wrong one.** `WorkforceTable.tsx:570-581`'s `useReactTable({...})` call only passes
  `state: { sorting, columnVisibility }` — it never includes `rowSelection` or an
  `onRowSelectionChange` handler. Meanwhile the header checkbox (`WorkforceTable.tsx:230-238`) is
  wired to TanStack Table's own *internal, uncontrolled* selection model:
  `checked={table.getIsAllRowsSelected()}` / `onChange={table.getToggleAllRowsSelectedHandler()}`.
- **Every row checkbox reads from a completely different, separate state** — the app's own
  `selectedRowIds: Set<string>` in `useWorkforceStore.ts:60` (`WorkforceTable.tsx:239-246`:
  `checked={selectedRowIds.has(row.original.id)}` / `onChange={() => toggleRowSelection(row.original.id)}`).
- **These two states never talk to each other.** Clicking the header checkbox toggles TanStack's
  own internal (never-rendered-from) selection state; it has zero effect on `selectedRowIds`, so no
  row checkbox changes and the selected-count banner in `RegistryToolbar.tsx:199-215` never updates
  either. This exactly matches the reported symptom.
- **The fix is a wiring fix, not new logic** — the correct actions already exist and are already
  correctly implemented in the store, just never called for this: `selectAllRows(ids: string[])`
  (`useWorkforceStore.ts:196`, sets `selectedRowIds` to a new `Set` from the given ids) and
  `clearRowSelection()` (`useWorkforceStore.ts:197`, already used correctly elsewhere — the
  "Clear Selection" button in `RegistryToolbar.tsx:210`). `selectAllRows` itself is currently dead
  code — grepped the whole frontend, it's defined but never called anywhere.
- **Recommended fix:** replace the header checkbox's `checked`/`onChange` to read/write
  `selectedRowIds` directly instead of TanStack's internal state — e.g.
  `checked={employees.length > 0 && employees.every(e => selectedRowIds.has(e.id))}` and
  `onChange={() => { if (already all selected) clearRowSelection(); else selectAllRows(employees.map(e => e.id)); }}`.
  Remove the `useReactTable` column's dependency on `table.getIsAllRowsSelected()`/
  `getToggleAllRowsSelectedHandler()` entirely — no need to add `rowSelection` to TanStack's
  managed state at all, since the app already has its own selection state and store actions.
- **Scope question worth deciding, not yet answered:** "select all" should almost certainly mean
  "select all rows on the current page" (`employees`, the already-paginated array — not every
  employee across all pages, which isn't loaded client-side). Confirm this is the intended
  behavior before building — it's what the existing `selectAllRows`/row data naturally supports
  without extra work, and matches how the row checkboxes and this page's data already work, but
  worth being explicit about since "select all" could be misread as "select all matching the
  current filters, across every page."

## Ask #2 — "Joined" date filter with presets: nothing like this exists yet, confirmed by reading the code

- **No join-date filtering exists anywhere in the stack today.** `employees.join_date` exists as a
  column and is already sortable (`employee_registry_service.go:54`'s `SortWhitelist`) and
  returned in list responses, but `EmployeeListReq` (`api/v1/workforce/employees.go:95-129`) has no
  `join_date`-range query params at all — compare to the existing `AgeMin`/`AgeMax` pattern
  (`employees.go:121-122`), which is the closest existing analog for what a join-date range filter
  needs.
- **`AdvancedFilterModal.tsx`** (233 lines) has no join-date section, and `useWorkforceStore.ts`
  has no join-date filter state — this is genuinely new UI, new store state, and a new backend
  query param, not a "wire up an existing thing" fix like Ask #1.
- **The existing `ageBucketFilter` pattern is the template to follow** for both layers:
  - Frontend: `AdvancedFilterModal.tsx`'s `SegmentedRadio` local component (already used for Sex,
    Age Range, Bank/NSSF Status) is the natural fit for the five presets as pill buttons, styled
    identically to the existing sections (`block text-xs font-semibold ... uppercase` label +
    `SegmentedRadio` row, `space-y-4`-separated in the modal body).
  - The preset needs to resolve to a concrete `{from, to}` date range client-side (mirroring
    `WorkforceTable.tsx`'s existing `ageBucketToRange(ageBucketFilter)` helper, referenced at
    `WorkforceTable.tsx:217`, which does the equivalent bucket→range translation for age today) —
    then send as new `join_date_from`/`join_date_to` (or similar) query params alongside the other
    filters in the `useEmployeesQuery({...})` call (`WorkforceTable.tsx:204-221`).
  - Backend: add `JoinDateFrom`/`JoinDateTo string` (date-validated) params to `EmployeeListReq`,
    and a `WHERE join_date BETWEEN ... AND ...` (or equivalent) clause in
    `employee_registry_service.go`'s query-building logic, following the same pattern `AgeMin`/
    `AgeMax` already use there.

## Open questions

- [ ] **Ask #1 scope**: confirm "select all" means "select all rows on the current page" (see
      above) — this is what the existing store actions naturally support with no extra work.
- [ ] **Ask #2 preset semantics — genuinely ambiguous, needs a decision before building:**
      - "Last month" / "this month" read unambiguously as calendar-month buckets (e.g. this month =
        1st of current month through today; last month = the full previous calendar month).
      - "10 days ago" and "5 days ago" are ambiguous: do they mean *exactly* that single calendar
        day (a one-day filter — "joined on the day that was exactly 10 days ago"), or *at least*
        that long ago (an open-ended "joined 10+ days ago" cutoff)? Either is plausible from the
        wording alone.
      - "Last 5 days" reads as a rolling window (today minus 5 days, through today) — but this
        overlaps confusingly with "5 days ago" if that one turns out to mean the same thing. Worth
        clarifying whether "5 days ago" and "last 5 days" are meant to be two different filters at
        all, or whether one is redundant/a wording variant of the other.
      - Recommend confirming exact semantics (probably via a quick mockup/example date range for
        each preset) before implementation — this determines the actual date-math for every preset,
        not just naming.
- [ ] Confirm the new backend query param names (`join_date_from`/`join_date_to` suggested above,
      matching the `_from`/`_to`-less but analogous `age_min`/`age_max` naming already used) before
      building, so frontend and backend agree on the contract from the start.
