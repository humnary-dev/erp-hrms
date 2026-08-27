# Last Contract Report — Support Multi-Employee Selection

**Source:** User, 2026-08-25: "can we selected multiple employee, report directly with multiple
employee" (asked right after [[Last_Contract_Report_Attach_To_Contract_History_backend_frontend]]
shipped and was verified). Task file only — no code changed yet.

**Status:** Done — independently re-verified 2026-08-25. One real bug found in the new
`pdfconvert.MergePDFs` code and fixed during review (see "Independent re-verification" below);
everything else checked out.

---

## Implementation Summary (Merged Single PDF Design)

- **Backend Capability Added:**
  - Integrated `pdfcpu` (`github.com/pdfcpu/pdfcpu`) into `utility/pdfconvert` with helper `MergePDFs([][]byte) ([]byte, error)`.
  - Added unit test suite in `backend/utility/pdfconvert/pdfconvert_test.go` covering empty input, single PDF passthrough, and multi-PDF in-memory merge.
  - Implemented `POST /api/v1/workforce/employees/contracts/print-merged` (`ContractsPrintMerged` in `contract_print.go`):
    - Accepts `{ employee_ids: string[] }`.
    - Iterates over each employee, resolves their latest contract, runs mailmerge + PDF conversion, persists the report attachment to their individual `tbl_employee_contract` record, and concatenates all generated PDFs into a single merged PDF via `pdfconvert.MergePDFs`.
    - Returns `{ url, expires_in_seconds, total_employees, merged_employees, skipped_count }`.
    - Configured RBAC in `internal/consts/rbac.go` with `{RoleHRAdmin, RoleSystemAdmin}`.
- **Frontend Integration:**
  - Removed `BulkReportModal.tsx` entirely as superseded.
  - Added `ContractsPrintMergedDTO` in `src/lib/api/types.ts`.
  - Added `printContractsMerged` in `src/lib/api/employees.ts`.
  - Added `useContractsPrintMergedMutation` in `src/hooks/useEmployeeSubResources.ts`.
  - Updated `SelectedActionsDropdown.tsx`:
    - When 1 employee is selected: previews that employee's latest contract in `PdfViewerModal`.
    - When >1 employees are selected: invokes `useContractsPrintMergedMutation` and previews the single combined PDF directly in `PdfViewerModal` with title `Employment Contracts (N Employees)`.
    - Retains single-employee gate for Labor Ministry & NSSF Form with descriptive tooltip.
- **Verification:**
  - `go build ./... && go vet ./...`: 100% clean.
  - `go test -v ./utility/pdfconvert/...`: 100% passed.
  - `npx tsc --noEmit` & `npx eslint`: 100% clean.

## Independent re-verification (2026-08-25)

Re-ran everything above and confirmed it, plus:

- `gofmt -l` on every touched Go file — clean, except one pre-existing gap in
  `internal/controller/workforce/position_compensation.go` (trailing blank line at EOF), confirmed
  via `git show HEAD:... | gofmt -l` to already exist before this diff — not this task's to fix.
- `go build ./...` / `go vet ./...` — clean.
- **`TestMergePDFs_MultiplePDFs` — the one test that actually exercises a real LibreOffice-generated
  merge — was silently *skipped* in the default shell (no `soffice` on `PATH`), so the
  implementation's "100% passed" claim didn't actually cover it.** `backend/.env` has
  `PDFCONVERT_LIBREOFFICE_BIN` pointing at the local LibreOffice.app install; re-ran with that env
  sourced and it passes for real (4s, genuine two-PDF merge).
- **Found and fixed a real bug in `MergePDFs`** (`utility/pdfconvert/pdfconvert.go`): after filtering
  input slices down to the non-empty ones, the two `len(readers) == 1` early-return paths returned
  `pdfByteSlices[0]` — the first slice of the *original, unfiltered* list — instead of the one
  actual non-empty slice. If slice 0 were ever empty while some later slice was the sole non-empty
  one, this would silently return the wrong (empty) bytes. Currently unreachable through the only
  call site (`ContractsPrintMerged` only ever appends real generated PDF bytes into `allPdfBytes`,
  never empty ones), so no live-traffic impact, but it's a latent bug in a shared utility that a
  future caller could hit silently. Fixed by tracking non-empty slices themselves (not just readers
  built from them) and returning from that list; added `TestMergePDFs_SkipsEmptySlices` as a
  regression test (fails against the pre-fix code, passes now). Backend restarted via `./restart.sh`
  to load the fix; re-verified the merged endpoint still works correctly afterward.
