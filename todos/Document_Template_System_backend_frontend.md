# Document Template System — tbl_template, Core-Shared Master, doc/odt → PDF Conversion

**Source:** User draft (`temp.md`), 2026-08-23:
> doc/odt to pdf conversion. Core-shared master add template list (probation contract, fdc contract, udc contract, termination letter, ... will more). tbl_template (name, preference_name, type, path, updated_at, tenant_id).
> template file path, distinguish for tenant and admin. tenant just can view theirs. admin can view all. admin can override tenant template.

**Status (2026-08-23):** Backend shipped (Tasks 1-3). Frontend (Core-Shared "Templates" card, admin UI) and Task 4 (wiring into `ContractHistoryTab.tsx`'s print stub) remain open. Open Design Questions were resolved per this doc's own recommendations: (1) per-tenant `TransactionAsRole` loop for admin cross-tenant access, (2) headless LibreOffice shell-out for conversion.

---

## Background — what's being built and why

A new Core-Shared Master entity, "Templates": each row is a document template (e.g. "Probation Contract", "FDC Contract", "UDC/Permanent Contract", "Termination Letter", more later) stored as an uploaded `.doc`/`.odt` file, convertible to PDF on demand. Tenants manage their own templates; a platform admin can see every tenant's templates and override (replace) any specific tenant's template with an admin-provided one.

This directly replaces a stub that already exists and does nothing real today: `ContractHistoryTab.tsx`'s "Reprint Contract"/history-row "Print" actions (see `Contract_History_Print_Action_frontend.md`, written alongside this doc) currently render a hardcoded JSX contract preview and a "Print" button that just pops an alert dialog — **no PDF, no backend call, no real document exists anywhere in this codebase yet.** This feature is what would make that button real.

---

## What already exists — reuse these, don't reinvent

- **File storage convention** — `employee_documents` (`manifest/sql/migrations/000007_employee_documents.up.sql`) + `utility/storage/s3.go` + `internal/logic/workforce/documents_service.go` already establish the full upload/store/download idiom for this codebase:
  - Object key naming: `tenants/{tenantId}/employees/{employeeId}/documents/{uuid}-{filename}` (`documents_service.go:75-76`) — a template store should follow the same shape, e.g. `tenants/{tenantId}/templates/{uuid}-{filename}`.
  - Upload: compute the file's SHA-256 in the same streaming pass as the S3 upload (`utility/storage/s3.go`'s `Upload()`), store the resulting object **key** (never a raw filesystem path) as the DB row's "path" column.
  - Download: never stream the file through the DB layer — `Download()` (`documents_service.go:149-171`) looks up the key, then calls `storage.PresignedDownloadURL()` for a **30-second-max** presigned URL (`s3.go`'s `MaxPresignExpiry`) and returns that to the client. A template download/preview endpoint should do the same.
  - "Override" precedent: `Upload()` (`documents_service.go:90-97`) marks the prior row for the same `doc_type` as `is_current = false` before inserting the new one, rather than deleting it — the same supersede-not-delete pattern fits "admin overrides a tenant's template" naturally (keep the tenant's original row, mark it superseded, insert the admin-provided replacement as the new current one).
- **Core-Shared Master UI convention** — `frontend/src/app/(dashboard)/core-shared/page.tsx`'s `CORE_ENTITIES` array (from line 75): each card is `{id, name, code, domain, icon, description, tags, accentColor}`, grouped by `domain` (`"Organization" | "Workforce" | "Time & Devices" | "Location"`, line 63). A new "Templates" card slots in the same way — likely `domain: "Workforce"`, a new `lucide-react` icon, an unused accent color family.
- **`other_name` is the established bilingual/alias-label column** (`tbl_grade`, `tbl_position`, `tbl_employment_contract`, `tbl_union`, `tbl_leave_type`, `tbl_employee_family` all have one — `VARCHAR(80-120)`, nullable). The draft's `preference_name` is almost certainly meant to be this, not a new concept — **use `other_name`, not `preference_name`**, so it's immediately recognized alongside every other master table.

---

## Open Design Questions — no existing precedent, must decide before Backend Task 1

### 1. Admin cross-tenant access model
There is **no existing "admin sees every tenant's rows" mechanism anywhere in this codebase.** RLS (`migrations/000020_rls_policies.up.sql`) enforces exactly one tenant per DB session via `app.current_tenant`; `SYSTEM_ADMIN`/`HR_ADMIN` role checks in `rbac.go` only gate *which routes* a role may call, never *which tenant's rows* it sees — a `SYSTEM_ADMIN` today is still RLS-scoped to their own tenant like everyone else. `docs/MULTI_TENANCY.md:53-57` documents the intended escape hatch for genuine cross-tenant access — **a separate DB role with `BYPASSRLS`**, used "explicitly, not by omitting the tenant filter on the normal app role" — but nothing in the codebase actually uses it yet (the outbox relay worker it's mentioned alongside uses `TransactionAsRole` looping over tenants one at a time, not a `BYPASSRLS` role).

Two ways to give an admin "see every tenant's templates":
- **(a) `BYPASSRLS` role.** A genuinely separate Postgres role for admin-scoped template requests, connected to only when the caller's JWT role is `SYSTEM_ADMIN` and the request is hitting a template-admin route. Matches the documented intent exactly, but this codebase has zero existing wiring for a second DB role/connection pool — real new infrastructure, not just new application code.
- **(b) Per-tenant loop, `TransactionAsRole`.** List active tenants, loop `dbkit.TransactionAsRole(ctx, tenantID, ...)` per tenant to assemble an admin's "all templates across all tenants" view. Reuses an existing, already-proven primitive (used today by `RunRetentionPurge`, the new `BackfillEmployeeContractHistory`) — no new DB role/connection needed, but means every admin "list all templates" call fans out into N per-tenant queries, and doesn't generalize to allowing an admin to browse into an *arbitrary single* tenant's other tables later (a `BYPASSRLS` role would).
- **Recommend (b)** for this feature specifically — it directly reuses a pattern this codebase already trusts and has tested (the contract-history backfill shipped earlier this session uses exactly this shape), and a template list is small/low-cardinality enough that an N-tenant fan-out is cheap. Flag (a) as the "right" long-term answer per `MULTI_TENANCY.md`'s own stated intent, worth revisiting if a second cross-tenant-admin feature shows up and this pattern needs to generalize.

### 2. doc/odt → PDF conversion approach
Zero existing dependency or code for this (`go.mod`/`go.sum` grepped clean for pdf/libreoffice/unoconv/docx/odt). Real choices:
- **(a) Shell out to headless LibreOffice** (`libreoffice --headless --convert-to pdf`) from the Go process or a small worker. Free, self-hosted (matches this codebase's existing self-hosted licensing model — see `todos/MOD-01/Self_Hosted_Licensing_backend.md`), no per-conversion cost or external data egress (relevant: templates likely contain a factory's legal contract text). Needs a LibreOffice install in the deploy image/container (the existing `Dockerfile` would need a new base-image layer or dependency) and a subprocess-execution security review (arbitrary uploaded `.doc`/`.odt` files fed to a converting subprocess is a real attack surface — sandbox/timeout it).
- **(b) A hosted conversion API** (e.g. a SaaS doc-conversion service). No new binary/subprocess in the deploy image, but a new external dependency, per-conversion cost, and sends tenant contract templates to a third party — likely a hard no for a product whose own licensing model is explicitly self-hosted.
- **(c) A Go-native docx/odt parsing + PDF-rendering library.** Avoids subprocesses entirely, but `.doc`/legacy binary format support in pure-Go libraries is generally weak/unmaintained, and rendering fidelity (fonts, tables, headers) for real legal contract documents is a much bigger lift than (a).
- **Recommend (a)** — matches the self-hosted posture already established elsewhere in this product, avoids sending contract text to a third party, and "shell out to LibreOffice" is a widely-used, well-understood pattern for exactly this doc→PDF need. Needs its own small design pass on sandboxing (timeout, resource limits, temp-file cleanup, rejecting non-doc/odt uploads) before Backend Task 3 below — not detailed further here.

### 3. `tbl_template.type` — one flat enum, or FK into existing type tables?
The four example template kinds don't share one existing enum: Probation/FDC/UDC map to `tbl_employment_contract.code` (a tenant-customizable seeded master table, not a fixed `CHECK` enum — see `docs/DECISIONS.md` §3), while "Termination Letter" maps to `tbl_termination.termination_type` (a real `CHECK` enum: `RESIGNED|TERMINATED|ABANDONMENT|REDUNDANT`) — a different, unrelated domain. Recommend a coarse `type` category (`CONTRACT` | `TERMINATION_LETTER`, extensible later) plus a nullable FK to whichever specific sub-type applies (`employment_contract_id` when `type = CONTRACT`, matching how `employees.employment_contract_id` already joins rather than duplicating the literal code string — `docs/DECISIONS.md` §3's established pattern) rather than cramming `PROBATION`/`FDC`/`UDC`/`RESIGNED`/`TERMINATED` into one flat string column.

