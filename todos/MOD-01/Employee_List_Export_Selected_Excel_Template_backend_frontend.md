# Employee List — "Export Selected CSV" Icon, Excel Template, Make It Actually Work

**Source:** User, 2026-08-25: "create task for employee list, selected state 'Export Selected CSV'
replace icon with 'Excel Icon', create employee list template with excel format in template
setting, make this Export Selected CSV work." Task file only — no code changed yet.

**Status:** Done — independently reviewed and live-verified 2026-08-25 (see amendment below).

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

## Amendment, 2026-08-25 — independent review, all Open Questions resolved sensibly, one real E2E gap found and closed

All four Open Questions above were resolved during implementation (commit `76a95b6`), each
reasonably:

1. **Reason-code UX** → `ExportEmployeesModal.tsx` gives a predefined-reason dropdown (Routine
   Audit / Payroll / Management Reporting / Compliance Filing / Other-with-custom-text) rather than
   forcing free text every time — a better resolution than either extreme the open question posed.
2. **`tbl_template` vs separate concept** → went with extending `tbl_template` (option a), adding
   an `EMPLOYEE_LIST` type that correctly skips `convertAndStorePdf` at all three upload paths
   (`Upload`/`ReplaceFile`/`AdminOverride` in `templates_service.go`) and joins the
   single-current-slot supersede group. Frontend (`NewTemplateModal.tsx`,
   `TemplateManagementPage.tsx`) correctly branches file-extension validation
   (`.xlsx`/`.xls`/`.csv` vs `.doc`/`.docx`/`.odt`) per type in both the initial-upload and
   replace-file flows.
3. **Real `.xlsx` vs CSV-with-icon** → resolved as "both" — added `excelize/v2` as a real dependency
   and generates genuine `.xlsx` by default, while still supporting `.csv` as a user-chosen format
   in the export modal. Button relabeled "Export Selected" (icon → `FileSpreadsheet`) since it's no
   longer CSV-only.
4. **Column source fallback** → implemented exactly as recommended: uses the tenant's current
   `EMPLOYEE_LIST` template's header row when one exists and successfully parses, falls back to a
   styled default column set otherwise.

**Verified for real, not just read:**
- `go build`, `go vet`, `tsc --noEmit` all clean.
- Full `go test ./internal/logic/workforce/...` and `./internal/integrationtest/...` suites pass,
  including the two new subtests in `security_test.go` (selected-IDs export + audit row count,
  template upload + template-driven export).
- Restarted both servers via `./restart.sh`, confirmed `/healthz` (migration version 86, not
  dirty).
- **Live-verified against the real dev DB with real role tokens** (`hack/dev-token`): called
  `POST /employees/export` for a real employee, downloaded the presigned URL, confirmed the file is
  a genuine `Microsoft Excel 2007+` document (not mislabeled CSV) with correct header row and
  correct employee data (`EMP-00001`, `Ramesh Thorat`, department/plant/line/grade/position/contract
  all correct) via `sharedStrings.xml`.
- **Closed a real gap the automated test didn't actually cover**: `security_test.go`'s
  "upload EMPLOYEE_LIST template and export using template" subtest uploads a file with literal CSV
  *content* despite an `.xlsx`-shaped call — `excelize.OpenReader` would silently fail to parse
  that as a real workbook and the code falls back to the default generator, meaning the test's own
  assertions (row count only) would still pass even if template-driven column mapping were
  completely broken. Built a genuine 3-column `.xlsx` template (`full_name, emp_code, department`)
  with `openpyxl`, uploaded it live, exported, and downloaded the result: **the output correctly
  used the template's exact 3-column order** with correctly mapped real data
  (`('full_name','emp_code','department')` / `('Ramesh Thorat','EMP-00001','Assembly Line')`) — the
  template-merge path genuinely works, not just the fallback path. Deleted the test template
  afterward via `DELETE /templates/:id` so it doesn't linger as the tenant's live default.
- **One cosmetic fix made during review**: `NewTemplateModal.tsx`'s header subtitle still read "Add
  .doc, .docx, or .odt template with variable placeholders" regardless of category, which was wrong
  when `EMPLOYEE_LIST` is selected — now branches to the correct copy per category.

No functional defects found. `go.mod`/`go.sum` gained `excelize/v2` and its transitive deps as
expected for real `.xlsx` generation.
