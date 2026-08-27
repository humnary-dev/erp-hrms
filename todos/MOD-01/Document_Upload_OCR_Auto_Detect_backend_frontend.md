# Document Upload — Auto-Detect Document No / Issued Date / Expiry Date

**Source:** User, 2026-08-25: "create task to upload document and detect document no, issued date,
and expired." Task file only — no code changed yet.

**Status:** Done — reviewed and independently re-verified 2026-08-25. `go build`/`go vet`/`gofmt`
clean, `tsc --noEmit` clean, `go test ./utility/ocr/...` passes (now 6 cases, one added this pass).
Tesseract 5.5.3 + poppler `pdftoppm` are installed on this box (`eng` only, no Khmer pack — known
gap, unchanged). Migration 000088 confirmed applied (`schema_migrations` head=88) and
`employee_documents.doc_no varchar(80)` confirmed via `\d`. Backend + frontend restarted via
`./restart.sh`, `/healthz` returned 200.

**Live HTTP smoke test performed** against a synthetic ID-card PNG (generated with Pillow, text
"ID No: 123456789 / Issued Date: 15 Mar 2022 / Expiry Date: 15 Mar 2032", confirmed via raw
`tesseract` CLI that OCR read the text correctly): `POST .../documents/detect` with an HR_OFFICER
dev token → 200 with all three fields detected at 0.8 confidence; RBAC confirmed 403 for SUPERVISOR
and EMPLOYEE roles; one `DOCUMENT_ACCESS` row landed in `employee_audit_log` per detect call.
Followed up with `POST .../documents` (upload with the confirmed values) → 200, `doc_no` stored, and
`GET .../documents` (list) → returns `doc_no`/`issued_date`/`expiry_date` correctly. Test document
row deleted from the dev DB afterward (synthetic data, not left in place).

**Bug found and fixed during this verification pass** (not present in the original "what shipped" —
see "Fixed during verification" below): the label-proximity date detector never actually detected
textual-month dates ("15 Mar 2022" style) end-to-end, only numeric dates (DD/MM/YYYY etc.) worked.
Two separate defects in `utility/ocr/detect.go`, both fixed and covered by new tests.

---

## Decisions made with the user (2026-08-25)

- **Engine:** self-hosted Tesseract via `os/exec`, mirroring `utility/pdfconvert`'s LibreOffice
  pattern (env override `OCR_TESSERACT_BIN` + `exec.LookPath`, no PII egress, optional runtime dep).
- **Scope:** standard ID docs only — `NATIONAL_ID`, `ID_PROOF` (plus reserved `PASSPORT`/
  `WORK_PERMIT`/`NSSF_CARD` for when those doc_types land). `ocr.SupportedDocTypes()` centralizes the
  set; non-ID types skip the subprocess entirely.
- **Timing:** synchronous — detect runs in the request, returns in the same response.
- **Trust:** always-editable suggestion, never authoritative. Two-step design: `POST .../documents/
  detect` inspects the file and returns suggestions (stores nothing); the uploader confirms/edits;
  `POST .../documents` stores the final values. The existing human `Verify` gate is unchanged.

---

## Ask

When a user uploads an employee document (ID card, passport, work permit, NSSF card, etc.), the
system should automatically detect and prefill the document number, issued date, and expiry date
from the uploaded file, instead of requiring the uploader to type all three by hand.

## Investigation — confirmed by reading the code

### The upload flow already exists, but every field is manual entry

- Schema: `backend/manifest/sql/migrations/000007_employee_documents.up.sql:5-27` —
  `employee_documents` table has `doc_type`, `doc_label`, `file_url`, `file_hash`, `mime_type`,
  `expiry_date`, `is_verified`, `uploaded_at/by`, `is_current`, `tenant_id`. `issued_date DATE` was
  added later, nullable, via `000050_employee_documents_issued_date.up.sql:5`.
- **There is no `doc_no` / document-number column at all** — it has never been captured anywhere in
  this table.
- API: `backend/api/v1/workforce/documents.go:32-40` — `DocumentUploadReq` takes `DocType`,
  `DocLabel`, `IssuedDate` (`v:"required|date"`), `ExpiryDate` (`v:"required|date"`), `File`
  (multipart). Both dates are caller-supplied and required today; there's no document-number field
  to add validation to yet.
- Logic: `backend/internal/logic/workforce/documents_service.go` — `Upload` (~line 62) calls
  `storage.Upload` (line 77, `backend/utility/storage/s3.go`, MinIO-backed, SHA-256 hash, SSE) and
  writes the row as-is. No inspection of the file content happens anywhere in this path.
- Frontend: `frontend/src/components/workforce/tabs/DocumentVaultTab.tsx` — checklist/upload UI
  keyed by contract code (`REQUIRED_DOCS_BY_CONTRACT_CODE`), status per doc category. Upload form
  currently expects the user to type issued/expiry dates manually; no auto-detect UI exists.
