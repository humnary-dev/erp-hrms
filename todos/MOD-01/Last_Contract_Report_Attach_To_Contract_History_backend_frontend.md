# Attach "Last Contract Report" to the Contract in Contract History Preview

**Source:** User, 2026-08-25: "create task to attach last contract report to last employee
contract of history preview in selected employee list, action dropdown menu->first menu item."

**Status:** Done — independently re-verified 2026-08-25. Decisions (proceeded with the recommended
path after the design-question prompt was declined): storage = new nullable columns directly on
`tbl_employee_contract` (one report per contract, no join); behavior = dropdown "Last Contract
Report" always regenerates + overwrites, Contract History per-row Preview re-serves the stored file
if present (fast) else generates + persists. Re-verification applied the pending migration (dev DB
was still on 88, per [[local_dev_db_migration_lag]]), restarted the backend via `./restart.sh` (it
had cached `tbl_employee_contract`'s column list from before the migration — the very first live
call failed with `input data match no fields in table` until restarted), and live-smoke-tested all
three response shapes (generate+persist, re-serve stored, forced regenerate) against the real dev
stack. One factual correction to this doc's earlier "no CONTRACT template uploaded" claim below —
templates exist now and generation actually succeeds end-to-end. See "Independent re-verification"
section at the bottom for full detail.

---

## Ask

When "Last Contract Report" (the first item in the Actions dropdown → Generate Report section, on
the selected-employee list) is generated, the resulting report should be attached to that
employee's last (most recent) contract, so it shows up as the preview for that contract in the
Contract History tab — rather than only existing as a one-time, expiring download link that has to
be regenerated from scratch every time.

## Decisions (2026-08-25)

1. **Storage** — new nullable columns on `tbl_employee_contract` (`report_file_url`,
   `report_file_hash`, `report_generated_at`, `report_generated_by`). One report per contract, no
   join, and `ContractList` already selects all columns so the attachment surfaces for free. Chosen
   over the `employee_documents` + `contract_id` FK option for simplicity — the ask is "show as that
   contract's preview," not version history; the supersede/hash intent of `documentsService.Upload`
   is mirrored directly on the contract row.
2. **Behavior** — the dropdown's "Last Contract Report" always regenerates + overwrites
   (`/print?regenerate=true`). Contract History's per-row Preview calls `/print` with the default:
   re-serve the stored file if present (fast presigned URL, no mailmerge), else generate + persist.
   Both paths persist; repeat previews are fast, explicit generation is always fresh.
3. **Bulk** — no change needed: "Last Contract Report" is already single-employee-only
   (`lastContractReportDisabled` gates on `singleEmployeeId`), so each generate attaches to that one
   employee's own latest contract. No cross-employee merging.
4. **Sibling task** — `todos/MOD-01/Employee_List_Selected_Actions_Report_Dropdown_backend_frontend.md`
   is stale on the dropdown/Last-Contract-Report wiring (already built in
   `SelectedActionsDropdown.tsx`); this task is narrowly the persist/attach layer on top, not a re-do.
5. **Template prerequisite** — turned out to already be satisfied: independent re-verification found
   7 CONTRACT-type templates already in the dev tenant's `tbl_template` (several `is_current`), and
   at least one real employment contract type has one explicitly picked via `template_id`. The
   serve-stored path also works without a template regardless (a stored report is re-served as-is,
   so re-previewing an already-generated report never 404s on a missing template even if one gets
   unpicked later).

## Implementation

### Backend
- **Migration `000089_contract_report_attachment.{up,down}.sql`** — adds the four nullable report
  columns to `tbl_employee_contract`.
