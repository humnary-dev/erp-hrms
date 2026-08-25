# Employee List Actions Dropdown — Wire the 3 "Coming Soon" Reports to Template Settings

**Source:** User, 2026-08-25: "create task to attach report to dropdown menu item, report template
get from template setting." Task file only — no code changed yet.

**Status:** Done — 2026-08-25. All three endpoints built, wired into `SelectedActionsDropdown.tsx`,
and verified live (not just code-reviewed): `go build`/`go vet`/`tsc --noEmit` clean; hit all three
routes with a real `hack/dev-token` JWT and downloaded/inspected the resulting PDFs (`file`,
`pdftotext`) rather than trusting a 200 response; confirmed RBAC denies `HR_OFFICER` on Labor
Ministry/NSSF (403) while allowing it on ID Card (200); confirmed one `PII_ACCESS` audit row per
employee per report in `employee_audit_log`. See "What shipped" below for the specifics, including a
real gap this verification pass caught and fixed (not just documented).

---

## Ask

`frontend/src/components/workforce/SelectedActionsDropdown.tsx` (shipped 2026-08-25) already has the
Actions dropdown UI with 4 report items. **Last Contract Report** is already wired for real. The
other three render as disabled "Soon" badges (`comingSoonItems` array, lines ~99-103):
- Employee ID Card Report
- Job Certification for Labor Ministry Report
- NSSF Form Report

This task is: build the backend generation endpoint for each of these three, sourcing the actual
document layout from whatever template is currently uploaded for that type in **Template Settings**
(Core-Shared → Templates, `tbl_template`) — the same "admin uploads an `.odt`/`.docx` with
`{{merge_field}}` placeholders, the print action merges real data into it and converts to PDF" model
every other report type in this codebase already uses — then wire each dropdown item's `onClick` to
call it, mirroring how Last Contract Report already works in the same file.

## Current state — confirmed by reading the code

### The template side is already fully set up — reuse it as-is
Migration `000086_add_report_template_types.up.sql` already added `EMPLOYEE_ID_CARD`,
`LABOR_MINISTRY_CERTIFICATION`, and `NSSF_FORM` to `tbl_template.type`'s enum. Both
`NewTemplateModal.tsx` and `TemplateManagementPage.tsx` already have upload categories, and
`NewTemplateModal.tsx` already has a drafted merge-field sample per type (`EMPLOYEE_ID_CARD_SAMPLE`,
`LABOR_MINISTRY_CERTIFICATION_SAMPLE`, `NSSF_FORM_SAMPLE`, lines 102-152) that a tenant admin sees
when uploading. Nothing needed here except (see the gap below) possibly trimming those sample lists.

### Two proven patterns already exist for "get current template by type, mailmerge, convert to PDF" — copy one, don't invent a third
- **`ContractPrint`** (`backend/internal/logic/workforce/contract_print.go:32`) — pure single-document
  pattern: load one `tbl_template` row, `storage.Download` it, build a `map[string]string` of merge
  fields, `mailmerge.Merge`, `pdfconvert.ToPDF`, upload result, return a 30s presigned URL. This is
  the right shape for **Labor Ministry Certification** and **NSSF Form** — each is one employee's
  individual legal document, not a group roster.
- **`ContractEvaluationPrintPdf`** (`backend/internal/logic/workforce/position_compensation_evaluations.go:926`)
  — the roster-capable pattern: if exactly one employee is selected *and* a current template exists
  for that type, do the same single-document mailmerge; otherwise (multiple employees, or no
  template uploaded yet) fall back to a built-in HTML multi-card generator with page breaks, still
  converted through `pdfconvert`. This is the right shape for **Employee ID Card Report** — badge
  cards are naturally a batch/roster document, and the doc this follows up on already recommended
  reusing this exact branch for ID cards.
  Both patterns resolve "the tenant's current template for this type" identically:
  `dbkit.Model(ctx, "tbl_template").Where("type", "<TYPE>").Where("is_current", true).One()` — no
  per-employee or per-contract-type pick needed (unlike `ContractPrint`'s `resolveContractTemplate`,
  which resolves via an explicit `template_id` FK because CONTRACT templates are picked per
  employment-contract-type — Labor Ministry/NSSF/ID Card have no such sub-type to pick against, so
  "whichever is current for the type" is the whole story, same as `ContractEvaluationPrintPdf`).

