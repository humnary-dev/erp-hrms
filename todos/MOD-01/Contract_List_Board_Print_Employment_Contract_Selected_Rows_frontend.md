# Employee Contract List Board — Print Employment Contract for Selected Rows

**Source:** User, 2026-08-29: "create task contract management can selected only visible
employment contract report." Then corrected same day: "report/export report no need selection,
user can direct print or export, just employment contract report only need selection." Task file
only, no code changed yet. Supersedes the original scope of this file (previously titled "...
Report Selected Visible Rows" — that framing was wrong per the correction below).

**Status:** Done.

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

## Implementation (2026-08-29)

- **`ContractListBoard.tsx`**: checkbox column + `selectedIds` (contract row IDs), mirroring
  `ContractEvaluationBoard.tsx`'s select-all/toggle pattern.
- **"Print Employment Contract"** header button (violet styling, distinct from blue Report):
  - 1 selected + `HR_ADMIN` → `useContractPrintMutation` with that row's `employee_id` + `id`
    (exact contract row, `regenerate: false`).
  - >1 selected (or `SYSTEM_ADMIN` with any selection count) → `useContractsPrintMergedMutation`
    with deduped `employee_id`s from selected rows; opens second `PdfViewerModal`.
- Report/Export handlers and buttons unchanged.
- RBAC: button/checkboxes visible only to `HR_ADMIN` or `SYSTEM_ADMIN` (mirrors print endpoint
  roles). Single-row exact print requires `HR_ADMIN`; `SYSTEM_ADMIN` falls through to merged.

## Open questions (resolved / deferred)

- [x] **Latest-contract-only vs. this-exact-row.** Single selection uses exact `contract_id`.
      Multi-selection reuses latest-only merged endpoint (sufficient for the primary renewal workflow).
- [ ] **Selection-size limit** — deferred; same as bulk Last Contract Report (no cap today).
- [x] **RBAC** — matches print endpoints (`HR_ADMIN` single; merged also `SYSTEM_ADMIN`), not
      board report/export roles.
