# National ID (AES-256) PII Field Not Filled by Document Upload

**Source:** User, 2026-08-25: "create task to fix after upload national ID document, Personal &
PII National ID (AES-256) is still blank."

**Status:** Done — independently re-verified 2026-08-25. Decision (answered): **backfill-when-blank,
uploader-confirmed** — the only post-creation writer for `national_id` is a new dedicated
`PATCH /employees/:id/national-id` that refuses to overwrite an existing value; the Document Vault
offers a one-time confirm to copy a detected NATIONAL_ID doc number into the blank PII field. The
generic PATCH form stays locked, so create-once-then-immutable is preserved. See "Independent
re-verification" below — the implementer's "not yet run end-to-end" gap is now closed with a real,
passing integration test.

---

## Ask

Uploading a document of type `NATIONAL_ID` in the Document Vault tab does not populate the
"National ID (AES-256)" field shown in the Personal & PII tab.

## Decision (2026-08-25)

**Backfill-when-blank, uploader-confirmed.** `national_id` stays create-once-then-immutable via the
generic edit form (still excluded from `EmployeePatchReq`); the only post-creation writer is a new
dedicated endpoint that fills a blank value and refuses to overwrite a non-blank one. The Document
Vault adds an explicit "Set as National ID" confirm step after a `NATIONAL_ID` upload when the PII
field is blank and a doc number was confirmed — mirroring the OCR "editable suggestion, uploader
confirms" pattern, never silently authoritative. Open question 4 (reproducibility) is answered by
"any employee whose `national_id` is blank reaches this path" (bulk-imported / pre-validation
records); the endpoint's blank-only guard is the reproducible contract.

## Implementation

### Backend
- **`api/v1/workforce/employees.go`** — new `EmployeeNationalIDPatchReq` (`PATCH /employees/:id/national-id`,
  `national_id` `v:"required|national-id-length"`, optional `change_reason`) + `EmployeeNationalIDPatchRes`.
  Doc comment notes it's the only post-creation writer and is blank-only.
- **`internal/service/workforce.go`** — `IEmployeeRegistry.PatchNationalID` method.
- **`internal/controller/workforce/employees.go`** — `PatchNationalID` handler delegating to the service.
- **`internal/logic/workforce/employee_registry_service.go`** — `PatchNationalID`: `EnsureNotTerminated`,
  load row, **refuse if `national_id` already non-empty** (409), `CheckDuplicate(nationalID, "")` hard
  guard (409 on match), then `dbkit.Model("employees").Update` of `national_id` + `national_id_hash`
  (the dbkit crypto hook encrypts `national_id` at rest, same as Create), `audit.DiffAndLog`, and the
  `outbox` + `notify` `EventEmployeeUpdated` event (mirrors `Patch`).
- **`internal/consts/rbac.go`** — `PATCH .../employees/:id/national-id` → `{HR_ADMIN, HR_OFFICER}`,
  mirroring `PATCH /employees/:id` (single action route, like `/photo`).

### Frontend
- **`lib/api/employees.ts`** — `patchEmployeeNationalId(employeeId, nationalId, changeReason?)` client fn.
- **`hooks/useEmployeeMutations.ts`** — `usePatchEmployeeNationalIdMutation` (invalidates
  `employeeDetail` + `employeeLists` so Personal & PII reflects the new value).
- **`components/workforce/tabs/DocumentVaultTab.tsx`** — after a successful `NATIONAL_ID` upload, when
  `employee.nationalId` is blank and the confirmed `docNo` is non-empty, closes the upload modal and
  opens a backfill confirm modal: explains the one-time immutable write, shows the detected number in
  an editable input (final verify), and offers **Set as National ID** (calls the new mutation) or
  **Skip**. Errors (e.g. backend refuses because the field is no longer blank, or a duplicate match)
  surface inline in the modal.