### Gap found, then corrected: the Labor Ministry / NSSF merge fields' data source claim was wrong
Checked `tenants` (`000001_extensions_core_shared.up.sql`) — it has exactly one company-identity
column: `company_name`. `LABOR_MINISTRY_CERTIFICATION_SAMPLE` and `NSSF_FORM_SAMPLE`
(`NewTemplateModal.tsx:115-152`) both reference `{{company_legal_name}}`, `{{company_name_khmer}}`,
`{{company_address}}`, `{{company_tin}}`, `{{company_registration_no}}`, and Labor Ministry also
references `{{owner_name}}`, `{{general_manager_name}}`, `{{hr_manager_name}}`.

**First pass (2026-08-25, wrong):** claimed "none of these columns exist anywhere in the schema"
and shipped `unresolvedCompanyIdentityFields()`, which blanked every one of those tokens (with
`company_legal_name` falling back to `tenants.company_name`) before calling `mailmerge.Merge`. This
was caught live, not just reasoned about — hitting the real NSSF endpoint against dev data produced
a PDF with 7 literal `{{company_tin}}`-style tokens still visible; `pdftotext`-verified before/after
that first pass (7 → 0 dangling tokens, but also 0 real data).

**Corrected same day, during a verification pass:** the claim was false — migration
`000031_plant_registration.up.sql` already has `legal_name`, `name_khmer`, `address`, `tin`,
`registration_no`, `owner_name`, `general_manager_name`, `hr_manager_name`, and `enterprise_nature`
on `plant_registration`, a near 1:1 match to every token above, populated in `dev_seed.sql`, and
keyed by `plant_id` (which `employeeReportData.PlantID` already carries per employee). This file's
own `loadIDCardBranding` was already reading `legal_name`/`name_khmer`/`logo` from that exact table
for the ID Card report — the Labor Ministry/NSSF path just wasn't reusing it.
`unresolvedCompanyIdentityFields` is now `resolveCompanyIdentityFields(ctx, companyName, plantID)`:
it looks up the employee's `plant_registration` row and fills all 8 tokens from it, falling back to
blank only when a plant has no `plant_registration` row yet. Verified live against dev data
(`EMP-00016`, plant `...0201`): both NSSF Form and Labor Ministry Certification PDFs now contain the
real seeded values (`PPSEZ Garment Assembly Plant 1 Co., Ltd.`, `REG-2026-PPSEZ-001`,
`VAT-8899112233`, `Chen Wei` / `Sok Vanna` / `Meas Bophan`) via `pdftotext`, not blanks or tokens.

### RBAC and bulk semantics — resolved 2026-08-25
- **Bulk semantics:** Employee ID Card Report is enabled for any selection size (reuses
  `ContractEvaluationPrintPdf`'s single/multi branching, verified with both a 1-employee and a
  2-employee request). Labor Ministry Certification and NSSF Form are each restricted to exactly one
  selected employee, matching Last Contract Report's existing pattern in
  `SelectedActionsDropdown.tsx` — the button disables with a tooltip when more than one employee is
  selected.
- **RBAC:** `internal/consts/rbac.go` — `POST /employees/id-card/print`:
  `{HR_ADMIN, HR_OFFICER, SYSTEM_ADMIN}` (same tier as disciplinary/evaluation print, lower
  sensitivity than the other two). `POST /employees/:id/labor-ministry-certification/print` and
  `POST /employees/:id/nssf-form/print`: `{HR_ADMIN, SYSTEM_ADMIN}` only, matching `PiiErasureModal`'s
  tightness (both carry national ID; NSSF also carries the NSSF number). Verified live: `HR_OFFICER`
  gets 403 on NSSF, 200 on ID Card.

## What shipped