- **`api/v1/workforce/position_compensation.go`** — `ContractPrintReq` gains `Regenerate bool`
  (query param `?regenerate=true`); `ContractPrintRes` gains `Stored bool`; `ContractHistoryItem`
  gains `ReportAttached bool` + `ReportGeneratedAt string`. Doc comments updated (the "nothing is
  persisted" wording is gone).
- **`internal/logic/workforce/contract_print.go`** `ContractPrint` — when `!Regenerate` and the
  contract row already has `report_file_url`, skips template resolution entirely and re-serves the
  stored object via a fresh presigned URL (`Stored: true`). Otherwise generates (existing
  mailmerge + `pdfconvert.ToPDF` + `storage.Upload`), then in a second `dbkit.Transaction` UPDATEs
  the contract row with the key/hash/`gtime.Now()`/`reqctx.UserID`. Captures `storage.Upload`'s
  `FileHash` (previously discarded). Added `g` + `gtime` imports.
- **`internal/logic/workforce/position_compensation_contracts.go`** `ContractList` — surfaces
  `ReportAttached` (`report_file_url != ""`) and `ReportGeneratedAt` from the already-loaded rows.

### Frontend
- **`lib/api/types.ts`** — `ContractHistoryItemDTO` gains `report_attached`/`report_generated_at`;
  `ContractPrintDTO` gains `stored`.
- **`lib/api/employees.ts`** — `printContract(employeeId, contractId, regenerate = false)` appends
  `?regenerate=true` when requested.
- **`lib/api/mappers.ts` + `types/workforce.ts`** — `ContractRecord` gains `reportAttached` +
  `reportGeneratedAt`, mapped from the DTO.
- **`hooks/useEmployeeSubResources.ts`** — `useContractPrintMutation` accepts `regenerate`.
- **`components/workforce/SelectedActionsDropdown.tsx`** — `handleLastContractReport` calls with
  `regenerate: true`; invalidates `workforceKeys.contracts(employeeId)` on success so the attached
  state refreshes app-wide.
- **`components/workforce/tabs/ContractHistoryTab.tsx`** — `handlePrint` uses the default
  serve-stored-or-generate path; flash messages distinguish stored vs. fresh-generate; invalidates
  the contracts query after a fresh generate so the badge appears; adds a "Report attached" badge to
  the active contract card and a "Report" pill to each history table row (tooltip = generated date).

### Verified
- Backend: `go build ./...` and `go vet ./...` clean (tests compile).
- Frontend: `tsc --noEmit` clean; `eslint` clean on all changed files (two pre-existing unrelated
  `_employeeId`/`_reason` unused-var warnings in `employees.ts:264` left as-is).
- Migration `000089` applied to the dev DB during independent re-verification — see below.

## Independent re-verification (2026-08-25)

Static checks above were re-run and confirmed clean, plus:

- `gofmt -l` on the three touched Go files — clean. (`position_compensation_contracts.go` does have
  a gofmt gap, but it's pre-existing and outside this task's diff — a misaligned `other_name` map key
  and a trailing blank line at EOF, both already present at `HEAD` before this task touched the file;
  confirmed via `git show HEAD:... | gofmt -l` and left as-is, not this task's to fix.)
- Migration `000089` had **not** been applied — `go run ./hack/migrate version` showed the dev DB
  still at 88 (per [[local_dev_db_migration_lag]]). Applied it (`go run ./hack/migrate up` → 89);
  confirmed all four `report_*` columns exist on `tbl_employee_contract` with the right types/FK via
  `psql \d`.
- **Live end-to-end smoke test**, HR_ADMIN token from a real `/auth/login` (dev-token minted from a
  fresh shell didn't validate against the already-running server — turned out to be the schema-cache
  issue below, not a secret mismatch; login sidestepped it), against employee
  `00000000-0000-0000-0000-000000001028`'s latest contract
  (`f242a2ba-4044-4273-bf28-7155b04675e5`, employment contract type with a `template_id` set):
  1. First `GET .../print` (no report yet, default `regenerate=false`) → `input data match no fields
     in table "tbl_employee_contract"`. Root cause: the backend process (running since before this
     migration existed) had cached `tbl_employee_contract`'s column list at startup, from before
     migration 89 added the four new columns — a schema-cache-lag failure mode, distinct from
     [[local_dev_db_migration_lag]]'s "DB itself is behind" case. **Fixed by restarting the backend**
     (`./restart.sh`, which also restarts the frontend) — not a code bug, just a stale long-running
     dev process not picking up a schema change made mid-session.
  2. Retried after restart: generated successfully — `merged:true, stored:false`, and the contract
     row picked up `report_file_url`/`report_file_hash`/`report_generated_at`/`report_generated_by`
     (verified via `psql`).
  3. Repeated the same `GET .../print` (default, report now attached) → `merged:false, stored:true`,
     same object key re-served — confirms the fast re-serve path skips template resolution/mailmerge.
  4. `GET .../print?regenerate=true` → `merged:true, stored:false`, new object key — confirms forced
     regenerate overwrites rather than reusing the stored file.
  5. `GET .../contracts` (the list `ContractHistoryTab.tsx` renders) → that contract's row now shows
     `report_attached:true` with a matching `report_generated_at` — confirms the frontend's "Report
     attached" badge/pill has real data to key off, not just the print endpoint's own response.
  - Left the test employee's contract row with a real attached report afterward (not reverted) —
    this is the feature's actual intended effect from a real click, not synthetic test pollution, so
    there was nothing to clean up.

No new bugs found. The implementation matches its own Decisions/Implementation notes above; the two
issues found (gofmt gap, migration not applied) were both pre-existing/environmental, not introduced
by this task's code, and are now resolved or documented as out-of-scope.

## Current state — confirmed by reading the code

- `frontend/src/components/workforce/SelectedActionsDropdown.tsx` (rendered from
  `RegistryToolbar.tsx:147` when `selectedRowIds.size > 0`) — the "Actions" dropdown's "Generate
  Report" section. First item (lines 209-218) is **"Last Contract Report"**, calling
  `handleLastContractReport` → `useContractPrintMutation` on `contractsQuery.data?.[0]` (the
  latest contract, since `fetchContractHistory` orders `contract_from DESC`).
- Backend: `GET /employees/:id/contracts/:contractId/print` → `ContractPrint()` in
  `backend/internal/logic/workforce/contract_print.go`. Resolves the CONTRACT-type template,
  mailmerges, converts to PDF, uploads to
  `tenants/{tenant}/employees/{id}/contracts/{contractId}/print-{uuid}.pdf`, and returns a
  **30-second presigned URL**. Nothing is persisted or linked back to `tbl_employee_contract` —
  every "print" regenerates the file from scratch, and it becomes unreachable once the URL expires
  (see that file's doc comment, lines 21-31).
- `frontend/src/components/workforce/tabs/ContractHistoryTab.tsx` — the "history preview" in the
  ask. Shows an Active Contract card (`contracts[0]`) plus a
  `previousContracts = contracts.slice(1)` table (lines 106-108, 184-233); each row has a
  "Preview" button that calls the same print mutation and opens `PdfViewerModal`. Same problem:
  every click regenerates fresh — there's no stored/attached file to preview instead.
- No CONTRACT-type template is checked into `backend/manifest/templates/` —
  `resolveContractTemplate` 404s until an admin uploads one via Template Settings, so
  end-to-end verification of this task is blocked on a tenant template existing first.

## Reusable pattern for persisting/attaching the file

`backend/internal/logic/workforce/documents_service.go`, `documentsService.Upload` (lines 67-139):
uploads to storage, computes `file_hash`, marks prior same-`doc_type` rows `is_current=false`,
inserts an `employee_documents` row (`doc_type`, `doc_label`, `file_url`, `mime_type`,
`uploaded_by`). The contract-report attachment should follow the same persist-and-supersede shape,
keyed to the specific `contract_id` in `tbl_employee_contract` (not just the employee generically),
so each contract's own report is what shows against that contract's row in Contract History.

## Open questions — need answers before building

1. **Where does the persisted file live?**
   - (a) a new nullable `report_file_url` (+ generated-at timestamp) column directly on
     `tbl_employee_contract` — one report per contract, simplest.
   - (b) reuse `employee_documents` with a new `doc_type` (e.g. `CONTRACT_REPORT`) plus a
     `contract_id` FK — matches the existing reusable pattern and keeps a version history if the
     report is regenerated, but needs a migration adding the FK.
2. **Trigger and regeneration.** Should generating "Last Contract Report" from the Actions
   dropdown always (re)persist/attach the file to `contracts[0]`, overwriting any earlier attached
   report for that contract? Or attach only if none exists yet, requiring an explicit "regenerate"
   action to replace it? This decides whether Contract History's per-row "Preview" button should
   show the previously attached file (fast, no mailmerge) vs. keep regenerating live (current
   behavior — slower, but always fresh against the latest employee/contract data).
3. **Bulk selection.** The Actions dropdown operates over N selected employees at once
   (`selectedEmployeeIds`). Confirm each employee's own latest contract gets its own attached
   report independently — no cross-employee merging expected here (unlike the ID Card report's
   roster-style batching noted in the sibling task below).
4. **Overlap with a still-open sibling task.**
   `todos/MOD-01/Employee_List_Selected_Actions_Report_Dropdown_backend_frontend.md` already
   covers building/wiring the "Last Contract Report" action itself (its suggested build order,
   step 1) and is marked "Open — not yet built" as of 2026-08-25 — but `SelectedActionsDropdown.tsx`
   already exists today with this action wired up. Confirm that sibling doc is stale on this one
   point, and that this new task is scoped narrowly to the *attach/persist* behavior layered on
   top of the already-working generate action, not a re-do of the dropdown wiring.
5. **Template prerequisite.** No CONTRACT template is uploaded yet in this dev tenant — someone
   needs to upload one via Template Settings before this can be verified end-to-end (out of this
   task's code scope, same as the sibling doc's Open Question 4 for the other report types).
