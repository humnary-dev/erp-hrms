# Plant Registration (Statutory Company Info) — Backend Task List

**Source of truth:** [db-blueprint/01-core-shared.md](../db-blueprint/01-core-shared.md) §PLANT_REGISTRATION — added 2026-08-15, in response to confirming Factory HRMS had no model for a factory's legal/registration profile (Khmer/Chinese name, VAT/TIN, Registration No., Enterprise Nature, Owner details, named statutory roles). Per-plant, not per-tenant — a multi-factory tenant registers each plant separately with the authorities.
**Depends on:** `plants` table (migration `000001`, already built).

Nothing here exists in the backend yet — no migration, no API, no Go structs.

## Phase 1 — Database Migration

- [ ] **`plant_registration` table** — new migration (next number after MOD-01's last, `000028` per its backend todo — confirm current head before numbering). Exact shape from the blueprint:
  - `id UUID PK`
  - `plant_id UUID UNIQUE NOT NULL REFERENCES plants(id)` — enforces one-to-one
  - `tenant_id UUID NOT NULL REFERENCES tenants(id)` — RLS convention, every tenant-scoped table carries it directly (`backend/docs/MULTI_TENANCY.md`)
  - `legal_name VARCHAR(160) NOT NULL`, `name_khmer VARCHAR(160)`, `name_chinese VARCHAR(160)`
  - `address TEXT`, `address_khmer TEXT`
  - `logo TEXT` — object storage key, same convention as `employees.photo_url` (not a raw URL)
  - `tin VARCHAR(30)`, `registration_no VARCHAR(30)`, `enterprise_nature VARCHAR(120)`
  - `owner_name VARCHAR(120)`, `owner_nationality_id UUID REFERENCES tbl_nationality(id)`, `owner_sex VARCHAR(20)`
  - `general_manager_name VARCHAR(120)`, `factory_manager_name VARCHAR(120)`, `accountant_name VARCHAR(120)`, `hr_manager_name VARCHAR(120)`, `book_keeper_name VARCHAR(120)`
  - `created_at/created_by`, `updated_at/updated_by` (audit convention, FK → `users(id)`)
- [ ] **RLS policy** — same `tenant_isolation` policy every other tenant-scoped table gets (`backend/docs/MULTI_TENANCY.md`), `ENABLE`+`FORCE ROW LEVEL SECURITY`.
- [ ] **`tbl_nationality` FK** — already exists (migration `000002`), no forward-reference gymnastics needed unlike `position_id`/`shift_id`/`grade_id` on `employees`.

## Phase 2 — API Layer

One-row-per-plant GET/PUT, same shape as `PROFILE_SETTING`/`EMPLOYEE_CODE_CONFIG` (`internal/logic/workforce/employee_code_settings_service.go` is the template — copy its structure, just keyed on `plant_id` instead of `tenant_id`) — not effective-dated, not a history table, a straight upsert-style profile.

- [ ] **`GET /plants/:id/registration`** — returns the profile, or a "not yet configured" empty-shape response if no row exists yet for that plant (don't force a placeholder row to exist before anyone's filled it in).
- [ ] **`PUT /plants/:id/registration`** — upsert (create-if-absent, update-if-present) given `plant_id` is `UNIQUE`. Validate `owner_sex`/`owner_nationality_id` etc. same way other free-text-vs-FK fields are validated elsewhere in this codebase.
- [ ] **`POST /plants/:id/registration/logo`** — multipart upload, reuse the exact pattern `POST /employees/:id/photo` already established (`api/v1/workforce/employee_photo.go`, `internal/logic/workforce/employee_photo.go`): validate `Content-Type` starts with `image/`, size cap, upload via `utility/storage`, store the resulting object key in `plant_registration.logo`.
- [ ] **`GET /plants/:id/registration/logo`** — presigned URL, same 30s cap every other object read in this system uses (`storage.PresignedDownloadURL`).

## RBAC

- [ ] Confirm against `internal/consts/rbac.go`'s conventions, but the natural fit: `HR_ADMIN`/`SYSTEM_ADMIN` read+write everywhere; `PLANT_MANAGER` read+write scoped to their own plant only (`reqctx.PlantID(ctx)`, same scoping `internal/middleware/plant_scope.go` already resolves at auth time and `orgStructureService.PlantList` already uses as a working example, `internal/logic/workforce/org_structure_service.go:127`).
- [ ] None of this is PII in the `employees.national_id`-sense (it's company/statutory data, not personal), so no field-level KMS encryption needed — plain columns are fine, unlike `employees.national_id`/`mobile_primary`/etc.

## Explicitly Not Building Here

- Frontend UI for editing this profile — backend-only task list; a plant settings/profile screen is separate scope.
- Auto-populating any of this onto statutory report exports (GDT/MLVT filings) — this task list is just the data model + CRUD API; consuming it in a compliance report is MOD-05's concern, not modeled or scoped here.
