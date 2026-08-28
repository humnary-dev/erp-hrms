# Contract Renewal — Pre-generate PDF on Renew, Reuse Stored PDF in Batch Merge

**Source:** User, 2026-08-27: discussed batch-printing ~200-1000 renewed FDC contracts for a garment
factory; a prior conversation flagged that merging many contracts synchronously risks a request
timeout. User then asked directly: when a contract is renewed, can the contract file be generated
and stored then, so a later "merge" request just reuses the stored files instead of regenerating
everything at merge time? Answer: yes, and it exposes a real gap in the current batch code (below).
User asked to create this task, implement it, and review it before closing.

**Status:** Done — implemented and verified 2026-08-27.

**Verification note:** `go build ./...` and `go vet ./...` clean. Existing
`TestContractBatchRenew_BridgeWindowGetsAFiniteEndDate` and
`TestContractBatchRenew_FloorsBasicWageAtTargetContractTypeDefault` still pass unchanged (the new
post-commit pre-generate loop no-ops safely via a logged warning when no print template is
configured, matching these tests' fixtures). New regression test
`TestContractsPrintMerged_ReusesStoredReport`
(`internal/integrationtest/contracts_print_merged_test.go`) added and passing — it seeds a contract
with a stored report but **no print template configured**, so success is only possible if the
cache path is genuinely used (a fallback to regeneration would 404 on the missing template).
**Confirmed this test fails against the pre-fix code**: temporarily disabled the cache-check branch
in `contract_print.go`, reran — failed with the expected "no configured templates" error — then
restored the fix and reran clean.

**Known verification gap:** could not exercise real end-to-end PDF generation (LibreOffice-backed
`generateContractPdfForContract`/`ContractBatchRenew`'s new pre-generate call actually producing a
PDF) — `soffice`/`libreoffice` is not installed in this environment, and the repo's own
`backend/Dockerfile` does not install it either, so this path is currently unverified by any
automated test in this repo, before or after this change. The cache-reuse fix itself is verified
independently of that (see above), but "pre-generation at renewal time succeeds and produces a
usable PDF" is not.

---

## Current state — confirmed by reading the code

- `ContractPrint` (`backend/internal/logic/workforce/contract_print.go:144-189`) already has a
  cache: it checks `tbl_employee_contract.report_file_url` and, if set and `req.Regenerate` is
  false, just presigns the existing stored object — no mail-merge, no LibreOffice call
  (`:170-176`).
- `generateContractPdfForContract` (`contract_print.go:27-130`) itself has **no cache check** — it
  unconditionally downloads the template, mail-merges, converts via LibreOffice
  (`utility/pdfconvert.ToPDF`), uploads, and overwrites `report_file_url`.
- `ContractsPrintMerged` (`contract_print.go:194-260`), the batch/merge endpoint, calls
  `generateContractPdfForContract` directly for every employee (`:226`) — **bypassing** the cache
  `ContractPrint` uses. So today, merging N contracts always means N fresh LibreOffice conversions
  in one synchronous request, even for contracts already printed before. This is the actual
  mechanism behind the timeout risk at scale (~1000 employees).
- `ContractBatchRenew` (`internal/logic/workforce/position_compensation_evaluations.go:519-634`)
  inserts renewed `tbl_employee_contract` rows in a DB transaction loop but never generates a PDF —
  `report_file_url` is null on every freshly renewed contract until someone individually prints it.

## Plan

1. **Pre-generate at renewal time.** In `ContractBatchRenew`, after each renewed contract row is
   inserted (`position_compensation_evaluations.go:562` area, once the new contract's ID is known),
   call `generateContractPdfForContract(ctx, employeeID, newContractID)` so the PDF exists in
   storage immediately, spread one-at-a-time across the renewal action rather than batched later.
   A failure to generate the PDF must not roll back or fail the renewal itself (the contract record
   is what matters legally; the PDF can be regenerated on demand via `ContractPrint`'s existing
   `Regenerate` path) — log/skip and continue.
2. **Make the batch merge reuse the cache.** In `ContractsPrintMerged`, before calling
   `generateContractPdfForContract` per employee (`:226`), check the resolved contract row's
   `report_file_url`. If set, `storage.Download` the stored object directly (mirrors `ContractPrint`
   lines 170-176) instead of regenerating. Only fall back to `generateContractPdfForContract` when
   no stored file exists yet.
3. Keep `generateContractPdfForContract` itself unchanged (still always regenerates when called) —
   the cache check belongs in each caller, same as `ContractPrint` already does it, to avoid
   changing behavior for callers that intentionally want a fresh regenerate.
4. Add a regression test in `internal/integrationtest/` covering: (a) a contract with a
   pre-existing `report_file_url` is *not* re-converted (no LibreOffice call needed — assert via a
   byte-identical stored object, or a counter/mock if the test harness allows it) when merged; (b) a
   contract with no stored PDF still gets generated inline as a fallback; (c) `ContractBatchRenew`
   leaves `report_file_url` populated on the newly renewed row.
5. No frontend changes expected — this is a server-side change to existing endpoints; response
   shapes are unchanged.

## Open questions to resolve during implementation

- Should PDF pre-generation failures in `ContractBatchRenew` be surfaced to the caller (e.g. a
  count in the response) or purely logged? Leaning toward logged-only + audit trail, consistent
  with how the rest of `ContractBatchRenew` already treats the PDF as a secondary artifact — flag
  as an open question rather than assuming.
- `ContractWorkerDecision` (the ESS accept-offer renewal path, referenced in
  [[Renew_Contract_Basic_Wage_Floor_At_Contract_Type_Default_backend]]-era work) also creates
  renewal rows — decide whether it should get the same pre-generate call for consistency, or
  whether that's out of scope for this task.
