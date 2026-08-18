# Employee Detail: Nationality Dropdown, Trilingual Marital Status & Read-Only Identity Controls

Design spec and micro-task breakdown for:
1. Connecting Nationality to dynamic dropdown populated from `tbl_nationality` via `/api/v1/workforce/nationalities`.
2. Trilingual Marital Status options (English, Khmer, Chinese - matching Gender).
3. Matched read-only form controls for National ID (with AES-256 mask/unmask toggle) and Date of Birth in Edit mode.

---

## 1. Requirements

- **Backend**:
  - `GET /api/v1/workforce/nationalities` lists standard nationalities from `tbl_nationality`.
  - `PATCH /api/v1/workforce/employees/:id` receives `nationality_id` and persists with audit trail.
- **Frontend (`PersonalPiiTab.tsx`)**:
  - `useNationalitiesQuery()` fetches master nationality list.
  - Nationality rendered as `<select>` in Edit mode, bound to `form.nationalityId`.
  - Marital Status dropdown and view labels formatted trilingually:
    - `SINGLE`: `Single (នៅលីវ / 未婚)`
    - `MARRIED`: `Married (រៀបការ / 已婚)`
    - `DIVORCED`: `Divorced (លែងលះ / 离异)`
    - `WIDOWED`: `Widowed (ពោះម៉ាយ/មេម៉ាយ / 丧偶)`
  - National ID & Date of Birth rendered as matched form controls with clean `readOnly` / `disabled` styling and lock badges in Edit mode.

---

## 2. Micro-Task Breakdown

- [x] **Task 1: Backend Nationalities Endpoint & Seed Data**
  - Added migration `000058_seed_nationalities.up.sql`.
  - Added `NationalityListReq`/`NationalityListRes` and controller/service handlers.
  - Added `fetchNationalities` and `useNationalitiesQuery`.
  - **Status**: DONE.

- [x] **Task 2: Frontend PersonalPiiTab Scaffolding (deep-gemma delegation)**
  - Used `ollama run deep-gemma` to scaffold Nationality dropdown, trilingual Marital Status, and matched read-only National ID/DOB controls.
  - **Status**: DONE.

- [x] **Task 3: Review, Polish & Verification**
  - Line-by-line review of `PersonalPiiTab.tsx`.
  - Ran `npx tsc --noEmit` and `npm run lint`.
  - Ran `go test -v ./internal/logic/workforce/...` and `go build ./...`.
  - **Status**: DONE.

---

## 3. Verification

- [x] `go build ./...` (**PASS**)
- [x] `go test -v ./internal/logic/workforce/...` (**PASS**)
- [x] `npx tsc --noEmit` (**PASS**)
- [x] `npm run lint` (**PASS - 0 errors**)
