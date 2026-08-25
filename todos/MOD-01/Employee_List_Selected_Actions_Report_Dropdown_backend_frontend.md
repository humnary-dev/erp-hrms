# Employee List — "Selected" Actions Dropdown for 4 Report Types

**Source:** User, 2026-08-25: "employee list, selected toggle action dropdown menu with 'Add
Employee' button (employee ID Card Report, Job Certification for Labor Ministry Report, NSSF Form
Report, Last Contract Report)." Task file only — no code changed yet.

**Status:** Open — not yet built. Narrower than it first looked, though: as of 2026-08-25 a
concurrent session already shipped the Excel-export feature (`Export Selected` button is now real,
see below) and the `tbl_template` groundwork for all 3 new report types (type enum + upload UI +
merge-field samples — migration `000086`, `NewTemplateModal.tsx`/`TemplateManagementPage.tsx`). What
remains unbuilt is specifically: the report-*generation* endpoints for ID Card / Labor Ministry /
NSSF, and the frontend Actions dropdown itself. Several real scope/design decisions below still need
a yes/no before that remaining work starts.

---

## Ask, as best understood

When one or more employees are selected on the Workforce Master Registry (Employee List) page, an
**Actions dropdown menu** should appear offering 4 report types to generate for the selected
employee(s):
1. Employee ID Card Report
2. Job Certification for Labor Ministry Report
3. NSSF Form Report
4. Last Contract Report

**Ambiguous part of the ask** ("with 'Add Employee' button") — see Open Question 2 below; recommend
reading it as "placed in the same toolbar area as Add Employee," not "replaces/merges with it."

## Current state — confirmed by reading the code

### Where this lives today
`frontend/src/components/workforce/RegistryToolbar.tsx:203-223` (line numbers drift as the other
session's work lands in this same file — don't chase them precisely) — a "Selected Items Banner"
already exists, shown only when `selectedRowIds.size > 0` (`useWorkforceStore.ts`'s
`selectedRowIds: Set<string>`). It currently has:
- **"Export Selected" — now fully wired, not dead.** Originally a no-op ("Export Selected CSV",
  `Download` icon, no `onClick`) when this doc was first drafted; a concurrent session has since
  shipped the Excel-export feature (`todos/MOD-01/Employee_List_Export_Selected_Excel_Template_backend_frontend.md`)
  — the button is now labeled "Export Selected", uses a `FileSpreadsheet` icon, and its `onClick`
  opens a real `ExportEmployeesModal` passing `selectedEmployeeIds={Array.from(selectedRowIds)}`.
  This doesn't change this task's plan, but the new Actions dropdown below now sits alongside a
  *working* action, not a dead one — see Open Question 2's updated note.
- A working "Clear Selection" button (`clearRowSelection`).

The "+ Add Employee" button (`RegistryToolbar.tsx:190-198`) lives in the *main* toolbar row above the
banner, gated by `canAddEmployee`, and opens `AddEmployeeWizard` — this is unrelated to selection
state and should almost certainly stay exactly where it is (see Open Question 2).

### Report-by-report: what already exists vs. what's new