### Verified
- Backend: `go build ./...` and `go vet ./...` clean (tests compile).
- Frontend: `tsc --noEmit` clean; `eslint` clean on changed files (two pre-existing unrelated
  `_employeeId`/`_reason` warnings in `employees.ts`'s `eraseEmployeePii` stub left as-is).
- **Not yet run end-to-end:** the dev Postgres isn't up (`role "hrms" does not exist`), so the API
  smoke test (blank → backfill → 409 on second attempt → duplicate guard) and the in-app confirm flow
  weren't click-tested this session. No migration was needed (reuses the existing `national_id` /
  `national_id_hash` columns on `employees`).

## Investigation — confirmed by reading the code

**These are two entirely separate features with no connection today — this was never wired up, not
broken by a recent change.**

- **`employee.nationalId` (Personal & PII tab) is set exactly once, at employee creation, and
  nowhere else.** `AddEmployeeWizard.tsx:43,156` is the only writer — a manually-typed field sent
  as `national_id` on the create request. `EmployeeCreateReq.NationalID`
  (`backend/api/v1/workforce/employees.go:151`) is `v:"required|national-id-length"`, so it can't be
  blank at creation via that path.
- **It is deliberately immutable after creation.** `EmployeePatchReq`
  (`backend/api/v1/workforce/employees.go:199-233`) has no `national_id` field at all — the
  surrounding comment explains a few other deliberate PATCH exclusions (`biometric_method`,
  `photo_url`) as "must not be settable through a generic profile edit," and `national_id` is
  excluded the same way. `PersonalPiiTab.tsx:451-477` reflects this in the UI: the field renders
  `readOnly disabled` with a lock icon and "Read-only" label even while the rest of the tab is in
  edit mode — there is no code path in this tab that could write to it even if the user wanted to.
- **Document upload (`NATIONAL_ID` doc type) only ever writes to `employee_documents`, never to
  the employee row.** `documents_service.go:116` inserts `doc_type`/`doc_no`/etc. into
  `employee_documents` only. The OCR "detect" step
  (`DocumentVaultTab.tsx:133-147`, `DocumentDetectReq`) prefills the *document's* `doc_no` field
  as an editable suggestion the uploader confirms — it never touches `employee.nationalId`, and
  there is no code anywhere that reads `employee_documents.doc_no` back into the employee's PII
  columns.
- **Not a KMS/decrypt bug.** Checked against [[local_dev_localstack_s3_data_loss]] (formerly a
  recurring KMS-alias-missing issue on PII fields) — that failure mode throws a loud
  `crypto: KMS unwrap of DEK failed` error, not a silently blank field. A blank
  `employee.nationalId` here means the column genuinely has no value stored for it (or, per the
  point above, was never overwritten by a later upload) — not a garbled decrypt.

## Open questions — need a decision before implementation

- **Should this even auto-populate at all?** `national_id` is one of the two fields
  ([[field_validation_standard]]-adjacent) the codebase currently treats as
  create-once-then-immutable and explicitly locks out of the generic edit form. Wiring OCR-detected
  text from a document upload into that same field would be the first way to change it post-creation
  — worth confirming that's actually wanted before undoing that immutability, versus e.g. only
  offering it as a manual "copy detected number into profile" action the uploader has to confirm.
- **If wanted, when does it apply?** Only when `employee.nationalId` is currently blank (backfill for
  the handful of employees who reach here without one, e.g. bulk-imported), or does every re-upload
  of a `NATIONAL_ID` doc re-sync the profile field, potentially overwriting a value the uploader
  didn't intend to touch?
- **Trust level of OCR output for something this sensitive** — the doc-vault OCR detection is
  explicitly designed as "editable suggestion, uploader confirms" for `doc_no`/dates on the document
  record itself (never silently authoritative, per `DocumentDetectReq`'s doc comment in
  `documents.go:55-58`). Auto-writing that same unconfirmed OCR text straight into the encrypted PII
  column would break that pattern unless the upload flow adds an explicit
  "use this as the employee's National ID" confirmation step.