- Doc-type values are plain string literals scattered across logic/frontend (`ID_PROOF`,
  `NATIONAL_ID`, `ADDRESS_PROOF`, `EDUCATION`, `MEDICAL_FIT`, `BANK_PROOF`, `RELIEVING_LETTER`,
  `AGENCY_AGREEMENT`, `DISCIPLINARY_SCAN`, `HEALTH_CLEARANCE`, `CONTRACT`, ...) — no single enum in
  `backend/internal/consts`. Not required for this task, but worth knowing before adding a doc-type
  ↔ extraction-template mapping (see Plan).

### No OCR / text-extraction capability exists anywhere in the repo

Grepped `ocr|tesseract|textract|vision|extract` across `backend/` — only unrelated hits (KMS,
password hashing, mailmerge test, generic word "extract" in `employee_registry_service.go`). This
is a **net-new capability**, not a wire-up of something half-built.

## Plan (draft — needs decisions below before implementation starts)

1. **Schema**: add `doc_no VARCHAR(80)` (nullable) to `employee_documents` via a new migration
   (`000051_...` or next free number — check current head first). Keep `issued_date`/`expiry_date`
   as-is.
2. **Extraction step**: on upload, before/alongside writing the row, run the file through an
   extraction engine to detect doc number, issued date, expiry date. Needs a provider decision
   (see Open Questions) — likely a synchronous call in `documents_service.go` `Upload`, returning
   detected values so the frontend can show them as *suggested/prefilled and user-editable*, not
   silently authoritative.
3. **API**: `DocumentUploadReq` gains an optional `DocNo` field; `DocumentUploadRes` (or a new
   `DocumentDetectRes`) returns the detected `doc_no` / `issued_date` / `expiry_date` plus a
   confidence flag per field, so the frontend can highlight low-confidence detections for manual
   review rather than trusting OCR blindly. `IssuedDate`/`ExpiryDate` on the req likely become
   optional (server-detected) with client override, replacing today's `v:"required|date"`.
4. **Frontend**: `DocumentVaultTab.tsx` upload form — after file selection, call the
   detect/upload endpoint, populate doc no / issued / expiry fields from the response, keep them
   editable, and visually flag any field the engine couldn't detect or was low-confidence.
5. **Verification step**: `documents_service.go` `Verify` (~line 127) is the existing human
   verification gate (`is_verified`, `verified_by/at`) — auto-detected values should still pass
   through this human check before being treated as trusted, not bypass it.

## Open questions — need a decision before implementation

- **OCR/extraction provider**: no OCR exists in this stack today. Options: (a) self-hosted
  Tesseract (Go binding or CLI shell-out) — free, lower accuracy on varied document formats/fonts,
  no external dependency; (b) cloud OCR API (AWS Textract, Google Vision) — better accuracy,
  recurring cost + new external dependency + data leaves the tenant's infra, which may matter for
  ID documents; (c) a vision-capable LLM call (already have Claude Code / Ollama Cloud tooling per
  [[agent_workflow_split]], but that's a dev-workflow tool, not necessarily meant for
  in-app runtime document parsing). Needs the user's call — cost, accuracy, and data-residency
  trade-offs differ a lot between these.
- **Which doc types are in scope**: national ID and passport have fairly standard machine-readable
  zones/layouts; things like a bank-proof letter or education certificate don't have a
  "document number" or standard date fields at all. Scope may need to be limited to
  `NATIONAL_ID` / `ID_PROOF` / passport / work-permit / NSSF-type documents rather than all
  `doc_type` values.
- **Sync vs async**: does detection need to block the upload response (simple, but slow if using a
  cloud OCR round-trip), or should upload succeed immediately and detection land via a follow-up
  poll/webhook (more moving parts, but non-blocking UX)?
- **Trust model**: should detected values ever auto-populate without requiring the uploader (or a
  verifier) to confirm them, given these are identity documents feeding compliance/legal records
  (NSSF, labor ministry)? Leaning toward always-editable-suggestion, never silently authoritative —
  confirm with user.

## What shipped

**Backend** (`backend/`):
- `manifest/sql/migrations/000088_employee_documents_doc_no.{up,down}.sql` — adds nullable
  `doc_no VARCHAR(80)` to `employee_documents` (next free number after head 000087).
- `utility/ocr/` (new package) — `ocr.go` shells out to Tesseract (and poppler's `pdftoppm` for PDF
  → image rasterization) exactly like `utility/pdfconvert` (env override + `exec.LookPath`,
  `context.WithTimeout`, isolated temp dir, graceful sentinel errors). `detect.go` does heuristic
  field extraction: MRZ TD1/TD3 parse (high confidence) → label-proximity regex for dates/doc-no
  (high confidence when a label matches, low-confidence best-guess otherwise), with stop-word and
  digit filters so label words aren't mistaken for the document number. `SupportedDocTypes()`
  centralizes the in-scope doc-type set. `detect_test.go` covers MRZ, label-proximity, date
  normalization across formats, empty input, and the supported-set copy.
- `api/v1/workforce/documents.go` — new `DocumentDetectReq/Res` (per-field confidence 0..1);
  `DocumentUploadReq` gains optional `DocNo` and `IssuedDate`/`ExpiryDate` drop `required` (stay
  `date`-validated when present); `DocumentUploadRes` and `DocumentItem` gain `DocNo`.