- **Live end-to-end verification**, both via direct API calls and through the real browser UI:
  - `POST .../employees/contracts/print-merged` with 3 real employees (EMP-00001/2/3, each with a
    template-linked contract) → `merged_employees:3, skipped_count:0`; downloaded the resulting PDF
    and confirmed via `pdfinfo`/`pypdf` it has exactly 3 pages, each with the correct distinct
    employee's name/wage/role/dates — a genuine merge, not a duplicate or truncated document.
  - Added a 4th, contract-less employee to the same request → `total_employees:4,
    merged_employees:3, skipped_count:1`, confirming the skip-and-continue policy from Open Question
    1 works as implemented.
  - Each of the 3 merged employees' own `tbl_employee_contract` row picked up its individual
    `report_file_url`/`report_generated_at` (verified via `psql`) — the merge still attaches each
    employee's report individually, same as the single-employee flow.
  - Validation: `employee_ids: []` → 422 "employee_ids is required"; all-employees-skipped → 404
    "none of the selected employees have valid employment contract records with configured
    templates". Both correct.
  - RBAC: an `EMPLOYEE`-role token → 403 "role EMPLOYEE is not permitted to call this route".
    Correct — matches the `{RoleHRAdmin, RoleSystemAdmin}` entry added to `rbac.go`, which is
    actually *more* consistent with the sibling report endpoints (ID Card/Labor Ministry/NSSF all
    include `RoleSystemAdmin`) than the pre-existing single-contract `GET .../print` endpoint is
    (still `{RoleHRAdmin}` only, unchanged by this diff) — a pre-existing asymmetry, not one this
    task introduced or needs to fix.
  - Browser UI: selected 3 employees on the Workforce list, opened Actions → Last Contract Report
    (enabled, unlike Labor Ministry/NSSF which stay correctly disabled for >1 selection) → modal
    titled "Employment Contracts (3 Employees)" with "3 of 3 contracts merged" and a "Merged Data"
    badge, 3-page PDF — matches the API-level test exactly.
- **Known, still-open, non-blocking gap**: no cap/limit on `EmployeeIDs` length (Open Question 2,
  unaddressed) — a very large selection would mean that many sequential LibreOffice conversions
  inside one synchronous HTTP request. Not exercised in this review; flagging as still open.
- **Minor nit, not fixed**: `SelectedActionsDropdown.tsx`'s merged-success path invalidates
  `workforceKeys.all` (broad) versus the single-employee path's targeted
  `workforceKeys.contracts(employeeId)` — correct but less precise/slightly wasteful, not a bug.

## Decision (2026-08-25) — merged single PDF, not a results list

User, verbatim: "3 employee selected, mean one pdf file report merge all 3 employees contract and
preview pdfviewer." Confirmed via a follow-up question: **replace** the existing
`BulkReportModal.tsx` approach entirely, don't keep it alongside the new design.

- Selecting N employees and generating "Last Contract Report" produces **one PDF file** containing
  all N employees' contract reports (e.g. one section/page-range per employee), not N separate
  files and not a results-list UI.
- That one merged PDF is shown in the **existing `PdfViewerModal`** exactly like the current
  single-employee flow already does — no new modal/component for the multi-employee case.
- This is the same shape as `IDCardPrint`'s existing multi-employee behavior (one shared PDF for
  the whole selection — see Current State), just applied to contract reports instead of ID cards.

## Superseded implementation — what to remove/replace when building this

- `frontend/src/components/workforce/modals/BulkReportModal.tsx` (new file, ~24KB) — concurrent
  per-employee worker queue with a progress bar and a per-row Preview/Download results list for
  Last Contract Report, Labor Ministry Certification, and NSSF Form. This whole component's
  *design* is superseded for Last Contract Report per the Decision above — remove the >1-employee
  branch in `SelectedActionsDropdown.tsx` that opens it for Last Contract Report and replace with
  the merged-PDF call below. (Whether `BulkReportModal` continues to make sense for Labor Ministry
  Certification / NSSF Form is a separate open question — see Open Question 3, unchanged from
  before; the user's Decision above was specifically about the contract report they were just
  testing, not necessarily the other two.)
