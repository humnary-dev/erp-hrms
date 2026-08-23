# Employee Emergency Contact — Add Type/Relationship Field

**Source:** Conversation request, 2026-08-23. User asked to "add emergency type in employee."

**Status:** Not started. Investigation below confirms the concrete gap: the backend column already exists, but there is no way to set it from the UI at all.

---

## Background

`employees.emergency_contact_relationship` already exists (migration `000049_employee_identity_extension`, `VARCHAR(40)`, no `CHECK` constraint — free text) and is already wired through the backend: present on `EmployeeDetail` (`backend/api/v1/workforce/employees.go:71`), patchable via `EmployeePatchReq.EmergencyContactRelationship` (`:216`), and read/audited normally by `Patch()`.

**The frontend gap is real and specific**: `PersonalPiiTab.tsx` reads and submits `emergencyContactRelationship` in its form state (`:103, :150, :256`) and displays it read-only next to the contact name (`:812-813`, `"{name} ({relationship})"`), but **the edit form itself has no input for it** — only "Emergency Contact Name" and "Emergency Contact Mobile" have `<input>` elements (`:703-717`); relationship/type is silently un-editable. So today, once an employee record exists, there is no way for HR staff to ever set or change this field through the app.

There is also no canonical list of relationship/type values anywhere — the column has always been free text, and `dev_seed.sql` never populates it for any of the 52 seeded employees (zero existing data to migrate around).

---

## Open Design Question — canonical type list

This tab already uses a plain `<select>` + hardcoded options array for similar fixed-choice fields (e.g. `GENDERS` at `PersonalPiiTab.tsx:83-87`, each option labeled `"English (Khmer / Chinese)"`) rather than the `SearchableSelect` component used elsewhere in the app — match that existing convention here, not a different one.

**Recommend an options list** (adjust wording/translations before shipping — not verified with the user):
`SPOUSE, PARENT, CHILD, SIBLING, RELATIVE, FRIEND, OTHER`

**Recommend also adding a DB `CHECK` constraint**, mirroring the precedent at `manifest/sql/migrations/000068_education_degree_check_constraint.up.sql` (same shape: a freeform column, zero existing rows, constrained to a fixed set, `NULL` still allowed). Since this column has never been populated, there's no backfill concern — same as that precedent's own reasoning.

---

## Backend Task Breakdown (Shipped 2026-08-23)

- [x] New migration `000073_emergency_contact_relationship_check.up.sql` / `.down.sql`: `ALTER TABLE employees ADD CONSTRAINT employees_emergency_contact_relationship_check CHECK (emergency_contact_relationship IS NULL OR emergency_contact_relationship IN ('SPOUSE', 'PARENT', 'CHILD', 'SIBLING', 'RELATIVE', 'FRIEND', 'OTHER'))`.
- [x] Added `v:"in:SPOUSE,PARENT,CHILD,SIBLING,RELATIVE,FRIEND,OTHER"` validation tag to `EmployeePatchReq.EmergencyContactRelationship` (`backend/api/v1/workforce/employees.go:217`) and `EmployeeCreateReq.EmergencyContactRelationship` (`:150`).
- [x] Added `emergency_contact_relationship` to `Create` insertData map in `backend/internal/logic/workforce/employee_registry_service.go:236`.

## Frontend Task Breakdown (Shipped 2026-08-23)

- [x] **Micro-Task 1 (Constants & Bilingual Labels)**: Added `EMERGENCY_RELATIONSHIPS` array (`PersonalPiiTab.tsx:90-98`) with 3-language labels (English, Khmer, Chinese) matching the existing `GENDERS` and `MARITAL_STATUSES` convention.
- [x] **Micro-Task 2 (Edit Form Control)**: Added `<select>` dropdown for Emergency Contact Relationship/Type (`:710-725`) wired to `form.emergencyContactRelationship` and `setForm`.
- [x] **Micro-Task 3 (Read-Only Display)**: Added `emergencyRelDisplay` lookup helper (`:204-206`) and updated read-only display (`:810-815`) to render human-readable bilingual label (`Spouse (ប្តី-ប្រពន្ធ / 配偶)`) instead of raw enum code.

## Verification
- [x] `go build`, `go vet`, `go test ./...` clean after migration 000073 and validation tag.
- [x] `npx tsc --noEmit` clean with 0 TypeScript errors.
- [x] `npm run lint` clean with 0 errors.

## Explicitly Not Changing
- `emergency_contact_name`/`emergency_contact_mobile` — already fully wired, untouched by this doc.
- No new "emergency contact" concept beyond this one relationship/type field — not a multi-contact list, not a medical-emergency-info section. If that's actually what "emergency type" meant, this doc is the wrong scope and should be redone.
