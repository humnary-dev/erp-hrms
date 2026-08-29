# Employee Contract Board — Default Status Filter to "Active"

**Source:** User, 2026-08-28: "create task contract mangaement, default 'status:active'." Task file
only, per the standing task-creation convention — no code changed yet. Answers one of the open
questions left in the original board spec,
`Employee_Contract_List_Board_Type_Status_Expired_Period_Filters_Report_Export_backend_frontend.md`
("Should the board default to showing all statuses, or default to ACTIVE with the others available
via the filter?") — the user has now decided: default to `ACTIVE`.

**Status:** Done

---

## Ask

The Employee Contract board (Contract Management, `/workforce/employee-contracts`,
`ContractListBoard.tsx`) should load with the **Status** filter pre-set to `ACTIVE`, instead of
today's "show every status" default.

## Current state — confirmed by reading the code

- `ContractListBoard.tsx:108` — `const [status, setStatus] = useState<ContractFilterValues["status"]>("");`
  — status defaults to `""` (backend receives no `status` param, per `filterPayload` at line 138:
  `status: status || undefined`), so the board currently loads showing contracts in every status
  (ACTIVE, EXPIRED, RENEWED, TERMINATED) mixed together.
- `ContractFilterModal.tsx:17,39-43` — the status options are `"" (Any status) | ACTIVE | EXPIRED |
  RENEWED | TERMINATED`, a plain `<select>`.
- **Two other places carry the same `""` default and need to move together, or the "default"
  becomes inconsistent the moment a user touches Reset or reloads:**
  - `handleResetFilters` (`ContractListBoard.tsx:178-185`) explicitly calls `setStatus("")` — if the
    filter's default becomes `ACTIVE`, Reset should almost certainly restore `ACTIVE`, not clear
    back to "Any status" (otherwise "Reset" would paradoxically show *more* rows than the initial
    load, which reads as a bug even though technically Reset ⇒ empty filter is defensible). Needs a
    decision either way (see open questions).
  - `activeFiltersCount` (`ContractListBoard.tsx:164-167`) currently counts `status !== ""` as one
    active filter. Once the default is `ACTIVE`, that count should almost certainly be measured
    against the *new* default (`status !== "ACTIVE"`), otherwise the filter-count badge shows "1
    active filter" on a freshly loaded page where the user hasn't touched anything — same category
    of bug as the Reset question above.
- **Backend has no opinion on default status today** — `EmployeeContractBoardList`
  (`employee_contract_board.go`) only applies a `status` `WHERE` clause when the request supplies
  one (see the shared `employeeContractBoardFilters` builder around lines 40-60); an empty/omitted
  `status` returns all statuses. This is a **frontend-only** change — the initial component state
  the board mounts with — not a backend default, matching how `expiryPeriod` already defaults to
  `"ALL"` client-side (`ContractListBoard.tsx:109`) rather than the backend assuming a bucket.
- No URL query-param persistence for filters currently exists on this board (state is local
  `useState`, not synced to the URL), so "default" here just means the initial `useState` value —
  no deep-link/back-button interaction to worry about.

## Recommended solution shape

1. `ContractListBoard.tsx:108` — change the initial state to
   `useState<ContractFilterValues["status"]>("ACTIVE")`.
2. `handleResetFilters` (line 180) — change `setStatus("")` to `setStatus("ACTIVE")`, so Reset
   returns to the same baseline as initial load (recommended; see open question below if the user
   wants Reset to mean "clear everything" instead).
3. `activeFiltersCount` (line 166) — change `status !== ""` to `status !== "ACTIVE"` so the filter
   badge only lights up once the user actually changes it away from the default.
4. No backend change needed — `status` is still sent as an explicit `ACTIVE` query param like any
   other filter value, exercising the exact same `WHERE "status" = ?` path that already works.
5. Sanity-check the dashboard summary counts on the same page (`activeCount`/expired count at
   `ContractListBoard.tsx:224-227`, which compute off `items` — the *currently filtered* rows) still
   read sensibly once the default view is ACTIVE-only; they may want to be based on the full
   unfiltered set instead so the “Active: N / Expiring: M” header doesn’t just restate “Active: (all
   visible rows)” — worth a quick look once implemented, not a blocker to starting.

## Open questions

- [x] Should **Reset** restore the `ACTIVE` default (recommended above — mirrors "this is the normal
      view"), or clear to "Any status" (i.e. Reset means "remove every filter, including the
      default")? **Implemented: Reset restores ACTIVE.**
- [ ] Should this same "default to ACTIVE" treatment be applied to any other status-bearing board
      that currently defaults to "show everything" (e.g. Employee Documents' `is_current`, Employee
      Union's `dis_active`, both flagged as open questions in their own prior todos), for
      consistency — or is this a one-off decision specific to the Contract board? Not needed to ship
      this task, but worth a note so the two todos don't silently diverge in behavior.

## Implementation notes

- Initial `useState` default, `handleResetFilters`, and `activeFiltersCount` all updated in
  `ContractListBoard.tsx` to use `"ACTIVE"` as the baseline.
- Summary stat cards ("Active (page)" / "Expired (page)") remain page-scoped off filtered `items`;
  with ACTIVE default, "Active (page)" aligns with visible row count — acceptable per spec.
