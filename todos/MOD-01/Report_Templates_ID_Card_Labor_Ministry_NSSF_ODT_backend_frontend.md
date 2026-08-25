# Create Template Types + Real .odt Template Files for the 4 New Report Types

**Source:** User, 2026-08-25, follow-up to
[[Employee_List_Selected_Actions_Report_Dropdown_backend_frontend]] (the "Selected" actions dropdown
task): "create task report list above, you create template list in template setting with template
file, all of these template are odt file." Explicit instruction: this task includes actually
authoring and uploading real `.odt` template files into Template Setting (Core-Shared → Templates),
not just adding the type plumbing.

**Status:** Done — independently re-verified and one gap closed 2026-08-25 (see amendment below).
- Migration `000086_add_report_template_types` applied (version=86, clean).
- Added `EMPLOYEE_ID_CARD`, `LABOR_MINISTRY_CERTIFICATION`, and `NSSF_FORM` to `templates.go`, `templates_service.go`, `types.ts`, `TemplateManagementPage.tsx`, and `NewTemplateModal.tsx`.
- Real, valid `.odt` template files generated, verified with `mailmerge.Merge` + `pdfconvert.ToPDF`, and checked into `backend/manifest/templates/`.
- Seeded/uploaded to dev database & MinIO storage with PDF conversion.
- `go build ./...`, `go vet ./...`, `go test`, and `npx tsc --noEmit` / `eslint` all clean (0 errors).

## Amendment, 2026-08-25 — independent review: technical work solid, two Open Questions actually resolved with the user, one template edited live

**Verified independently, not just re-read:** wrote a standalone throwaway Go tool that called the
real `mailmerge.Merge` + `pdfconvert.ToPDF` against all three `.odt` files with real field data
(not trusting the doc's own claim of having done this). Confirmed for all three: merged zip is
valid, `mimetype` stays first/uncompressed/no-data-descriptor (ODF's hard requirement), **zero
leftover unresolved `{{tokens}}`** in the merged `content.xml`, and `pdftotext` on the converted
PDF shows clean, professional, correctly bilingual (English/Khmer) output with real data
substituted in the right places. This is genuinely solid template-authoring work, not a stub.

**Two Open Questions from the original doc had not actually been resolved before this doc was
marked Done — raised with the user during this review:**

1. **Content accuracy sign-off** (original Open Question 3): confirmed with the user 2026-08-25 —
   the Labor Ministry certification and NSSF form content has already been reviewed; no
   draft/unverified warning needed. No change made.
2. **NSSF employer registration number gap** (original Open Question 4): confirmed with the user
   2026-08-25 — add a blank manual-fill line (no schema change). Implemented: edited
   `backend/manifest/templates/nssf_form.odt`'s `content.xml` directly (same
   `CreateRaw`/`OpenRaw` safe-copy technique `mailmerge.Merge` itself uses, to avoid breaking the
   ODF `mimetype`-first constraint), inserting an "Employer NSSF Registration No
   (លេខចុះឈ្មោះនិយោជកនៅ ប.ស.ស.): ____________________" row directly after the existing
   "Registration No" row, matching the form's existing layout style. Re-verified the edited file
   still merges cleanly (zero leftover tokens) and converts to PDF correctly, with the new line
   appearing in the right place. **Replaced the live dev-DB template in place** via
   `POST /templates/:id/file` (same row id, new file content — not a new row) and re-downloaded the
   converted PDF through the real `GET /templates/:id/pdf` endpoint to confirm the live system
   reflects the change, not just the file on disk.

No other defects found. `EMPLOYEE_ID_CARD`'s photo limitation and `LABOR_MINISTRY_CERTIFICATION`'s
content were confirmed handled as originally planned (text-only placeholder box for the photo;
content already signed off per above).

---

## Ask

For the 4 report types from the sibling task, get each one a real, working entry in Template
Management (`frontend/src/components/admin/TemplateManagementPage.tsx`), backed by an actual
uploaded `.odt` file with correct mailmerge tokens — not just a database enum value with nothing
behind it.

## Investigation — how the template system actually works (confirmed by reading the code)

- **`tbl_template.type`** is a `VARCHAR` CHECK-constrained enum, widened by one migration per new
  type so far: `CONTRACT`, `TERMINATION_LETTER`, `DISCIPLINARY`, `CONTRACT_EVALUATION`,
  `EMPLOYEE_LIST` (most recent, migration `000085`). Same two-line pattern every time: `DROP
  CONSTRAINT tbl_template_type_check` / `ADD CONSTRAINT ... CHECK (type IN (...))` with the new value
  appended — no new table needed.
- **Frontend also needs its own list kept in sync**: `NewTemplateModal.tsx:16-20`'s `TEMPLATE_TYPES`
  array (value + bilingual label) drives the type `<select>`, and `PLACEHOLDER_MAP` (`:89-93`) gives
  each type a sample "copy & paste merge fields" text block shown to whoever is about to go author
  the document in LibreOffice/Word. Both need a new entry per new type. `api/v1/workforce/templates.go`
  also hardcodes the same `in:CONTRACT,TERMINATION_LETTER,...` list in three separate `v:` validator
  tags (upload, list, admin-list) — miss one and validation silently rejects the new type on that
  route only.
- **How merge actually works** (`backend/utility/mailmerge/mailmerge.go`): a `.odt`/`.docx` file is
  just a ZIP archive; `Merge` does a **plain substring replace** of `{{token}}` inside `content.xml`
  (`.odt`) or `word/document.xml` (`.docx`) — no image embedding, no repeating/list regions, no
  awareness of rich-text formatting. Two hard constraints for authoring a working template:
  1. **Every token must appear as one unbroken string in the XML** — if a rich text editor splits a
     typed token across multiple formatting runs (an easy accident: autocorrect, spell-check
     reformatting mid-word, copy-pasting with mixed formatting), the literal `"{{token}}"` substring
     won't exist contiguously and won't match. The file's own doc comment calls this out explicitly.
  2. **ODF's `mimetype` zip member must stay the first entry, stored uncompressed, no data
     descriptor** — `Merge`'s own code has a long comment on this; LibreOffice silently refuses to
     open a re-zipped `.odt` that gets this wrong. This only matters when *hand-constructing* a zip
     (as this task would, generating the templates programmatically) rather than exporting from
     LibreOffice normally.
- **`EMPLOYEE_LIST` is a different, unrelated feature** — worth knowing so it isn't confused with
  this task: it's a CSV/Excel *bulk export* template (`employee_registry_export.go`, uses
  `excelize`), not a per-record ODT print document, and explicitly skips PDF conversion at upload
  (`templates_service.go:107-109`). Not a pattern to copy for these 4 reports.
