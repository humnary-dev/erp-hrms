# Document Template System — tbl_template, Core-Shared Master, doc/odt → PDF Conversion

**Source:** User draft (`temp.md`), 2026-08-23:
> doc/odt to pdf conversion. Core-shared master add template list (probation contract, fdc contract, udc contract, termination letter, ... will more). tbl_template (name, preference_name, type, path, updated_at, tenant_id).
> template file path, distinguish for tenant and admin. tenant just can view theirs. admin can view all. admin can override tenant template.

**Status:** Not started. This is genuinely greenfield — investigation below found no existing template/document-generation mechanism to extend, and two design decisions with no precedent in this codebase to fall back on (see Open Design Questions). Read those before starting Backend Task 1.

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

## Backend — Task Breakdown

**Blocked on Open Design Questions 1 and 2 above.**

### Task 1 — Schema
- [ ] New migration: `tbl_template (id, tenant_id, name, other_name, type, employment_contract_id NULL FK, termination_type NULL, path TEXT, is_current BOOLEAN DEFAULT TRUE, uploaded_by, uploaded_at, updated_at)` — add to migration `000020`-style RLS's tenant-scoped table list (this table IS tenant-owned data, unlike `tbl_nationality`).
- [ ] `path` stores an S3 object key (`tenants/{tenantId}/templates/{uuid}-{filename}`), never a raw filesystem path.

### Task 2 — CRUD + tenant/admin visibility
- [ ] Tenant-facing `GET/POST/PATCH /templates` — ordinary RLS-scoped, own-tenant-only, mirrors `employee_documents`' upload/supersede pattern for overwriting a template.
- [ ] Admin-facing `GET /admin/templates` (or similar) — per Open Design Question 1's chosen approach (recommended: per-tenant `TransactionAsRole` loop), `SYSTEM_ADMIN`-only per RBAC.
- [ ] Admin override endpoint — uploads a replacement template scoped to a specific tenant, marking that tenant's prior current row `is_current = false` (same supersede pattern as `documents_service.go`).

### Task 3 — doc/odt → PDF conversion
**Blocked on Open Design Question 2.** Once (a)/(b)/(c) is picked, implement the conversion service and a "preview as PDF" / "download PDF" flow analogous to `documents_service.go`'s presigned-download pattern.

### Task 4 — Wire into Contract History's print stub
- [ ] Once Tasks 1-3 exist, `ContractHistoryTab.tsx`'s Reprint/Print actions (see `Contract_History_Print_Action_frontend.md`) can call a real "generate PDF from this contract's template + this employee's data" endpoint instead of rendering the hardcoded JSX preview — out of scope for that doc's own (smaller, stub-reachable-from-history-rows-only) task, tracked here as the eventual real implementation.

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
