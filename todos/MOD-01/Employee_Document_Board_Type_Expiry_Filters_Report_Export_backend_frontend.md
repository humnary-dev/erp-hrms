# Employee Document Board — Filtered Modal (Document Type + Expiry Period), Report & Excel Export

**Source:** User, 2026-08-28: "create task employee document, filtered modal (document type,
experied period) with report and excel export." Task file only, per the standing task-creation
convention — no code changed yet. Must follow the two standing template rules already in memory
([[feedback_reports_need_templates]], [[feedback_exports_need_templates]]) — Report and Export
both need to be `tbl_template`-backed from day one, not hardcoded HTML/columns.

**Status:** Done

---

## Ask

A management/board view across **all employees'** documents (not scoped to one employee), with a
**filter modal** offering:
- **Document type** (ID proof, passport, visa, medical check, etc.)
- **Expiry period** (documents expiring/expired within some window)

...plus **Report** and **Excel Export** capability — mirroring the board pattern already built for
Transfers, Disciplinary Records, Position & Compensation, and Employee Union Management.

## Current state — confirmed by reading the code

**Per-employee document CRUD already exists and works well; there is no cross-employee board at
all.** Same shape of gap as every prior board before it was built (Union, Disciplinary, Transfer).

- **Schema** (`backend/manifest/sql/migrations/000007_employee_documents.up.sql`): `employee_documents`
  — `id, employee_id, doc_type (VARCHAR(40)), doc_label, file_url, file_hash, mime_type, expiry_date
  (DATE, nullable), is_verified, verified_by, verified_at, uploaded_at, uploaded_by, is_current,
  disciplinary_record_id, tenant_id`. Later migrations added `issued_date`
  (000050) and `doc_no` (000088). Useful: `idx_docs_expiry ON employee_documents(expiry_date) WHERE
  expiry_date IS NOT NULL AND is_current = TRUE` already exists — the schema anticipates exactly this
  "documents expiring soon" query pattern, so an expiry-period filter is cheap to serve.
- **Backend API — per-employee only** (`backend/internal/logic/workforce/documents_service.go`,
  RBAC in `backend/internal/consts/rbac.go:103-107`):
  - `GET/POST /employees/:id/documents`, `POST .../documents/detect` (OCR prefill),
    `PATCH .../documents/:docId/verify`, `GET .../documents/:docId/download` — all scoped to one
    employee via `:id`, roles `HRAdmin`/`HROfficer` only (documents carry PII, notably narrower than
    Transfer Board's `HRAdmin/HROfficer/PayrollManager/SystemAdmin`).
  - **No cross-employee list/board endpoint** — no `GET /employee-documents` or similar. Confirmed
    via `rbac.go`: zero board-style document routes exist anywhere.
  - **`doc_type` has no single canonical list** — already flagged as unresolved in a sibling todo
    ([[Employee_Document_Upload_Add_Document_Types_backend_frontend]], done 2026-08-25): backend
    `documentchecklist.go`'s `RequiredDocsByContractCode`, backend `utility/ocr/detect.go`'s
    `supportedDocTypes`, and frontend `DocumentVaultTab.tsx`'s `ALL_DOCUMENT_TYPES` are three
    independently-maintained lists that already disagree (e.g. `MEDICAL_FIT` vs `HEALTH_CLEARANCE`
    vs `MEDICAL_CHECK` for the same real document). The new board's "Document type" filter dropdown
    needs to source from *some* canonical list — this pre-existing inconsistency directly blocks a
    clean implementation and should be resolved (or explicitly worked around) as part of this task,
    not layered on top as a fourth list.
- **Frontend — only the per-employee tab exists.** `DocumentVaultTab.tsx` (on `EmployeeDetailPage`)
  lists/uploads/verifies documents for one employee. No board page, no filter modal, no
  cross-employee document list anywhere in `frontend/src`.
- **Report/Export mechanism is now mature and proven** — unlike when the Union board todo was
  written (which had to flag Export as an open dependency), the template machinery has since been
  fully generalized across every board:
  - Report: `TemplateTypePositionCompensationReport`, `TemplateTypeTransferReport`,
    `TemplateTypeTerminationReport`, `TemplateTypeDisciplinaryBoardReport`,
    `TemplateTypeEmployeeUnionReport` all live in
    `backend/internal/logic/workforce/board_report_templates.go`, each with its own
    `build*ReportData`/`fallback*ReportHTML` pair driven by `renderBoardReportHTML()`.
  - Export: the matching `TemplateType*Export` consts live in
    `backend/internal/logic/workforce/board_export_templates.go`, same one-per-board shape.
  - `templates_service.go:164` already lists every one of these template-type strings as valid for
    admin template management. Adding `EMPLOYEE_DOCUMENT_REPORT` / `EMPLOYEE_DOCUMENT_EXPORT` is now
    a matter of following an established pattern five times over, not building new infrastructure.
  - Board query pattern to mirror: `transfer_board.go`'s `transferBoardFilters` struct +
    `applyTransferBoardFilters()` — a single filter-building function shared by the list, export, and
    report endpoints so all three read identical rows for a given filter set.

## Recommended solution shape

1. **Resolve (or explicitly scope out) the doc-type list inconsistency** — pick the canonical source
   the new filter dropdown reads from. Cheapest path: reuse frontend `ALL_DOCUMENT_TYPES` as-is for
   the dropdown without unifying the backend lists, but flag that as a deferred cleanup, not a fix.
2. **Backend board endpoint**: new `GET /employee-documents` (naming TBD, see open questions),
   filtered by `doc_type` and an expiry-period bucket, joining `employee_documents ed` →
   `employees e`, scoped via `dbkit.ScopeEmployeeOwned`, defaulting to `is_current = true` (mirrors
   the per-employee list's default — see open question on whether superseded docs should ever
   surface on the board).
3. **RBAC**: add `GET/POST .../employee-documents(/export|/report)` entries to `rbac.go`. Recommend
   matching the *per-employee* document routes' narrower role set (`HRAdmin`, `HROfficer` — no
   `PayrollManager`/`SystemAdmin`), since this is the same PII-bearing data, just aggregated —
   confirm before defaulting to the wider Transfer-Board-style role set.
