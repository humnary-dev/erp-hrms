# Personal & PII Tab Redesign — New Fields — Deep-Gemma Micro Task Breakdown

Micro-task breakdown for `deep-gemma` execution & verification. Source: `temp.md` (root-level draft note) asking for a Personal & PII tab redesign — this doc covers the **backend gap-filling** half only; see `todos/Personal_PII_Tab_Redesign_frontend.md` (depends on this doc) for the UI restructuring.

**Why a backend doc is needed at all:** most of the draft's asks are pure frontend rearrangement. But 3 of the draft's fields don't exist in the schema anywhere, and one field the frontend already renders is a **known dead placeholder**: `maritalStatus`/`educationDegree` on the `Employee` type were hardcoded to always-empty ("no backend field exists"). This doc closes that gap for real, plus the genuinely new ones (`nssf_no`, emergency contact relationship, document `issued_date`).

**Confirmed already available, no backend work needed:** department/line/position (already on `EmployeeListItem`) and contract history (`tbl_employee_contract` + existing `GET /employees/:id/contracts`).

**Two open questions still unresolved** (unchanged from the original filing — not addressed by this implementation pass):
1. What does **"skill"** mean for Employment Meta — no "current skill" concept exists in the schema; the only `skill_id` is on `tbl_employee_job_history` (prior *external* employment, semantically unrelated). Not built.
2. **License** fields for the "Education & License" tab — the draft names the tab but specifies zero License fields. Not built (frontend placed a TBD placeholder per the frontend doc).

---

## Task 1: Migration — `employees` new PII/identity columns
- [x] **File**: `backend/manifest/sql/migrations/000049_employee_identity_extension.up.sql` + `.down.sql`
- [x] **Description**: Added `nssf_no VARCHAR(20)`, `marital_status VARCHAR(20)`, `emergency_contact_relationship VARCHAR(40)` to `employees`, all nullable. **Deviation from the original draft of this task**: no DB `CHECK` constraint on `marital_status` — checked `gender`/`blood_type` in `000002_employees.up.sql` directly and found they're plain unconstrained `VARCHAR`, not `CHECK`-constrained as this task originally assumed. Matched that actual precedent instead. The enum is still enforced one layer up, at the API: `EmployeePatchReq.MaritalStatus` carries `v:"in:SINGLE,MARRIED,DIVORCED,WIDOWED"`.
- [x] **Status**: DONE.

---

## Task 2: Migration — `employees` education columns
- [x] **File**: same migration (`000049_employee_identity_extension.up.sql`/`.down.sql`)
- [x] **Description**: Added `education_school_name VARCHAR(120)`, `education_degree VARCHAR(80)` (backfills the dead frontend placeholder), `education_field_of_study VARCHAR(80)`, `education_graduation_date DATE`. All nullable.
- [x] **Status**: DONE.

---

## Task 3: Migration — `employee_documents.issued_date`
- [x] **File**: `backend/manifest/sql/migrations/000050_employee_documents_issued_date.up.sql` + `.down.sql`
- [x] **Description**: `ALTER TABLE employee_documents ADD COLUMN issued_date DATE` (nullable at the DB level). Decision made: both `issued_date` and `expiry_date` are now **required at the API layer** (`DocumentUploadReq`), not a DB `NOT NULL` — matches the draft's literal "document entry must have issued_date and expired date" instruction without forcing a backfill-breaking constraint on existing rows.
- [x] **Status**: DONE.

---

## Task 4: `EmployeeDetail`/`EmployeePatchReq` DTOs — identity + education fields
- [x] **File**: `backend/api/v1/workforce/employees.go`
- [x] **Description**: Added `NssfNo`, `MaritalStatus`, `EmergencyContactRelationship`, `EducationSchoolName`, `EducationDegree`, `EducationFieldOfStudy`, `EducationGraduationDate` (all `omitempty` string) to `EmployeeDetail`. Added the same 7 as `*string` optional fields to `EmployeePatchReq` (`MaritalStatus` additionally carries the `v:"in:..."` validator from Task 1).
- [x] **Status**: DONE.

---

## Task 5: `EmployeeDetail`/`EmployeePatchReq` — wire through service layer
- [x] **File**: `backend/internal/logic/workforce/employee_registry_mapping.go` (read path, `mapEmployeeDetail`), `backend/internal/logic/workforce/employee_registry_service.go` (write path, `Patch`)
- [x] **Description**: Read path: all 7 columns added to the `EmployeeDetail{}` construction via `row["..."].String()`, mirroring `LaborBookNo`'s exact pattern. Write path: all 7 added via `setIfPresent(patch, newValues, "...", req.Field)`, same helper and nil-check semantics as every other optional PATCH field — audit trail (`audit.DiffAndLog`) picks them up automatically since it just iterates `newValues`.
- [x] **Status**: DONE.

---

## Task 6: Document upload — `issued_date`
- [x] **File**: `backend/api/v1/workforce/documents.go`, `backend/internal/logic/workforce/documents_service.go`
- [x] **Description**: Added `IssuedDate string` to `DocumentItem` and `DocumentUploadReq` (mirroring `ExpiryDate`'s exact placement). Both `IssuedDate` and `ExpiryDate` on `DocumentUploadReq` now carry `v:"required|date"` (previously `ExpiryDate` had no validator at all). Wired `issued_date` through `List`'s row-scan and `Upload`'s insert `g.Map`, next to the existing `expiry_date` handling in both places.
- [x] **Status**: DONE.

---

## Task 7: Verification
- [x] **Backend build**: `go build ./...` — 0 errors.
- [x] **Backend vet**: `go vet ./...` — 0 errors.
- [x] **Backend tests**: `go test -v ./internal/logic/workforce/...` — all passing, including `TestGenerateConcurrentRace` and `TestPlantTransportationAllowanceEffectiveDatingAndRLS` which spin up real Postgres via testcontainers — confirms both new migrations apply cleanly against a real DB, not just gofmt/compile-clean.
- [ ] **Migration down/up round-trip**: not separately exercised beyond the testcontainers run above (which only runs `up`). If a manual `migrate down && migrate up` pass matters before this ships, run it explicitly.
- [ ] **Manual API check**: not exercised against a running dev server in this pass (no frontend UI yet to drive it through — `todos/Personal_PII_Tab_Redesign_frontend.md` Task 2/6 are what will actually exercise these fields end-to-end once unblocked).
- [x] **Status**: DONE (core verification passing; the two unchecked items are follow-ups, not blockers).
