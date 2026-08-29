# Employee Contract List Board — Print Employment Contract for Selected Rows

**Source:** User, 2026-08-29: "create task contract management can selected only visible
employment contract report." Then corrected same day: "report/export report no need selection,
user can direct print or export, just employment contract report only need selection." Task file
only, no code changed yet. Supersedes the original scope of this file (previously titled "...
Report Selected Visible Rows" — that framing was wrong per the correction below).

**Status:** Not started.

---

## Ask (corrected scope)

- The board's existing **Report** button (compliance PDF summarizing the filtered contract rows)
  and **Export** button (xlsx/csv) stay exactly as they are today — always run against the current
  filtered set, no selection needed, "user can direct print or export." **Do not add selection to
  these.**
- What actually needs row selection is a **separate, new action: printing the real Employment
  Contract document** for one or more selected employees — the actual signed-contract PDF (the
  document a worker/HR would sign/keep), not the board's aggregate compliance report. This is a
  distinct capability from Report/Export and doesn't exist on this board at all today.

This directly serves the workflow that originally motivated the "start contract period" filter
([[Contract_Filter_Add_Start_Contract_Period_backend_frontend]]): find newly-renewed
contracts by type + status=ACTIVE + start-date range, then print their actual employment contracts
— not just view/export a summary row.

## Current state — confirmed by reading the code

- **`ContractListBoard.tsx` has no row selection and no per-employee-contract print action at all**
  — only the board-level Report/Export buttons (`handleReport`/`handleExport`, both correctly
  scoped to the whole filtered set already — leave these untouched).
- **The actual employment-contract print capability already exists elsewhere, fully built,
  and is directly reusable:**
  - Single employee: `GET /employees/:id/contracts/:contractId/print` → `ContractPrint`
    (`backend/internal/logic/workforce/contract_print.go`), already wired to
    `useContractPrintMutation` / `printContract()` on the frontend.
  - Multiple employees at once: `POST /employees/contracts/print-merged` → `ContractsPrintMerged`
    (`backend/internal/logic/workforce/contract_print.go:194`), resolves each employee's *latest*
    contract server-side and returns **one merged PDF** — already wired to
    `useContractsPrintMergedMutation` / `printContractsMerged()`. Built and independently
    re-verified in [[Last_Contract_Report_Bulk_Multi_Employee_Selection_backend_frontend]].
  - Today this is only surfaced from the Employee List's `SelectedActionsDropdown.tsx` ("Last
    Contract Report" action) — the Employee Contract List Board has no equivalent action, even
    though it's arguably a better place to reach it from (the board already lets the user filter
    down to exactly the newly-started/renewed contracts they want to print, per the "start contract
    period" motivation above).
  - `PdfViewerModal` (`frontend/src/components/ui/PdfViewerModal.tsx`) is the existing, reusable
    single-PDF viewer both call sites already open on success — reuse it here too, no new modal.
- **One shape mismatch to resolve**: `ContractsPrintMerged` always resolves each employee's
  *latest* contract server-side (by `contract_from DESC`) — it does not take a specific
  `contract_id`. On this board, a selected row *is* a specific contract row (could be a historical,
  non-latest one, e.g. status=RENEWED or an old EXPIRED row), not necessarily "that employee's
  latest." Printing "the contract behind the row the user actually clicked" vs. "reusing the
  existing latest-contract-only endpoint" are different behaviors — see open questions.

## Recommended solution

1. **Add row selection UI to `ContractListBoard.tsx`**: checkbox column + `selectedIds` state,
   mirroring `ContractEvaluationBoard.tsx`'s existing `handleSelectAll`/`handleToggleSelect`
   pattern (lines 218-230) — reuse the same shape, not a new pattern.
2. **New "Print Employment Contract" button**, enabled only when `selectedIds.length > 0`:
   - 1 selected → call the existing single-contract print mutation for that row's own
     `employee_id` + `contract_id` (not just "latest" — see the mismatch above) and open
     `PdfViewerModal`.
   - >1 selected → call the existing `useContractsPrintMergedMutation` with the selected
     `employee_id`s, open `PdfViewerModal` with the merged result — exact same UX
     `SelectedActionsDropdown.tsx` already has for "Last Contract Report."
3. Leave `handleReport`/`handleExport` and their buttons completely unchanged — this task adds a
   third, independent action, it does not modify the existing two.

## Open questions

- [ ] **Latest-contract-only vs. this-exact-row.** `ContractsPrintMerged` resolves each employee's
      *latest* contract regardless of which row was selected. If the user selects an older/RENEWED
      row specifically (plausible on this board, since it lists full contract history, not just
      current contracts), should printing still force "their latest" (reuse endpoint as-is,
      simplest), or does the backend need a variant that prints the *exact selected contract rows*
      by `contract_id` (more correct for historical rows, but requires extending
      `ContractsPrintMerged`'s request shape to accept contract IDs, not just employee IDs)? Given
      the motivating use case is specifically "find the newly-started/renewed contract and print
      it" (i.e. usually the latest one anyway), reusing the existing latest-only endpoint as-is may
      be sufficient — but worth confirming before assuming.
- [ ] Selection-size limit for the merged print, same open question already flagged (and left
      unresolved) in [[Last_Contract_Report_Bulk_Multi_Employee_Selection_backend_frontend]] — no
      cap exists today; this board would hit the same synchronous-LibreOffice-per-employee cost.
- [ ] RBAC: should this new action be gated the same as the board's existing
      `employee-contracts:report`/`:export` permissions, or match whatever gates the existing
      single/merged print endpoints today (`{RoleHRAdmin}` for single print, `{RoleHRAdmin,
      RoleSystemAdmin}` for merged print per [[Last_Contract_Report_Bulk_Multi_Employee_Selection_backend_frontend]]
      — a pre-existing asymmetry between the two, not something to fix here, just to pick which one
      this new button follows).