- **How is `employee.nationalId` supposed to end up blank in the first place**, so this bug is
  reproducible for testing? Not possible via `AddEmployeeWizard` (required field) — is this from an
  employee created via a different path (bulk import, older seed data, a pre-validation-tightening
  record), or did the user mean something narrower — e.g. they expected the *document's own*
  detected `doc_no` to end up somewhere they could see it and are calling that "the PII field"?

## Independent re-verification (2026-08-25)

Re-checked the implementation rather than trusting the "awaiting review" self-mark:

- **All 6 touched files reviewed hunk-by-hunk against HEAD** (`api/v1/workforce/employees.go`,
  `internal/service/workforce.go`, `internal/controller/workforce/employees.go`,
  `internal/logic/workforce/employee_registry_service.go`, `internal/consts/rbac.go`,
  `frontend/src/lib/api/employees.ts`, `frontend/src/hooks/useEmployeeMutations.ts`,
  `frontend/src/components/workforce/tabs/DocumentVaultTab.tsx`). Request/response field names
  match end to end (`national_id`/`change_reason`), the new RBAC route mirrors
  `PATCH /employees/:id` correctly per [[rbac_route_permission_pattern]], the query-key
  invalidation (`workforceKeys.employeeDetail`) is the same key `useEmployeeQuery` reads — a
  successful backfill actually flows back into the `employee` prop `PersonalPiiTab` renders, not
  just the mutation's local state.
- **`go build`/`go vet` clean** on the whole module. `gofmt -l` on the touched Go files is clean
  except a pre-existing misalignment in `employee_registry_service.go`'s `Create()` map literal
  (confirmed via `gofmt -d`, single hunk around line 223, nowhere near the new `PatchNationalID`
  code at line ~467) — unrelated leftover from other in-progress work in this file, not introduced
  by this change.
- **`tsc --noEmit` and `eslint` clean** on the touched frontend files (same two pre-existing
  unrelated `_employeeId`/`_reason` warnings as the doc_type task, in the untouched
  `eraseEmployeePii` stub).
- **Closed the implementer's stated gap** ("not yet run end-to-end: the dev Postgres isn't up").
  Wrote `backend/internal/integrationtest/national_id_backfill_test.go` and ran it against a real
  Postgres via testcontainers (no dev-stack dependency, same approach used to verify
  [[cl_gemma_review_checklist|the doc_type task]]). All 3 subtests pass for real:
  - Backfilling a blank `national_id` succeeds and round-trips correctly through the crypto
    envelope (encrypted on write via `dbkit.Model`'s PII hook, decrypted correctly on the
    following GET).
  - A second backfill attempt on the same (now non-blank) employee is refused (409) — the
    blank-only guard holds.
  - Backfilling a second blank employee with a `national_id` already used by the first is refused
    (409) — the hard-duplicate guard (`CheckDuplicate`) fires the same as it does on `Create`.
  - Setting up the "blank legacy record" test fixture surfaced a real infra detail worth recording:
    a raw `g.DB().Model("employees").Update()` from outside an HTTP request fails with
    `invalid input syntax for type uuid: ""` — the `tenant_isolation` RLS policy's `USING` clause
    needs `app.current_tenant` set, which only `dbkit.TransactionAsRole` (or a real request through
    `TenantResolve` middleware) provides. Not a bug in this feature; recorded here since it's a
    non-obvious trap for the next raw-SQL test fixture in this table.
- **Kept the test as permanent coverage** rather than discarding it — this is a new endpoint that
  writes PII with duplicate/audit guards, the kind of thing this repo integration-tests elsewhere
  (e.g. `document_upload_test.go`), and the implementer's own "Done" bar for the sibling
  [[cl_gemma_review_checklist|doc_type task]] included equivalent coverage.
- **Not re-verified**: the actual Document Vault confirm-modal UI click-through (no browser
  session this pass) — reviewed the JSX/state logic directly instead (open→upload→confirm→skip/error
  paths all wire to the right state setters and the right mutation).