- `internal/logic/workforce/documents_service.go` — `Detect` (skips OCR for unsupported doc types,
  maps missing-binary/unsupported-mime/no-poppler to a graceful empty result + warning log rather
  than 500, audits `AuditActionDocumentAccess` per detect in a short post-OCR transaction);
  `Upload` now reads the file once into memory and stores `doc_no`; `List` maps `doc_no`.
- `internal/service/workforce.go`, `internal/controller/workforce/documents.go`,
  `internal/consts/rbac.go` — `Detect` on the interface/controller; `POST .../documents/detect`
  RBAC `{HR_ADMIN, HR_OFFICER}` (same tier as upload).

**Frontend** (`frontend/`):
- `lib/api/types.ts` — `DocumentDetectDTO`, `DocumentUploadDTO`, `doc_no` on `DocumentItemDTO`.
- `lib/api/mappers.ts` + `types/workforce.ts` — `docNo` on `DocumentRecord`, mapped.
- `lib/api/employees.ts` — `detectDocument` (FormData, `rawBody:true`, 30s timeout) and
  `uploadDocument` + `UploadDocumentPayload`.
- `hooks/useEmployeeSubResources.ts` — `useDetectDocumentMutation` (no invalidation) and
  `useUploadDocumentMutation` (invalidates the documents list on success).
- `components/workforce/tabs/DocumentVaultTab.tsx` — the previously no-op "Upload Document" button
  now opens an upload modal: file picker → auto-runs detect → prefills doc no / issued / expiry as
  **editable** fields with per-field confidence chips (green high / amber low / slate not-detected),
  a Re-detect button, a non-blocking "Auto-detect unavailable — enter manually" state when Tesseract
  is absent, and Upload that stores the confirmed values. The repository list now shows the doc no.

## Verification actually performed

- `go build ./...` / `go vet ./...` — clean. `gofmt -l` on all touched Go files — clean.
- `go test ./utility/ocr/` — passes (MRZ, label-proximity, date normalization, empty input,
  supported-set copy).
- `tsc --noEmit` (frontend) — clean.
- `hack/migrate up` (against dev Postgres on localhost:5433) — applied 000088; `information_schema`
  confirms `employee_documents.doc_no` is `character varying(80)`, `schema_migrations` head = 88.

## Fixed during verification (2026-08-25)

`utility/ocr/detect.go` — the label-proximity date detector matched numeric dates fine but silently
dropped every textual-month date ("15 Mar 2022" style), which is a common real-world ID-document
format. Two separate bugs, both hit by the same live smoke test:

1. **Case-sensitivity bug**: `dateRegex` requires uppercase month abbreviations (`JAN|FEB|...`), but
   the code matched it against `text` (OCR's original mixed case) instead of the already-computed
   `upper`. A title-case date like "15 Mar 2022" never matched the regex at all. Fixed by matching
   against `upper` (byte offsets are unaffected since ASCII `ToUpper` is length-preserving).
2. **Missing parse branch**: even for an all-uppercase textual-month date, `normalizeDate` had no
   branch to parse the `D MON YYYY` shape — `dateRegex`'s third alternation matched it, but
   `normalizeDate` only handled `YYYY-MM-DD` / `DD/MM/YYYY` / `DD/MM/YY`, so the matched token was
   always rejected (`ok=false`) and silently dropped. Added a `textualMonthRegex` + `monthNumber`
   map branch to parse it. This means textual-month dates never worked in the original "what
   shipped" implementation, regardless of case.

Added `TestDetect_LabelProximity_TitleCaseTextualMonth` (end-to-end through `Detect`) and two new
`normalizeDate` cases in `TestDetect_DateNormalizationFormats` covering title-case and no-separator
textual-month input. All 6 `utility/ocr` tests pass; confirmed against the live endpoint too (see
above) — before the fix the detect response returned `doc_no` correctly but empty
`issued_date`/`expiry_date`; after, all three fields populate at 0.8 confidence.

## Not done / known remaining gaps

- **Heuristics are still a first draft** beyond the fix above — refine against real Cambodian
  national-ID / passport / NSSF samples (layouts, Khmer labels, MRZ variants). MRZ check-digit
  validation intentionally omitted (Tesseract OCR errors often break check digits; the uploader
  confirms the value anyway).
- **No Dockerfile change** — matches `pdfconvert`'s existing external-binary convention (the
  distroless runtime image already lacks LibreOffice too); Tesseract is expected on PATH in the
  runtime env, like `soffice` already is. Fixing the distroless-image gap is out of scope here.
- **Detection language**: `-l eng` only by default (base Tesseract always ships English; `+khm`
  requires `tesseract-ocr-khm`, which may be absent — confirmed absent on this dev box,
  `tesseract --list-langs` shows only `eng`/`osd`/`snum`). Khmer-script ID docs may need the Khmer
  pack installed to detect Khmer-labeled fields.
