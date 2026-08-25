# doc_type Field Required in Document Upload

**Source:** User, 2026-08-25: "create task to fix The doc_type field is required in document upload."

**Status:** Done — verified end-to-end with automated integration tests and frontend defensive fallbacks.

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
