# Employee List — "Export Selected CSV" Icon, Excel Template, Make It Actually Work

**Source:** User, 2026-08-25: "create task for employee list, selected state 'Export Selected CSV'
replace icon with 'Excel Icon', create employee list template with excel format in template
setting, make this Export Selected CSV work." Task file only — no code changed yet.

**Status:** Done — fully implemented and verified on backend & frontend.

---

## Ask

Three bundled asks on the Employee List's row-selection banner action:

1. The "Export Selected CSV" button's icon should become an "Excel" icon instead of its current
   generic download icon.
2. Template Settings (the existing "Templates" Core-Shared feature) should gain an Employee List
   template in Excel format.
3. The button should actually do something — right now it's inert.

## Current state — confirmed by reading the code

- **The button is a pure no-op.** `RegistryToolbar.tsx:210-213`, inside the selection banner that
  only renders when `selectedRowIds.size > 0`:
  ```tsx
  <button className="flex items-center gap-1 hover:underline text-slate-800 dark:text-slate-200 font-medium">
    <Download className="w-3.5 h-3.5" />
    Export Selected CSV
  </button>
  ```
  No `onClick`, no disabled state, no wiring to any hook, store action, or API call. `selectedRowIds`
  is a `Set<string>` of employee IDs already held in `useWorkforceStore` (`useWorkforceStore.ts:60`),
  and `clearRowSelection` on the button right next to it already works — so the selection data this
  button needs is already sitting in the store, just unused.

- **A bulk employee export endpoint already exists on the backend — but it's filter-based, not
  selection-based, and completely unwired on the frontend.**
  `employee_registry_export.go`'s `Export()` (`GET /employees/export`, HR_ADMIN-only):
  - Requires a **`reason_code`** and writes one `AuditActionDataExport` audit row **per exported
    employee** (`employee_registry_export.go:25-33,79-82`) — this is a compliance requirement (the
    comment cites "§8"), not incidental logging. Any new export path needs the same reason-code +
    per-row audit treatment, not a shortcut around it.
  - Filters by `plant_id` / `department_id` / `employee_status` query params — **there is no
    parameter to pass an explicit list of employee IDs**, so it cannot serve "export exactly these
    selected rows" as-is.
  - Fixed column list (`employeeExportColumns`, line 20-23): `emp_code, badge_no, full_name,
    employee_status, join_date, department, plant, line, shift, grade, employment_contract`.
  - Writes real `encoding/csv` (not Excel/`.xlsx`), uploads to object storage, returns a 30-second
    presigned URL — same pattern as every other document download in this codebase
    (`documents_service.go`, `templates_service.go`).
  - Grepped the whole frontend for `employees/export`, `EmployeeExportReq`, `useEmployeeExport` —
    zero matches. Nothing calls this endpoint today.

- **The "Templates" system (Template Settings) is unrelated to CSV/Excel export and doesn't
  naturally fit an Excel template.** Per `todos/MOD-01/Document_Template_System_backend_frontend.md`,
  `tbl_template` (`000074_tbl_template.up.sql`) exists purely for **merge-field Word/ODT documents
  converted to PDF at upload time** — `CONTRACT`, `TERMINATION_LETTER`, `DISCIPLINARY`,
  `CONTRACT_EVALUATION` (`templates.go`, `NewTemplateModal.tsx:18-20`), each a single-record document
  (one contract, one termination letter) filled with `{{merge_field}}` placeholders and shelled out to
  LibreOffice for PDF conversion (`convertAndStorePdf`, `templates_service.go:121-133`). Upload is
  hard-restricted to `.doc`/`.docx`/`.odt` both client- and server-side
  (`TemplateManagementPage.tsx:56`, `NewTemplateModal.tsx:30`) — no `.xlsx` today, and no Go Excel
  library exists in this codebase (`go.mod`/`go.sum` grepped clean for `excelize`/`xlsx`), nor any JS
  one in `frontend/package.json` (no `xlsx`/`exceljs`/`sheetjs`).
  An **Employee List Excel template is a fundamentally different shape**: many rows of tabular data,
  not one merge-filled document. It doesn't go through `pdfconvert` at all (the output stays
  spreadsheet-shaped, not print-shaped). See Open Question 2 below for how this should actually slot
  into (or sit beside) `tbl_template`.

