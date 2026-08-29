# Employee Contract List Board — Generate Report/Export for Selected Rows Only

**Source:** User, 2026-08-29: "create task contract management can selected only visible
employment contract report." Read as: on the new Employee Contract List Board, let the user check
specific rows (from what's currently visible/filtered) and generate the Report/Export for just
those selected contracts, instead of it always covering every row matching the current filters.
Task file only, no code changed yet.

**Status:** Not started.

---

## Ask

Add row selection (checkboxes) to the Employee Contract List Board
(`frontend/src/components/workforce/contracts/ContractListBoard.tsx`, route
`/workforce/employee-contracts`) so the user can pick specific contracts from the currently visible
list and generate the Report or Export scoped to just that selection — rather than the Report/Export
always running against every row matching the active filters (current behavior).

## Current state — confirmed by reading the code

- **The backend already supports this — it's not built end-to-end, just not wired up on the
  frontend.** Both `EmployeeContractBoardExportReq` and `EmployeeContractBoardReportReq`
  (`backend/api/v1/workforce/employee_contracts_board.go:44-77`) already have an
  `EmployeeIDs []string json:"employee_ids"` field with the doc comment "optional explicit employee
  IDs; when empty, current filters apply." The backend logic
  (`backend/internal/logic/workforce/employee_contract_board_export.go`) presumably already branches
  on this (needs confirming when implementing, but the request shape is already there ready to
  receive it).
- **The frontend never sends it.** `ContractListBoard.tsx`'s `handleExport` (line ~244) and
  `handleReport` (line ~266) both call their mutations with only `...filterPayload` — no
  `employee_ids` key at all, so the backend's "empty = filters apply" branch is the only path ever
  exercised today.
- **No row-selection UI exists on this board at all** — no checkbox column, no `selectedIds` state,
  no select-all — unlike `ContractEvaluationBoard.tsx` (the *other* contracts page, contract
  renewal/evaluation), which already has this exact pattern for its own batch-renew flow:
  `selectedEmpIds` state, `handleSelectAll`/`handleToggleSelect` (lines 218-230), and a checkbox
  column in its table (lines 546-585). That's the direct model to copy the UI shape from, just
  wired to Report/Export instead of batch-renew.
- Sibling boards (Transfer, Disciplinary, Termination) also have no row-selection-to-report pattern
  today — Termination has a checkbox column but it's unrelated to Report/Export scoping. So this is
  a genuinely new UI capability for this specific board, not a copy of an established board-level
  precedent — only `ContractEvaluationBoard.tsx`'s selection mechanics are reusable, not its intent.

## Recommended solution

1. **Add selection state to `ContractListBoard.tsx`**: `selectedIds: string[]` keyed by
   `employee_id` (matching what `EmployeeIDs` expects), a checkbox column in the table header
   (select-all-on-page) and per-row, mirroring `ContractEvaluationBoard.tsx`'s
   `handleSelectAll`/`handleToggleSelect` shape.
2. **Wire selection into `handleExport`/`handleReport`**: when `selectedIds.length > 0`, send
   `employee_ids: selectedIds` instead of the filter fields (or alongside them, if the backend
   expects both — confirm exact precedence logic in
   `employee_contract_board_export.go` when implementing); when nothing is selected, keep today's
   behavior of exporting/reporting the full filtered set.
3. **UI affordance**: show a "X selected" indicator near the Export/Report buttons (same convention
   as `ContractEvaluationBoard.tsx`'s "Selected Workers" summary) so it's clear whether Report/Export
   will run on the selection or on the full filtered list.
4. Confirm pagination interaction: selection should presumably persist across pages within the same
   filter session (so a user can select rows on page 1, then page 2, then generate one combined
   report) — needs deciding before implementation, see open questions.

## Open questions

- [ ] Does "visible" in the user's phrasing mean strictly the current page's rows, or the full
      filtered result set open to selection across pages? Needs confirming — affects whether
      selection state needs to survive pagination.
- [ ] When both a selection and active filters exist, should the backend honor the selection
      exclusively (ignore filters) or intersect the two (selected rows that also match filters)?
      The existing DTO doc comment ("when empty, current filters apply") implies an either/or
      design, but that's worth confirming against the actual `employee_contract_board_export.go`
      logic before assuming, since the Go doc comment alone doesn't guarantee the implementation
      matches it exactly.
- [ ] Should this selection UI/pattern also be retrofitted onto the Document/Family/Transfer/
      Disciplinary boards for consistency, or is it scoped to Contracts only for now? Assumed scoped
      to this board only unless the user says otherwise.
