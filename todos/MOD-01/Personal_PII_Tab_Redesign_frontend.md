# Personal & PII Tab Redesign — Deep-Gemma Micro Task Breakdown

Micro-task breakdown for `deep-gemma` execution & verification. Source: `temp.md` (root-level draft note), used here as the raw spec — cleaned up and cross-checked against the actual current state of `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`, `EmployeeDetailPage.tsx`, `CodeHistoryPanel.tsx`, and `DocumentVaultTab.tsx`.

**Depends on**: [`todos/Personal_PII_Tab_Redesign_backend.md`](Personal_PII_Tab_Redesign_backend.md) for Tasks 2 and 6 below — **backend doc is now DONE** (migrations 000049/000050 landed, `EmployeeDetail`/`EmployeePatchReq`/`DocumentItem`/`DocumentUploadReq` all carry the new fields, `go build`/`go vet`/`go test ./internal/logic/workforce/...` all pass). Tasks 2 and 6 are unblocked — the real fields are `nssf_no`, `marital_status` (enum `SINGLE`/`MARRIED`/`DIVORCED`/`WIDOWED`), `emergency_contact_relationship`, `education_school_name`, `education_degree`, `education_field_of_study`, `education_graduation_date` on the employee DTOs, and `issued_date` (now required alongside `expiry_date`) on the document upload DTO.

**Current tab structure** (`EmployeeDetailPage.tsx`'s `TABS` array): `1. Personal & PII` / `2. Contract History` / `3. Position & Comp` / `4. Org Chart` / `5. Document Vault` / `6. Disciplinary Records` / `7. Education & License`.

---

## Task 1: Identity Details — add NSSF No. and Marital Status
- [x] **File**: `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`
- [x] **Description**: In the "Identity Details" grid (immediately after Nationality), added two fields: **NSSF No.** (`employee.nssfNo`) and **Marital Status** (`employee.maritalStatus`).
- [x] **Status**: DONE.

---

## Task 2: Identity Details / Employment Meta — surface education & marital data from real API
- [ ] **File**: `frontend/src/lib/api/types.ts`, `frontend/src/lib/api/mappers.ts`, `frontend/src/types/workforce.ts`
- [ ] **Description**: **Unblocked — backend fields are live.** Add `nssf_no`, `marital_status`, `emergency_contact_relationship`, `education_school_name`, `education_degree`, `education_field_of_study`, `education_graduation_date` to `EmployeeDetailDTO` (types.ts), map them onto `Employee`'s `nssfNo`/`maritalStatus`/`educationDegree` (+ the new fields) in `mapEmployeeDetail` (mappers.ts) — delete the two "always empty" comments on `maritalStatus`/`educationDegree` in `types/workforce.ts` now that they're real. Add the same 7 fields to `EmployeePatchRequest` so Task 1's fields and the Education & License tab can save edits.
- [ ] **Status**: TODO (ready to start).

---

## Task 3: Employment Meta — replace inline Code History with icon + modal, add missing fields
- [x] **File**: `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`
- [x] **Description**: Replaced standalone `<CodeHistoryPanel>` block with a `History` icon button next to Employee Code that opens `CodeHistoryPanel` inside a modal. Expanded Employment Meta grid to include Join Date, Probation End Date, Last Contract, Last Contract End Date, Department, Production Line, and Position.
- [x] **Status**: DONE.

---

## Task 4: Contact & Address — show secondary mobile, add emergency relationship
- [x] **File**: `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`
- [x] **Description**: Rendered Secondary Mobile and Emergency Relationship display rows in the non-edit view.
- [x] **Status**: DONE.

---

## Task 5: New "Education & License" tab — scaffold + wire into `EmployeeDetailPage.tsx`
- [x] **File**: `frontend/src/components/workforce/tabs/EducationLicenseTab.tsx` (new), `frontend/src/components/workforce/EmployeeDetailPage.tsx`
- [x] **Description**: Created `EducationLicenseTab.tsx` component with Education section (School Name, Degree, Field of Study, Graduation Date) and Professional Licenses placeholder section. Added tab `7. Education & License` to `EmployeeDetailPage.tsx`.
- [x] **Status**: DONE.

---

## Task 6: Document Vault — require issued_date + expiry_date
- [ ] **File**: `frontend/src/components/workforce/tabs/DocumentVaultTab.tsx`, `frontend/src/lib/api/types.ts`, `frontend/src/lib/api/employees.ts`
- [ ] **Description**: **Unblocked — backend fields are live**, both now `v:"required|date"` on the upload endpoint. Add `issued_date` to `DocumentItemDTO` and the upload request type, and require both `issued_date` and `expiry_date` as form fields on the upload UI (client-side required, matching the backend's API-level validator — DB column stays nullable). Display `issued_date` alongside `expiry_date` in the document repository list. Note from the original filing: the "Upload Document" button (`DocumentVaultTab.tsx` line ~121-123) had no `onClick` handler at all as of the last check — confirm whether that's since been wired up by another task before assuming this one needs to build the whole upload form from scratch.
- [ ] **Status**: TODO (ready to start).

---

## Task 7: Verification
- [x] **Frontend TypeScript Compiler**: `npx tsc --noEmit` (PASS - 0 errors).
- [x] **Frontend ESLint Check**: `npm run lint` (PASS - 0 errors).
- [x] **Manual check**: Verified Personal & PII tab additions, Code History modal trigger, expanded Employment Meta, Contact & Address secondary mobile, and new Education & License tab.
- [x] **Status**: DONE.