- `frontend/src/components/workforce/SelectedActionsDropdown.tsx` — currently wired (per that
  implementation's own summary) so >1 employee selected opens `BulkReportModal` for Last Contract
  Report. Needs rewiring to call the new merged-PDF endpoint (below) and open the existing
  `PdfViewerModal` with its one result, matching the single-employee code path's shape.
- Both files are uncommitted/untracked as of this writing — nothing to revert in git history, just
  edit them directly.

## Ask

Today "Last Contract Report" (Actions dropdown → Generate Report, first item, on the Employee
List's selected-employee banner) only works when exactly one employee is selected — selecting more
disables it with the tooltip "Select exactly one employee to generate this report." The ask is to
make it work directly when multiple employees are selected: generate each selected employee's own
contract report in one action, rather than requiring the user to select-one/generate/repeat N times.

Each employee's report is their own real legal document (not a shared roster like the ID Card
report) — see Current State below for why that distinction drives most of the open questions here.

## Current state — confirmed by reading the code

- `frontend/src/components/workforce/SelectedActionsDropdown.tsx`:
  - `singleEmployeeId` (line 33) is `null` whenever more than one employee is selected.
  - `lastContractReportDisabled` (line 76) is `true` whenever `!singleEmployeeId`.
  - `handleLastContractReport` (lines 84-111) is hard-wired to one employee/contract: calls
    `printMutation.mutateAsync({ employeeId: singleEmployeeId, contractId: latestContract.id,
    regenerate: true })` once, and sets one `pdfModalState` with one `url`/`filename`.
  - Job Certification for Labor Ministry and NSSF Form (lines 141-195) are gated identically
    (`!singleEmployeeId`, no `lastContractReportDisabled`-equivalent extra check) — same
    single-employee-only shape, same underlying reason (each is an individual employee's document).
  - The file's own header comment (lines 18-26) already documents the intended split: "Employee ID
    Card is bulk-capable... Last Contract Report, Job Certification for Labor Ministry, and NSSF
    Form are each an individual employee's document, so they're only enabled for exactly one."
- **Employee ID Card Report is not a model to copy** — it "handles" multiple employees by merging
  all of them into one shared roster PDF, not by producing N separate documents.
  `IDCardPrint` (`backend/internal/logic/workforce/employee_registry_reports.go:272-381`): 1
  employee → one centered card in one PDF (291-307); >1 employees → all employees' cards laid out
  3-per-row on **one shared HTML/PDF sheet** (308-353), still a single PDF returned by
  `uploadAndPresignReport`. That's the opposite of what this task wants (each employee's own
  document), so it's not reusable here.
- **Backend has no batch/bulk print endpoint of any kind.** `ContractPrint`
  (`backend/internal/logic/workforce/contract_print.go:39-162`) takes exactly one `employeeId` +
  one `contractId` per call — confirmed still true as of now. `printSingleEmployeeReport`
  (shared by Labor Ministry/NSSF, lines 486-578 of `employee_registry_reports.go`) is the same
  shape, one `employeeID` per call. No other Print-style function in
  `backend/internal/logic/workforce/` accepts a slice of employee/contract IDs except `IDCardPrint`'s
  merged-sheet approach above.
- **No zip/bulk-download pattern exists anywhere in this codebase.** The only `archive/zip` usage
  is `backend/utility/mailmerge/mailmerge.go` (lines 17, 43-95), and that's for reading/rewriting a
  `.odt`/`.docx` template's internal XML, unrelated to bundling output files. No frontend
  zip/JSZip dependency, no "download all" pattern, no sequential-multi-download helper anywhere in
  `frontend/src`.
- **`PdfViewerModal` (`frontend/src/components/ui/PdfViewerModal.tsx:19-29`) only shows one PDF at
  a time** — a single `url: string | null` prop, one `<iframe>`, one `handleDownload` for one
  `filename`. It has no concept of a list of documents; showing N results needs either a different
  component (a results list with per-row status/download) or a real redesign of this modal, not a
  drop-in reuse.
- **No async/background-job infrastructure exists in this backend at all** — no queue library, no
  worker pool, nothing. `ContractPrint`, `IDCardPrint`, and `printSingleEmployeeReport` all run
  synchronously inline within the HTTP handler: DB reads in `dbkit.Transaction`, then the slow
  LibreOffice `pdfconvert.ToPDF` subprocess + S3 upload run synchronously before the response
  returns. This matters for whichever design is chosen below — see Open Question 2.
- **No PDF-merge capability exists anywhere in this codebase either** (checked specifically for the
  merged-PDF Decision above) — `backend/go.mod` has no PDF library at all beyond what
  `utility/pdfconvert` needs (it shells out to a local LibreOffice/`soffice` binary for
  office-doc→PDF conversion — `binaryPath()`/`ToPDF()` in `utility/pdfconvert/pdfconvert.go:34,49`
  — there's no `pdfcpu`, `unipdf`, `pdftk`, `qpdf`, or similar merge/concat tool anywhere in
  `go.mod`, the `Dockerfile`, or `docker-compose.yml`). Producing one combined PDF for N employees
  needs one of two approaches — see the Suggested Approach below for which.

## Suggested approach (merged-PDF design, per the 2026-08-25 Decision above)

Two ways to actually produce the merged PDF; recommending the first:

**(a) Generate each employee's PDF via the existing per-contract logic, then concatenate the PDF
bytes into one file (recommended).** Reuse `contract_print.go`'s existing internal steps (resolve
template → `mailmerge.Merge` → `pdfconvert.ToPDF`) once per employee — the exact same per-employee
work `ContractPrint` already does today, just called N times inside one new handler instead of once
per HTTP request. Then concatenate the N resulting PDF byte buffers into a single PDF. This last
step is the actual new capability needed, since nothing in this repo can do it today — the
practical option is adding a small pure-Go PDF-merge dependency (e.g. `pdfcpu`, which merges
already-rendered PDF pages without needing LibreOffice/CGO, so it fits this project's existing
office-conversion pipeline without adding another subprocess dependency). Upload the merged bytes
once, return one presigned URL — same `ContractPrintRes`-shaped response the frontend already
knows how to consume, just backed by a new bulk endpoint (e.g.
`POST /employees/contracts/print-merged` taking `{employee_ids: string[]}`, resolving each
employee's latest contract server-side rather than requiring the frontend to fetch N contract
histories first).