**4. Last Contract Report — mostly already built, cheapest to wire up.**
`GET /employees/:id/contracts/:contractId/print` (`backend/api/v1/workforce/position_compensation.go:106`,
logic in `backend/internal/logic/workforce/contract_print.go`) already generates a merged,
print-ready PDF for one contract history record, using the same template+mailmerge+LibreOffice
pipeline as everything else here. Missing:
- A way to resolve "the employee's *last* (most recent) contract" — either a small new
  helper/endpoint, or the frontend can look this up client-side from data it likely already has
  (`ContractHistoryTab.tsx` already lists an employee's contracts sorted).
- The existing endpoint takes one `contractId` for one employee — no bulk ("N selected employees")
  variant exists yet.

**1. Employee ID Card Report — generation endpoint not built, but the template groundwork now is,
and a strong, proven bulk-print precedent exists.**
`ContractEvaluationPrintPdf` (`backend/internal/logic/workforce/position_compensation_evaluations.go:926-1000+`)
already solves "print N selected employees' records into one document": if exactly one employee is
selected *and* a tenant template exists for that `tbl_template.type`, it does a real mailmerge into
the uploaded ODT/DOCX; if more than one employee is selected (or no template exists), it falls back
to a built-in HTML multi-card generator with page breaks — this is the natural shape for a batch of
employee ID/badge cards. As of 2026-08-25, migration `000086_add_report_template_types.up.sql`
already added `EMPLOYEE_ID_CARD` to `tbl_template.type`'s enum, and `NewTemplateModal.tsx`/
`TemplateManagementPage.tsx` already have a full upload category + merge-field sample for it — so
Open Question 4 is partly pre-answered for this type. What's still missing: no print/generation
endpoint exists yet (grepped backend logic — only the upload-side `templates_service.go` references
the type today).

**2. Job Certification for Labor Ministry Report — same story: template type + upload UI exist,
generation endpoint doesn't.**
`LABOR_MINISTRY_CERTIFICATION` is in the same `000086` migration and has its own category + merge-field
sample (`LABOR_MINISTRY_CERTIFICATION_SAMPLE`) in `NewTemplateModal.tsx`. Architecturally closer to
`TERMINATION_LETTER` (a formal, one-document-per-employee letter) than to the ID-card "roster"
shape — see Open Question 1. No generation endpoint exists yet.

**3. NSSF Form Report — same story again, plus the underlying employee data already exists.**
`employees.nssf_no` (`backend/manifest/sql/migrations/000049_employee_identity_extension.up.sql`)
is a real column, already populated in dev seed data. `NSSF_FORM` is also in the `000086` migration
with its own upload category + merge-field sample (`NSSF_FORM_SAMPLE`) — someone already worked out
a candidate field list for Cambodia's real NSSF form (worth a domain-expert sanity check before
trusting it blindly, but it's no longer a blank slate). No generation endpoint exists yet.

### The reusable infrastructure every report type here rides on
`tbl_template` (`backend/manifest/sql/migrations/000074_tbl_template.up.sql`) stores per-tenant,
per-`type` templates (ODT/DOCX in S3), one `is_current` row per type. Every new report type so far
has followed the same two-migration pattern: `DROP CONSTRAINT tbl_template_type_check` /
`ADD CONSTRAINT ... CHECK (type IN (...))` with the new value appended (`000082` added
`DISCIPLINARY`, `000084` added `CONTRACT_EVALUATION`) — no new table, just growing the enum. Actual
template *content* (the ID card layout, the Labor Ministry letter wording, the NSSF form layout) is
uploaded later through the existing Template Management page
(`frontend/src/components/admin/TemplateManagementPage.tsx`) — **that content is out of this task's
code scope**; someone needs to supply the real documents.

### UI pattern to follow
No dropdown-menu primitive is installed (`@radix-ui/react-dropdown-menu` isn't in `package.json` —
only `dialog`/`popover`/`select`/`tabs`/`tooltip` are). The existing dropdown in this codebase
(`frontend/src/components/layout/NotificationCenterDropdown.tsx`) is a hand-rolled `useState`
open/close + absolutely-positioned panel, not a Radix primitive — follow that convention rather than
adding a new dependency for one menu.

## Open questions — need answers before building

1. **Bulk semantics per report type, the single biggest scope decision.** For a "roster"-style
   document (ID cards), merging N selected employees into one multi-page/multi-card PDF is a natural
   fit for the proven `ContractEvaluationPrintPdf` pattern. But Labor Ministry Certification, NSSF
   Form, and Last Contract Report are each a legally individual employee's document — generating N of
   them from one click probably means N separate PDFs (e.g. a zip, or N-pages-back-to-back-in-one-PDF),
   not "one shared form for the group." **Recommend:** ID Card → reuse the exact
   `ContractEvaluationPrintPdf` single/multi branching. The other three → one PDF per selected
   employee, either as separate downloads or concatenated pages — needs a yes/no, and probably a
   product call on whether bulk-generating legal/compliance documents for many employees at once is
   even desired for those three, vs. restricting them to a single selected employee.
2. **Does the ask mean this dropdown replaces "Export Selected", or is it a new, separate control?**
   No longer a "fix a dead button" question — "Export Selected" is now a fully working Excel-export
   feature (see Current State above), so this is purely an information-architecture call. Recommend:
   leave "+ Add Employee" exactly where it is (unrelated to selection), add a new "Actions ▾"
   dropdown into the existing Selected Items Banner *alongside* the working "Export Selected"
   button — or fold Export Selected in as a 5th dropdown item instead of a separate button. Either
   is fine technically; it's a UI-density judgment call, not a technical dependency.
3. **RBAC.** NSSF Form and Labor Ministry Certification are compliance/legal exports containing PII.
   No existing RBAC precedent covers these exact report types. Recommend gating them at least as
   tightly as `PiiErasureModal`'s `HR_ADMIN`-only pattern rather than exposing them to every role
   that can see the Employee List — needs an explicit decision on the allowed role(s) per report
   type (ID Card is plausibly fine for a broader set of roles than NSSF/Labor Ministry).
4. **Template content itself — partly answered as of 2026-08-25.** `NewTemplateModal.tsx` already
   has draft merge-field lists for all three new types (`EMPLOYEE_ID_CARD_SAMPLE`,
   `LABOR_MINISTRY_CERTIFICATION_SAMPLE`, `NSSF_FORM_SAMPLE`) and the upload category/type plumbing
   is live. Still flagging: (a) those merge-field lists are a first draft, not confirmed against the
   real Cambodian regulatory document requirements — worth a domain-expert check before treating them
   as final; (b) no one has actually uploaded a real `.odt`/`.docx` template file through this UI yet
   (grepped clean — this only makes the *type* uploadable, an actual tenant template still needs to
   be supplied); (c) the report-*generation* endpoints that would consume these templates don't exist
   yet regardless.

## Suggested build order (once the open questions above are answered)

1. **Last Contract Report** — cheapest: reuse the existing contract print endpoint, add "resolve
   most recent contract," wire one dropdown item to it. No new template type needed.
2. **Frontend Actions dropdown** in `RegistryToolbar.tsx`'s Selected Items Banner, following
   `NotificationCenterDropdown.tsx`'s hand-rolled pattern — ship with just Last Contract Report wired
   first, other three disabled/"coming soon" until their backend pieces land, so the UI isn't blocked
   on the slowest report type.
3. **Employee ID Card Report** — `tbl_template` type + upload UI already exist (`000086`); just needs
   a new print endpoint modeled directly on `ContractEvaluationPrintPdf`'s single/multi-employee
   branching.
4. **Job Certification for Labor Ministry Report** — `tbl_template` type + upload UI already exist
   (`000086`); just needs a new print endpoint modeled on the disciplinary/termination-letter
   single-document mailmerge pattern.
5. **NSSF Form Report** — same shape as #4 (type + upload UI already exist), using `employees.nssf_no`
   plus whichever other fields the real NSSF form requires — the draft merge-field list in
   `NSSF_FORM_SAMPLE` is a starting point, not a confirmed final field list (see Open Question 4).
