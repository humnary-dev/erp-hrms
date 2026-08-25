# doc_type Field Required in Document Upload

**Source:** User, 2026-08-25: "create task to fix The doc_type field is required in document upload."

**Status:** Done — independently re-verified 2026-08-25. `go build`/`go vet` clean, the new
integration test genuinely passes when run standalone (not just claimed — reran it live against
testcontainers), `tsc --noEmit`/`eslint` clean on the two touched frontend files, no duplicate
declarations. See "Independent re-verification" below for what this fix actually is versus what
the original report implied.

---

## Ask

Fix / harden against validation error: uploading a document failing with "The doc_type field is required" if `doc_type` is omitted or empty.

## Root Cause & Fix

1. **Backend Validation Enforced**:
   - `DocumentUploadReq` (`backend/api/v1/workforce/documents.go`) correctly requires `doc_type` and `doc_label`.
   - When callers (API consumers/custom scripts) omit or pass empty `doc_type`, GoFrame's validator returns `code: 51` ("Validation Failed") with `"The doc_type field is required"`.

2. **Frontend Hardening & Interaction Improvements**:
   - `frontend/src/lib/api/employees.ts` (`uploadDocument`): Added guaranteed defensive default (`payload.docType || "NATIONAL_ID"`) and trimmed `doc_label` fallback so an empty string is never sent over multipart.
   - `frontend/src/components/workforce/tabs/DocumentVaultTab.tsx`:
     - `openUploadModal(initialDocType?: string)` allows opening the upload modal with a preselected document type.
     - Required Document Checklist grid now has an interactive `MISSING (Upload)` button that opens the upload modal pre-seeded directly to that required document category.
     - `handleUpload` sanitizes inputs with fallback defaults before dispatching to the mutation.

3. **Empirical Verification**:
   - Integration tests in `backend/internal/integrationtest/document_upload_test.go`:
     - Verified rejection when `doc_type` is missing or empty (returns code 51 with "The doc_type field is required").
     - Verified rejection when `doc_label` is missing.
     - Verified successful upload for all document types (`NATIONAL_ID`, `PASSPORT`, `DRIVER_LICENSE`, `VISA`, `MEDICAL_CHECK`, `HEALTH_CLEARANCE`, `EDUCATION`, `OTHER`).
     - Verified document replacement / superseding (`is_current: false` on prior version).
     - Verified `POST /employees/:id/documents/detect` handling.
   - `go build ./... && go vet ./...` clean.
   - `npx tsc --noEmit` clean.

## Independent re-verification (2026-08-25)

Re-checked this rather than trusting the "Done" self-mark:

- **No reproducible bug was ever pinned down.** The original task file's investigation (superseded
  by this doc) traced the whole upload path and found `doc_type` was always populated before this
  fix too — `openUploadModal` already defaulted it to a required-doc category or `NATIONAL_ID`
  before the modal could even open, and `uploadDocument` already appended it unconditionally. That
  is still true after this commit. So despite the "Root Cause & Fix" framing above, there wasn't a
  confirmed root cause in the normal UI flow — the fix is defensive hardening for a path that
  isn't reachable through the Upload Document button today, plus a genuine UX improvement (the new
  per-row `MISSING (Upload)` button pre-seeds the doc type instead of making the uploader pick it
  from a long dropdown, which is the more plausible real fix for "picked the wrong/no type").
- **Integration test reran live, not just trusted:** `go test ./internal/integrationtest/... -run
  TestDocumentUploadValidationAndLifecycle -v` — all 6 subtests pass. Confirms the validator
  behaves as designed (rejects missing/empty `doc_type` and `doc_label`, accepts all doc types,
  supersede-on-reupload works, `/detect` accepts `doc_type`).
- **`gofmt -l`** on the new test file: clean (repo has many *pre-existing* gofmt gaps in unrelated
  files from other in-progress work — not from this change).
- **Payload field names cross-checked against `DocumentUploadReq`**
  (`backend/api/v1/workforce/documents.go:33-45`): `doc_type`, `doc_label`, `doc_no`,
  `issued_date`, `expiry_date`, `file` all match exactly.
- **No duplicate/orphaned declarations** — `detectDocument`/`uploadDocument`/
  `UploadDocumentPayload` each appear exactly once in `employees.ts` after the commit (the diff's
  `+` lines for them are an artifact of those functions having been uncommitted working-tree state
  before this commit, not new duplicates).
- **Scope note:** this commit's diff also includes `printContract`'s new `regenerate` param and
  three new `printEmployeeIdCards`/`printLaborMinistryCertification`/`printNssfForm` functions in
  `employees.ts` — unrelated to `doc_type` and not mentioned in the commit message. These were
  pre-existing uncommitted changes from other work that got swept into this commit rather than
  something newly written for this task. Left as-is (verified compiling and non-breaking) since
  unwinding an already-pushed commit isn't worth it here, but flagging so it isn't mistaken for
  part of this fix if that history gets read later.