4. **Report**: new `TemplateTypeEmployeeDocumentReport = "EMPLOYEE_DOCUMENT_REPORT"` in
   `board_report_templates.go`, with a `buildEmployeeDocumentReportData`/
   `fallbackEmployeeDocumentReportHTML` pair alongside the existing five.
5. **Export**: new `TemplateTypeEmployeeDocumentExport = "EMPLOYEE_DOCUMENT_EXPORT"` in
   `board_export_templates.go`, following the same proven per-board pattern (see
   `transfer_board_export.go` for the shape: build filtered rows once, hand to the Excel-template
   renderer).
6. **Frontend**: new board page + `EmployeeDocumentBoard.tsx`, cloning the RBAC-gated Export/Report
   button structure already used by `TransferBoard.tsx`/`DisciplinaryBoard.tsx`. New
   `DocumentFilterModal.tsx`, cloning `TransferFilterModal.tsx`/`DisciplinaryFilterModal.tsx`
   (`size="fit"` per [[modal_size_convention]]) with:
   - **Document type** — plain `<select>` from the canonical list chosen in step 1.
   - **Expiry period** — bucketed options (e.g. `Expired`, `Expiring in 30 days`, `Expiring in 60
     days`, `Expiring in 90 days`, `All`, `Custom range`), computed against `expiry_date`, distinct
     from the `this_month/last_month/last_15_days/custom` *transaction-date* bucket convention used
     by Transfer/Union/Disciplinary boards' period filters — expiry filtering is forward-looking, not
     backward-looking, so the bucket set should reflect that (see open question).
7. New sidebar nav entry and i18n labels (EN/KM/ZH per [[i18n_system]]), matching every prior board.

## Open questions

- [ ] Exact expiry-period buckets: forward-looking tiers (`Expired` / `Expiring in 30/60/90 days`)
      as sketched above, or the same backward-looking `this_month/last_month/last_15_days/custom`
      convention reused verbatim for consistency with other boards' period filters? These serve
      different real intents (compliance follow-up vs activity-in-a-window) — worth confirming
      before building the wrong one.
- [ ] Should the doc-type list unification (backend `documentchecklist.go`/`ocr.supportedDocTypes`
      vs frontend `ALL_DOCUMENT_TYPES`) happen as part of this task, or is reusing the frontend list
      as-is (with the inconsistency untouched) acceptable for now?
- [ ] RBAC role set for the board/export/report routes — narrower per-employee set (`HRAdmin`,
      `HROfficer`) or the wider Transfer-Board-style set including `PayrollManager`/`SystemAdmin`?
- [ ] Should the board default to `is_current = true` only (hide superseded documents), with an
      optional toggle to include historical/superseded ones — same question the Union board todo
      raised for `dis_active`?
- [ ] Exact route/page naming: `/workforce/documents`, `/workforce/document-registry`,
      `/employee-documents`, etc., consistent with existing sidebar structure.
- [ ] Does "document type" in the ask mean filtering by the existing `doc_type` values, or does it
      imply a new tenant-configurable document-type master table (bigger scope, would also resolve
      the list-inconsistency question above more thoroughly)?
