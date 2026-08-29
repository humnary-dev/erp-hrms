# Print Training Schedule + Trainee List (Ordered by Production Line, Emp Code)

**Source:** User, 2026-08-29: "print training schedule and trainee list, order by production-line
and emp code."

**Status:** Done

**Design decision (2026-08-29):** Option **(b) PDF via HTML-loop** — matches `ContractEvaluationPrintPdf`'s
multi-record fallback; "print" implies a formatted document. No new `tbl_template` type added.

## Ask

From the training board, print a document per session (or per selected sessions) showing the
session's schedule details (date, programme, location, trainer) plus its enrolled trainee list,
with the trainee rows sorted by production line, then by employee code within each line.

## Current state — confirmed by reading the code

- **Data path for ordering** (confirmed, not stored on the participant row itself):
  `tbl_training_participant.employee_id` → `employees.id` → `employees.line_id` (denormalized
  directly on the employee row — `backend/manifest/sql/migrations/000002_employees.up.sql:72`,
  comment: "Current assignment (denormalized for read speed — source of truth is
  position_history)") → `production_lines.id` for the line name/sort key, and
  `employees.emp_code` directly. `tbl_training_participant` itself
  (`000099_training_management.up.sql:31-40`) has no line/code column — the print query needs to
  join through `employees`.
- **Two existing repeating-row report mechanisms in this codebase — neither is a clean drop-in
  fit, pick one deliberately:**
  1. **XLSX header-column matching** (`backend/internal/logic/workforce/board_export_templates.go:44-146`,
     same mechanism as `EMPLOYEE_LIST`'s export): opens the tenant's uploaded `.xlsx` tbl_template,
     matches columns by row-1 header text, writes one data row per record via a `resolveRow`
     callback — genuinely handles a variable-length row list, fully tbl_template-driven (no
     hardcoded Go HTML), but the output is a spreadsheet, not a formatted printable document.
  2. **HTML-loop → LibreOffice PDF** (`ContractEvaluationPrintPdf`,
     `backend/internal/logic/workforce/position_compensation_evaluations.go:959-1230`): for a
     *single* record it does a real tbl_template `mailmerge.Merge` (lines 974-1031); for *multiple*
     records it falls back to a **hardcoded Go `fmt.Sprintf` HTML string builder** looping records
     with `page-break-before` between them (lines 1135-1224), then `pdfconvert.ToPDF(...)`. Its own
     doc comment (lines 954-958) states plainly why: mailmerge has no repeating-row region concept.
     **This fallback path is NOT tbl_template-driven** — it's a known, accepted exception to this
     project's "always tbl_template" convention for exactly the multi-row case, not a pattern to
     copy blindly without flagging it (see [[feedback_reports_need_templates]]).
- **Print-selected UI convention** (reuse, don't invent a new one):
  `ContractEvaluationBoard.tsx` (~line 92, 134, 148, 383-388) and the contract list board's print
  action — checkbox-select row(s) → a header "Print" button (disabled until ≥1 selected) → mutation
  → PDF preview modal. `TrainingBoard.tsx`'s session table currently has **no row selection and no
  actions column at all** (`TrainingBoard.tsx:282-347`) — this needs adding regardless of which
  output format is chosen.
- **tbl_template registration** (if a new template *type* is introduced, e.g.
  `TRAINING_SCHEDULE`), three places must stay in sync — documented precedent:
  `Report_Templates_ID_Card_Labor_Ministry_NSSF_ODT_backend_frontend.md`:
  1. A migration widening `tbl_template_type_check` (e.g. pattern of
     `000098_add_employee_contract_board_template_types.up.sql`).
  2. `backend/api/v1/workforce/templates.go` — update every `v:"in:..."` tag listing template types
     (currently 3 separate tags).
  3. `frontend/src/components/admin/NewTemplateModal.tsx` — `TEMPLATE_TYPES` array and
     `PLACEHOLDER_MAP`.

## Open design question — resolve before implementing

Which output format:
- **(a) XLSX**, reusing the existing fully tbl_template-driven, code-free repeating-row mechanism
  cleanly — tenant can customize columns like `EMPLOYEE_LIST` export, sorted server-side by
  line/emp_code before being written row-by-row. Downside: "print" implies a formatted document,
  not a spreadsheet — acceptable only if the user is fine printing the sheet as-is.
- **(b) PDF via the HTML-loop pattern**, matching `ContractEvaluationPrintPdf`'s existing
  multi-record fallback — a real printable document (schedule header once, trainee table below,
  sorted by line/emp_code), but repeats the "hardcoded Go HTML for the row loop" exception already
  present in the codebase rather than a genuinely template-driven table.
- **(c) A new .html tbl_template with a single repeating-row *region*** (a small templating
  addition — e.g. a `{{#rows}}...{{/rows}}` block the Go code expands) so the row loop becomes
  tenant-customizable too, closing the gap that (b) leaves open. Larger scope than (a)/(b); worth it
  only if more repeating-row prints are expected beyond this one.

**No default recommendation locked in** — this needs a product call before implementation starts,
since it changes both the backend rendering approach and how much a tenant can customize.

## Scope (once format is decided)

### Backend
- [x] New endpoint `POST /training/sessions/print` with selected session IDs, returning the rendered PDF.
- [x] Query: session header fields + participants joined through `employees` → `production_lines`,
      `ORDER BY display_order_no, line name, emp_code`.
- [x] RBAC: route added to `backend/internal/consts/rbac.go`, same role set as other training routes.

### Frontend
- [x] Row selection + Print button on `TrainingBoard.tsx` (actions column already present from edit/delete task).
- [x] Print → mutation → `PdfViewerModal`, reusing `ContractEvaluationBoard.tsx`'s pattern.

## Related

- [[Training_Session_Edit_Delete_backend_frontend]] — also adds an actions column to the same
  board table; implement together to avoid two separate diffs touching the same render block.