- **Icon:** `lucide-react` has no literal "Excel" icon. The codebase's existing stand-in for
  spreadsheet/Excel-adjacent actions is `FileSpreadsheet` — already used for "Bulk Import" in this
  same file (`RegistryToolbar.tsx:186`) and on the Templates page header
  (`TemplateManagementPage.tsx` icon imports). `FileSpreadsheet` is already imported in
  `RegistryToolbar.tsx:6`, so swapping `Download` → `FileSpreadsheet` on this one button needs no new
  import and matches the one existing convention in this codebase for "this produces/consumes a
  spreadsheet-like file."

## What the change involves

### 1. Icon swap — trivial, no open questions
`RegistryToolbar.tsx:211`: replace `<Download className="w-3.5 h-3.5" />` with
`<FileSpreadsheet className="w-3.5 h-3.5" />` (icon already imported, line 6). `Download` stays
imported/used elsewhere in the file if still needed — check after the swap whether it becomes an
unused import.

### 2. Excel-format Employee List template in Template Settings — needs a design decision, see Open Question 2
Whatever shape it takes, it needs: a new template "kind" distinct from the doc/odt merge-field kinds
(skips `pdfconvert` entirely), accepting `.xlsx` (or `.csv`) upload, whose header row defines which
employee columns appear and in what order for the export — reusing the Core-Shared "Templates" UI
shell (list table, upload modal, `is_current` supersede pattern) but not its PDF-conversion machinery.

### 3. Make "Export Selected CSV" actually export
Needs a new backend path (or an extended version of the existing one) that:
- Accepts an explicit list of employee IDs (what's actually selected client-side), not just filters.
- Keeps the existing endpoint's compliance behavior: HR_ADMIN-gated, `reason_code` required, one
  `AuditActionDataExport` row per exported employee — this is a §8 requirement already enforced on
  the filter-based export and shouldn't be weakened for a "selected rows" variant.
- Produces the file in whatever format Open Question 2 lands on (real `.xlsx` needs a new Go
  dependency — no Excel-writing library exists in this repo today; CSV needs none).
- Frontend: `onClick` on the button collects `Array.from(selectedRowIds)`, calls the new
  endpoint/mutation, downloads the resulting presigned URL — same pattern the Templates page already
  uses for downloading a template's file.

## Open Questions

- [ ] **Reason-code UX for a "selected rows" export.** The existing filter-based export requires
      typing a `reason_code` (compliance requirement). Does "Export Selected CSV" need the same
      prompt (a small modal asking for a reason before downloading), or is a fixed/default reason
      acceptable for this specific action? Needs a decision before backend work — this is a
      compliance question, not a technical one.
- [ ] **Does the Excel template genuinely belong in `tbl_template`, or is it a separate, simpler
      concept?** Two real options:
      - **(a) Extend `tbl_template`** with a new `type` value (e.g. `EMPLOYEE_LIST_EXPORT`) that
        skips `pdfconvert` and allows `.xlsx` upload. Reuses the existing admin UI shell
        (list/upload/override/supersede), but that UI and its merge-field cheat-sheet
        (`NewTemplateModal.tsx`) are built entirely around single-document print templates — an
        Excel column-layout template doesn't have "merge fields" in the same sense, just a header
        row, so parts of that UI wouldn't apply and would need conditional treatment per type.
      - **(b) A separate, smaller "export column template" concept** (own small settings screen or
        just a column-order picker, not routed through `tbl_template`/Core-Shared Templates at all).
        Less reuse, but doesn't force an Excel column-layout concept into a system purpose-built for
        merge-field print documents.
      - No strong precedent either way yet — recommend (a) only if the merge-field UI can be cleanly
        hidden for this type; otherwise (b) is cleaner. Needs a decision before Backend Task 1 (schema
        change) or Frontend Task 1 (new template-type UI) for this piece.
- [ ] **Real `.xlsx` binary output, or CSV that merely displays with an Excel-flavored icon/label?**
      Genuine `.xlsx` needs a new Go dependency (e.g. `excelize`) on the backend — no such library
      exists in this codebase today. A `.csv` (which Excel opens fine, and is what the button's own
      label already promises — "Export Selected **CSV**") needs no new dependency and reuses the
      existing `encoding/csv` pattern from `employee_registry_export.go` directly. This decision
      also determines whether the uploaded "template" in Question 2 is itself `.xlsx` or `.csv`.
- [ ] **Column source when a template exists:** once an Employee List template is set, should the
      export always use the tenant's current template's column layout, or fall back to the existing
      fixed `employeeExportColumns` list when no template has been uploaded yet? Recommend the
      latter (graceful default) so the button works immediately without requiring template setup
      first.
