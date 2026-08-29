# Employee Document Board — Only Show Documents That Have an Expiry Date

**Source:** User, 2026-08-28: "create task to employee documents take only document has expired
date." Task file only, per the standing task-creation convention — no code changed yet. Follow-up
refinement to [[Employee_Document_Board_Type_Expiry_Filters_Report_Export_backend_frontend]] (now
implemented as uncommitted work, see note below).

**Status:** Done

---

## Ask

The Employee Document board (cross-employee document registry) should only ever list documents
that **have an expiry date set** — documents with no `expiry_date` at all (e.g. bank-proof,
education certs, and other non-expiring doc types) shouldn't appear on this board, since its whole
purpose is expiry tracking.

## Current state — confirmed by reading the code

**The board and its expiry filters already exist (landed as uncommitted work since the parent
board todo was filed — `backend/internal/logic/workforce/employee_document_board.go`,
`frontend/src/components/workforce/documents/EmployeeDocumentBoard.tsx` /
`DocumentFilterModal.tsx`) but the base query has no unconditional "must have an expiry" filter —
only the explicit expiry-period filters happen to add one.**

- **Backend** (`backend/internal/logic/workforce/employee_document_board.go:38-64`,
  `applyEmployeeDocumentBoardFilters`): the base query only filters `ed.is_current = true` and
  `e.is_archived = false` — no `expiry_date IS NOT NULL` clause. The `IS NOT NULL` check only
  appears *inside* the three conditional branches (lines 48-53) that fire when
  `ExpiryDateFrom`/`ExpiryDateTo` are actually supplied. With no expiry filter applied (the
  frontend's default state, see below), every current document is returned regardless of whether
  it has an `expiry_date` at all.
- **Frontend** (`EmployeeDocumentBoard.tsx:99`): `expiryPeriod` defaults to `"ALL"`, and
  `expiryPeriodToRange("ALL", …)` (line 50-70) returns no `expiry_date_from`/`expiry_date_to` —
  i.e. the default board view sends no expiry constraint to the backend at all, so non-expiring
  documents are mixed in with genuinely expiring/expired ones on first load. The row renderer
  already special-cases a blank `expiry_date` (line 395: `row.expiry_date ? … : …`), confirming
  such rows do show up today.

## Recommended fix

1. **Backend**: add `Where("ed.expiry_date IS NOT NULL")` unconditionally to the base query in
   `applyEmployeeDocumentBoardFilters` (`employee_document_board.go:38-43`), not just inside the
   three date-range branches. Once the base query already excludes nulls, the `IS NOT NULL` checks
   inside those three branches become redundant (harmless to leave, or can be simplified away).
2. **Frontend**: no functional change needed once the backend always excludes non-expiring
   documents — the `"ALL"` bucket then correctly means "all documents that have an expiry date," not
   "every document." Worth revisiting the subtitle copy ("Cross-employee document registry — filter
   by type and expiry, export or generate compliance reports") and the `"All periods"`/`"ALL"`
   option label in `DocumentFilterModal.tsx` if either currently implies non-expiring documents are
   in scope, so the UI's own wording matches the new behavior.
3. **Verification**: confirm via a quick DB check or the export/report output that a document type
   known to have no expiry (e.g. `EDUCATION`, `BANK_PROOF`) never appears on the board regardless of
   filter state, while documents with a real `expiry_date` still do.

## Note on the parent board todo's status

[[Employee_Document_Board_Type_Expiry_Filters_Report_Export_backend_frontend]] — the todo that
specified this board — was found already marked `Status: Done` and moved into `todos/MOD-01/`
before any review happened in this conversation, matching the exact skipped-gate pattern
[[feedback_todos_stay_in_root_until_reviewed]] warns about. This refinement task should probably be
folded into that same review pass (verify the fix above alongside everything else in that board)
rather than closed independently.