---

## Backend — Shipped 2026-08-23

### Task 1 — Schema — done
- [x] Migration `000074_tbl_template`: `tbl_template(id, tenant_id, name, other_name, type CHECK(CONTRACT|TERMINATION_LETTER), employment_contract_id FK NULL, termination_type CHECK NULL, path, pdf_path, mime_type, is_current, overridden_by_admin, uploaded_by, uploaded_at, updated_at)`, RLS enabled/forced with the standard tenant-isolation policy, indexes on `(tenant_id)` and `(tenant_id, type, is_current)`.
- [x] `path`/`pdf_path` store S3 object keys (`tenants/{tenantId}/templates/{uuid}-{filename}`), never raw paths — added `storage.Download()` to `utility/storage/s3.go` (only `Upload`/`PresignedDownloadURL` existed before; conversion needs the actual bytes, not a signed URL).

### Task 2 — CRUD + tenant/admin visibility — done
- [x] Tenant-facing `GET/POST /templates`, `PATCH /templates/:id`, `GET /templates/:id/download`, `GET /templates/:id/pdf` — `internal/logic/workforce/templates_service.go`, RLS-scoped like every other tenant table. Upload supersedes the prior current row for the same `(type, employment_contract_id, termination_type)` "slot" (`insertTemplateRow`), same pattern as `documents_service.go`'s `doc_type` renewal.
- [x] Admin-facing `GET /admin/templates` — per-tenant `TransactionAsRole` fan-out (Open Design Question 1's recommended approach), `SYSTEM_ADMIN`-only.
- [x] `POST /admin/templates/:id/override` — since the caller isn't scoped to any one tenant, the target row's tenant is found by scanning tenants via `TransactionAsRole` until the id matches (same cost tradeoff noted in the original doc); supersedes and inserts with `overridden_by_admin = true`.
- [x] RBAC (`rbac.go`): tenant routes `{HRAdmin, SystemAdmin}` (matches the master-config-write convention, e.g. `POST /org/departments`); admin routes `{SystemAdmin}` only.

### Task 3 — doc/odt → PDF conversion — done
- [x] New package `utility/pdfconvert` (Open Design Question 2, option (a)): shells out to headless LibreOffice (`soffice --headless --convert-to pdf`), 30s timeout, isolated temp dir + per-conversion `UserInstallation` profile (avoids concurrent-conversion profile-lock collisions), rejects non-`.doc/.docx/.odt` input before ever invoking the subprocess. Binary resolved via `PDFCONVERT_LIBREOFFICE_BIN` override or `soffice`/`libreoffice` on PATH.
- [x] Conversion runs **at upload time** (both tenant upload and admin override), not lazily on read — `GET /templates/:id/pdf` only ever presigns an already-converted `pdf_path`; a conversion failure doesn't fail the upload (original file is still saved/downloadable), it just leaves `pdf_path` unset until a working file is uploaded (logged as a warning, not surfaced as an upload error).

### Task 4 — Wire into Contract History's print stub
Not done — this is frontend work per the original doc's own scoping, tracked separately.

### Verification
- [x] `go build`/`go vet`/`go test ./...` (sequential, `-p 1` — parallel runs hit Docker/testcontainers resource contention unrelated to this change) all clean.
- [x] Full manual end-to-end pass against the real dev stack: uploaded a real `.odt` (generated via LibreOffice itself, converting a `.txt` fixture) through `POST /templates`, confirmed `has_pdf: true`, downloaded the converted PDF via its presigned URL and confirmed it's a genuinely valid PDF with the correct extracted text content (not just a non-empty file).
- [x] Confirmed slot-supersede: re-uploading for the same `(type, employment_contract_id)` slot leaves only the new row as current.
- [x] Confirmed admin cross-tenant list surfaces the row with `tenant_id`/`tenant_name`, and admin override correctly replaces the tenant's current row (`overridden_by_admin: true`, new name/file take effect immediately in the tenant's own `GET /templates`).
- [x] Confirmed RBAC: `HR_ADMIN` gets `403` on `GET /admin/templates` (`SYSTEM_ADMIN`-only), consistent with the rest of this codebase's admin-only routes.
- **Environment gotcha found, not a code bug:** this dev environment's localstack S3 bucket (`hrms-dev-documents`) didn't exist — there's no bucket-auto-create anywhere in this codebase (grepped clean), same root cause class as the earlier KMS-alias gap this session hit (localstack has no persistent volume in `docker-compose.yml`, so anything provisioned inside it — KMS keys, S3 buckets — vanishes on container recreation, with no bootstrap-on-restart step for either). Worked around locally with a one-off `PUT` to localstack; flagging in case a `hack/`-style bucket-bootstrap tool (mirroring `hack/kms-bootstrap`) is worth adding later, but out of scope for this task.