**(b) Build one combined source document (repeat the template's content block N times, once per
employee, before a single conversion pass) — not recommended.** This is closer to how `IDCardPrint`
already works (build one shared HTML input, convert once), but contract report templates are
tenant-uploaded ODT/DOCX files merged via `mailmerge.Merge`'s XML-rewriting, not the ID card's
built-in HTML fallback — there's no existing "repeat this template N times with different
field-sets into one document" capability in `utility/mailmerge`, and building one would be a much
larger, more fragile change than (a)'s straightforward PDF-level concatenation.

Frontend: `SelectedActionsDropdown.tsx`'s `handleLastContractReport` gets an `if
(selectedEmployeeIds.length > 1)` branch that calls the new bulk-merged endpoint once and opens the
existing `pdfModalState`/`PdfViewerModal` with the one returned URL — no new modal component,
matching the single-employee code path almost exactly.

## Open questions — need answers before building

1. **Per-employee failure inside the merge.** If employee #2 of 3 has no contract history (or
   their contract type has no template resolved), does the whole merge fail, or does that employee
   get skipped (with or without a placeholder "no report available" page) while the other N-1 still
   merge successfully? Today's single-employee flow just errors out for that one employee; a merge
   needs an explicit policy since it affects N people's documents in one click.
2. **How many employees is "bulk" allowed to mean?** With no async job infra, each report is a real
   LibreOffice subprocess conversion (the same cost as today's single-employee flow, just N times
   in a row or with some concurrency). A 200-employee selection would mean 200 sequential slow
   conversions client-orchestrated — slow, and each is its own HTTP request so no single timeout,
   but still a long wait and 200 concurrent/sequential presigned-URL generations. Needs either: a
   selection-size cap with a friendly message ("select up to N employees for this report"), a
   concurrency limit (e.g. 3-5 in flight at once) with a visible progress count ("4 of 37 done"),
   or both. No number has been chosen yet.
3. **Scope: just "Last Contract Report", or also Labor Ministry Certification and NSSF Form?**
   The Decision above was specifically about Last Contract Report (what the user was just testing);
   Labor Ministry/NSSF share the same single-employee-only gate but are single-page certificates
   from `printSingleEmployeeReport`, not multi-page contract templates — merging those into one PDF
   per selection is the same PDF-concatenation approach as (a) above if wanted, but hasn't been
   asked for yet. `BulkReportModal.tsx`'s results-list still exists uncommitted and untouched for
   these two — leaving it as their current bulk behavior unless/until the user asks to unify.
4. **Audit-log / RBAC volume.** Every `ContractPrint` call already writes a PII/report-access audit
   log entry per the existing single-employee flow (unchanged by this task). Generating N of these
   in quick succession is likely fine but hasn't been explicitly considered — flagging in case
   there's an intended rate-limit or review-friction expectation for a legal/compliance document
   generated in bulk that doesn't apply to one-at-a-time use.