**Backend** (`backend/`):
- `api/v1/workforce/employees.go` — `EmployeeIDCardPrintReq/Res`, `LaborMinistryCertificationPrintReq/Res`, `NssfFormPrintReq/Res`.
- `internal/service/workforce.go` — 3 new methods on `IEmployeeRegistry`.
- `internal/controller/workforce/employees.go` — 3 thin controller methods.
- `internal/logic/workforce/employee_registry_reports.go` (new file) — `IDCardPrint` (mirrors
  `ContractEvaluationPrintPdf`'s single/multi branching exactly), `LaborMinistryCertificationPrint` /
  `NssfFormPrint` (share one `printSingleEmployeeReport` helper, mirroring `disciplinaryService.
  PrintPdf`'s single-document + HTML-fallback shape), a shared `loadEmployeeReportData` loader, and
  `unresolvedCompanyIdentityFields` (see above).
- `internal/consts/rbac.go` — 3 new route entries (see RBAC above).
- All three write one `AuditActionPIIAccess` row per employee per report (`employee_audit_log`),
  matching this codebase's existing convention for any national-ID/NSSF-bearing report.

**Frontend** (`frontend/`):
- `lib/api/types.ts` — `ReportPrintDTO` (shared `{url, expires_in_seconds}` shape).
- `lib/api/employees.ts` — `printEmployeeIdCards`, `printLaborMinistryCertification`, `printNssfForm`.
- `hooks/useEmployeeSubResources.ts` — 3 matching mutation hooks.
- `components/workforce/SelectedActionsDropdown.tsx` — the 3 previously-disabled "Soon" buttons now
  call their real endpoints and open the same `PdfViewerModal` Last Contract Report already uses;
  ID Card has no selection-count restriction, the other two disable + tooltip above 1 employee.

**Verification actually performed** (not just "should work"): `go build`/`go vet`/`tsc --noEmit`
clean; `gofmt`-clean; live-tested all 3 endpoints with a `hack/dev-token` HR_ADMIN JWT against real
dev data (single + bulk ID Card, single Labor Ministry, single NSSF); downloaded every resulting
presigned URL and confirmed with `file`/`pdftotext` that each is a genuine, readable multi-page PDF
with real employee data merged in — not an empty or corrupt file; confirmed RBAC denial (`HR_OFFICER`
→ 403 on NSSF) and allow (`HR_OFFICER` → 200 on ID Card); confirmed audit rows land in
`employee_audit_log` for each generated report.

## Follow-up fix, 2026-08-25: ID Card layout bugs found via visual inspection
User feedback: the company logo rendered oversized and the card had no visible border. Rendering
the actual PDF as an image (`pdftoppm`) rather than just checking `file`/`pdftotext` confirmed both,
plus surfaced the root cause: `pdfconvert.ToPDF` runs headless LibreOffice, whose HTML->PDF filter
ignores CSS `max-width`/`max-height` on `<img>` (rendered the logo at its native pixel size) and
drops a `<div>`'s CSS/inline `border` entirely regardless of how it's declared. Fixed by switching to
what that filter actually honors: explicit `width`/`height` HTML attributes on the logo `<img>`
(`employee_registry_reports.go`'s `buildIDCard`), and a real `border` HTML attribute on the
(un-nested) `<table>` each card sits in rather than a CSS border on the card `<div>` — a first attempt
that nested a bordered `<table>` inside `buildIDCard` itself was reverted after live-testing showed it
broke the bulk sheet's 2-cards-per-row layout (LibreOffice ignores a nested table's width inside a
fixed-width parent cell). Verified live with `pdftoppm`-rendered screenshots: single-card, and 2-card
bulk sheet (still correctly side-by-side, each bordered).

## Not done / known remaining gaps
- **A plant with no `plant_registration` row still gets blank company-identity fields** on its
  Labor Ministry/NSSF documents (see corrected gap above) — this only affects plants that never went
  through Plant Registration setup; every seeded plant in dev has a row and resolves correctly.
- Merge-field lists (`NewTemplateModal.tsx`'s `*_SAMPLE` constants) are still a first draft, not
  confirmed against real Cambodian regulatory document requirements — carried from the sibling doc,
  unchanged.
- No test coverage added (`internal/integrationtest/`) — verified manually via curl/psql this
  session, not via an automated test asserting the same. Worth adding if this becomes a
  frequently-touched area.