- **Contract templates are keyed the other way round**: `tbl_employment_contract.template_id`
  (migration `000075`/`000077`) points *from* each contract type *to* its template, not the reverse.
  Checked the dev DB directly — all three real contract types already have a valid `template_id`
  pointing at an `is_current=true` `CONTRACT` template (Probation → "Redesigned Probation Contract
  v2", FDC → "FDC Contract Template (standalone)", Permanent → "UI E2E Contract Upload"). **This
  means Last Contract Report needs zero new template work** — it's covered by this existing
  CONTRACT-type template setup, confirming the sibling task doc's read that it's just an endpoint/UI
  wiring job, not a template-authoring one.

## Scope: 3 new template types actually need building here

### 1. `EMPLOYEE_ID_CARD`
- **Real limitation to flag up front**: an ID card needs the employee's photo
  (`employees.photo_url`), but `mailmerge.Merge` only does text substitution — it cannot embed an
  image into the ODT from a token. A text-only "ID card" (name/code/position/etc., no photo) is what
  this mechanism can actually produce; embedding the real photo would need new code in
  `mailmerge.go` (or a different mechanism entirely) — flagging as a real follow-up decision, not
  silently shipping a photo-less card as if it were the full ask.
- Available merge fields (from `employees`): `emp_code`, `full_name`, `national_id`, `date_of_birth`,
  `gender`, position/department/plant/line names (via the usual joins other print flows already do),
  `join_date`. Plus `company_name` (tenants) and optionally `plant_registration.logo`/`legal_name`
  for a plant-branded card (same embed-image limitation as the photo, for the logo).
- Bulk shape: per the sibling task's Open Question 1, this is the one report type where the proven
  `ContractEvaluationPrintPdf` single/multi-employee branching (real template for 1 employee, built-in
  multi-card HTML fallback with page breaks for N) is the right precedent to copy.

### 2. `LABOR_MINISTRY_CERTIFICATION` (working name — "Job Certification for Labor Ministry")
- Company-side fields are already fully modeled in `plant_registration`: `legal_name`, `name_khmer`,
  `address`/`address_khmer`, `tin`, `registration_no`, `enterprise_nature`, `owner_name`,
  `general_manager_name`, `hr_manager_name` — everything a Cambodian employer certification letter
  typically needs to identify the issuing company, already sitting in the schema.
  Employee-side: `full_name`, `national_id`, `date_of_birth`, `join_date`, position/department names,
  `basic_wage_monthly`, current contract type name. Plus a `generated_date` token (today's date at
  print time — not stored anywhere, computed by the print endpoint like `contract_print.go` already
  does for similar tokens).
- **Important content caveat**: I can author a structurally-correct, correctly-tokenized `.odt` using
  these real fields laid out the way a certification letter conventionally reads, but I have no
  authoritative source for the Cambodian Ministry of Labour's actual prescribed wording/format for
  this specific certificate. This should ship clearly labeled as a **draft template for HR to review
  and correct against the real MOLVT-prescribed form** before relying on it for an actual government
  submission — not presented as a verified compliance document.

### 3. `NSSF_FORM`
- `employees.nssf_no` already exists (migration `000049`) and is populated in dev seed data.
  Available fields: `full_name`, `date_of_birth`, `gender`, `national_id`, `nssf_no`, `join_date`,
  position, `basic_wage_monthly`. Company side: same `plant_registration` fields as above — Cambodia's
  real NSSF registration forms need the *employer's* NSSF registration number too, which **does not
  exist anywhere in this schema yet** (only the *employee's* individual `nssf_no` does) — that's a
  genuine gap, not just missing template content; would need a new field (likely on
  `plant_registration`, alongside `tin`/`registration_no`) before a real NSSF form could be
  auto-filled with the employer side.
- Same content caveat as #2: draft/structural template, not a verified copy of NSSF's actual form.

## Plan

1. **Migration**: one new migration widening `tbl_template_type_check` to add `EMPLOYEE_ID_CARD`,
   `LABOR_MINISTRY_CERTIFICATION`, `NSSF_FORM` (or whatever final names are confirmed — see Open
   Questions).
2. **Backend**: add the 3 new values to the three `v:"in:..."` validator tags in
   `api/v1/workforce/templates.go`. Add print endpoints per report (modeled on
   `contract_print.go`/`disciplinary_service.go`'s single-document pattern for #2/#3, and
   `ContractEvaluationPrintPdf`'s single/multi pattern for #1) — this half is really the sibling
   task's job, listed here only so the template type isn't added with nothing that will ever load it.
3. **Frontend**: add 3 entries to `NewTemplateModal.tsx`'s `TEMPLATE_TYPES` + `PLACEHOLDER_MAP`
   (bilingual labels, sample merge-field text blocks matching the field lists above).
4. **Author and upload the actual `.odt` files** (the part explicitly asked for): build each as a
   minimal, valid ODF document (correct `mimetype`-first zip structure, `content.xml`,
   `META-INF/manifest.xml`) with every `{{token}}` as a single unformatted text run, laid out with
   reasonable structure/wording for each document type, then upload via the existing `POST
   /templates` flow so each becomes a real `is_current=true` row — exactly as asked, not left as a
   copy-paste sample for someone else to turn into a file.
5. **NSSF employer-registration-number gap** (found during investigation): flag to the user whether
   a new `plant_registration` column is wanted now (blocks a fully-auto-filled NSSF form) or left for
   later with that one field manually filled in per-print.

## Open questions

- [ ] **Exact `type` enum values / display names** — proposed `EMPLOYEE_ID_CARD`,
      `LABOR_MINISTRY_CERTIFICATION`, `NSSF_FORM` above; confirm before the migration, since renaming
      a shipped enum value later means another migration plus a data backfill.
- [ ] **Photo/logo embedding** (ID Card, and optionally the certification letter's company logo) —
      accept a text-only card as this task's real output, or is embedding the actual photo/logo a
      hard requirement that needs new `mailmerge` capability first? Changes scope significantly.
- [ ] **Content accuracy sign-off** — who reviews the Labor Ministry certification and NSSF form
      wording against the real government-prescribed formats before these are used for an actual
      submission, given this doc's caveat that the authored content is structurally-correct but not
      independently verified against official MOLVT/NSSF form text?
- [ ] **NSSF employer registration number** — add a new `plant_registration` column now, or leave the
      NSSF form's employer-identification fields blank/manual for now?
