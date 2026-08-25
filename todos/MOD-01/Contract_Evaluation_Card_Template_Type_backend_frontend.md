# Document Template System — New "Contract Evaluation" Template Type

**Source:** User, 2026-08-25: "can you use sample evaluation card, to make template with type
Contract Evaluation?"

**Status:** Done — implemented and live-verified 2026-08-25; independently re-reviewed 2026-08-25.
Re-checked migration `000084` applied, all three `templates.go` validator lists, the
`templates_service.go` slot/supersede logic, `ContractEvaluationPrintPdf`'s template-vs-fallback
path (including the `templateRow["path"]` vs `["name"]` distinction), and both frontend
`TemplateType` sites — all confirmed in place. `go build`, `go vet`, `tsc --noEmit` all clean. The
original verification's test template (`Contract Evaluation Card Test`) is still present and
`is_current=true` in the dev DB, corroborating the original live upload/print test. No dedicated
automated regression test exists for this endpoint, so the live PDF-generation call itself wasn't
re-run.

---

## Ask

Add a new Document Template type, `CONTRACT_EVALUATION`, using the existing evaluation card
(`ContractEvaluationPrintPdf`'s built-in HTML card) as the reference layout/field set, so a tenant
can upload their own `.odt`/`.docx` evaluation-card template the same way they already can for
`DISCIPLINARY` and `CONTRACT` templates.

## What shipped

- **Migration `000084_add_contract_evaluation_template_type`**: extends
  `tbl_template.type`'s CHECK constraint to allow `CONTRACT_EVALUATION` alongside the existing
  `CONTRACT`/`TERMINATION_LETTER`/`DISCIPLINARY`. Applied (`migrate up` → version 84, not dirty).
- **`api/v1/workforce/templates.go`**: `CONTRACT_EVALUATION` added to all three `v:"in:..."`
  validator lists (`TemplateListReq.Type`, `TemplateUploadReq.Type`, `AdminTemplateListReq.Type`).
- **`internal/logic/workforce/templates_service.go`**: `CONTRACT_EVALUATION` joins `DISCIPLINARY`'s
  "no termination_type, single always-current slot" behavior in both `validateSlotFields` and
  `insertTemplateRow`'s supersede logic — uploading a new one marks the tenant's prior
  `CONTRACT_EVALUATION` template `is_current = false`, same as disciplinary templates.
- **`internal/logic/workforce/position_compensation_evaluations.go`** — `ContractEvaluationPrintPdf`
  now checks for a current `CONTRACT_EVALUATION` template when exactly one employee is selected:
  - **Template present + single employee**: downloads the template, mail-merges 10 fields via
    `utility/mailmerge.Merge` (`company_name`, `employee_code`, `employee_name`,
    `department_line`, `contract_type`, `contract_expiry`, `basic_salary`, `attendance_rate`,
    `score`, `disciplinary_count`), converts to PDF via `utility/pdfconvert.ToPDF`. Uses
    `templateRow["path"]` (the S3 key, which carries the real extension), not `["name"]` — the same
    bug class caught and fixed in Disciplinary Print's equivalent code path, avoided here by
    following that established pattern from the start.
  - **No template, or more than one employee selected**: falls back to the original built-in
    bilingual (English/Khmer) multi-card HTML generator, unchanged — `mailmerge.Merge` has no
    concept of a repeating "one card per employee" region, so bulk multi-employee printing always
    uses the fallback regardless of whether a template exists.
  - Extracted the shared per-employee field lookups (contract, evaluation, department/line,
    salary, attendance, score, disciplinary count) into a new `loadEvaluationCardData` helper used
    by both paths, so the template-merge and HTML-fallback renderers can't drift into showing
    different values for the same employee.
- **Frontend**: `TemplateType` (`lib/api/types.ts`) and `TemplateManagementPage.tsx`'s
  `TEMPLATE_TYPES` array + the type-filter `<select>` both updated to include
  `CONTRACT_EVALUATION` ("Contract Evaluation Card"). `tsc --noEmit` clean.

## Verified for real, not just compiled

Built a minimal valid `.odt` with `{{token}}` placeholders for all 10 merge fields (reference
layout matched the existing evaluation card's wording), uploaded it through the live
`POST /templates` API as `type=CONTRACT_EVALUATION`, then:

- **Single-employee print** (`POST /contracts/evaluations/print-pdf` with one `employee_id`):
  downloaded the resulting PDF (`file`: "PDF document, version 1.7, 1 pages") and extracted its
  text — every placeholder correctly substituted with real data (`Ramesh Thorat`, `EMP-00001`,
  `Assembly Line • Sewing Line 04`, `Permanent`, `$280.00`, `98.5%`, `Pending Review`,
  `1 Warnings`).
- **Multi-employee print** (same endpoint, two `employee_id`s): confirmed the template is correctly
  *not* used — downloaded PDF was 4 pages (2 employees × 2 pages each under the original built-in
  card layout), both employees' names present, original bilingual card design intact.

`go build ./...` and `go vet ./...` clean. Backend restarted post-migration and confirmed healthy
(`/healthz` 200, `migrate version` → 84, not dirty).

## Notes / non-goals

- No frontend UI change to *how* the evaluation-card print flow is triggered — this only adds the
  template type and its merge path on the backend, plus lets it be uploaded/managed from the
  existing Document Templates admin page. The Contract Evaluation Board's existing "Print Cards"
  action (`ContractEvaluationBoard.tsx`) needed no changes — it already calls the same
  `print-pdf` endpoint, which now transparently uses a template when one exists.
- Field set (10 tokens) intentionally matches exactly what the built-in HTML card already shows —
  no new data was surfaced that Contract Evaluation Board doesn't already compute.