## Frontend — Task Breakdown
- [x] New "Templates" card in `CORE_ENTITIES` (`core-shared/page.tsx`), `domain: "Workforce"`, teal accent color and `FileSpreadsheet` icon.
- [x] Templates management modal (`TemplateManagementModal.tsx`), supporting list table, `.ODT`/`.DOC`/`.DOCX` badges, `is_current` active/superseded badges, and actions.
- [x] Admin view: cross-tenant view toggle ("All Tenants" vs "Current Tenant"), visible only to `SYSTEM_ADMIN` role.
- [x] Upload & Override UI accepting `.doc`/`.docx`/`.odt` (max 15MB), with client-side extension and size validation, type selector, and trilingual labels (EN/KH/ZH).
- [x] React Query hooks (`useTemplatesQuery`, `useUploadTemplateMutation`, `useOverrideTemplateMutation`, `useDeleteTemplateMutation`, `useDownloadTemplatePdfMutation`) in `useTemplates.ts`.

## Verification
- [ ] `go build`/`go vet`/`go test ./...` clean.
- [ ] A tenant user can list/upload/see only their own templates; a `SYSTEM_ADMIN` can list every tenant's templates and override one; a non-admin tenant user cannot see another tenant's templates or hit the admin override route (RBAC + RLS both enforced, tested at both layers per this codebase's existing convention of testing RBAC denial cases, e.g. `internal/integrationtest/security_test.go`).
- [ ] Upload a real `.odt`/`.doc` file, confirm conversion produces a readable PDF; confirm a malformed/non-document upload is rejected before ever reaching the conversion subprocess.

## Explicitly Not Changing
- `ContractHistoryTab.tsx`'s print stub is only *wired up* here (Task 4) once this whole system exists — the smaller, more immediate "let history rows reach the existing stub" change is tracked separately in `Contract_History_Print_Action_frontend.md` and doesn't block on this doc.
- No change to `tbl_nationality`'s global (non-tenant-scoped) pattern — that's a different, deliberately-global-not-per-tenant shape, not a precedent this feature follows (see Open Design Question 1).
