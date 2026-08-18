# Employee Detail: Edit Identity, Bilingual Names, Address of Birth & Province Dropdowns

Design spec and micro-task breakdown for enhancing the Employee Detail / Edit form in `PersonalPiiTab.tsx` and backend `EmployeePatchReq`.

---

## 1. Requirements

- **Single Full Name Field**:
  - Replaced separate First and Last Name input boxes with a single **"Full Name (Last Name + First Name)"** box.
  - Automatically submits updated `full_name` directly to backend with audit logging.
- **Preferred / Native Name**:
  - Labeled dynamically by Country of Plant context (e.g. `Khmer Name / Chinese Name / Vietnamese Name`).
  - Fallbacks cleanly to Full Name if empty.
- **Editable Identity Fields**:
  - Enabled editing for **Sex / Gender** (`MALE`, `FEMALE`, `OTHER`), **Blood Type** (`A+`, `B+`, `O+`, `AB+`, `A-`, `B-`, `O-`, `AB-`), **Nationality**, **NSSF No**, and **Marital Status** (`SINGLE`, `MARRIED`, `DIVORCED`, `WIDOWED`).
- **Removed Employee Code & Badge from Tab**:
  - Cleaned up redundant Employee Code & Badge row from Identity Details tab card (already in the top summary banner), while preserving the Code Audit History modal button.
- **Address of Birth & Current Residential Address**:
  - Replaced generic Address 1 / Address 2 with **Address of Birth (Place of Birth)** and **Current Residential Address**.
  - Multi-segment address support (House, Street, Phum/Village, Sangkat/Commune, Khan/District, Krong/Province).
- **Country & Province / State**:
  - Country selector dropdown (Cambodia, Vietnam, China, Thailand, etc.).
  - Province / City selector dropdown with auto-detection from address text.

---

## 2. Micro-Task Breakdown

- [x] **Task 1: Backend Patch Support (`backend/api/v1/workforce/employees.go`, `backend/internal/logic/workforce/employee_registry_service.go`, `frontend/src/lib/api/types.ts`)**
  - Added `Gender`, `BloodType`, and `NationalityID` to `EmployeePatchReq` and backend `Patch` handler.
  - Added typed fields to `EmployeePatchRequest` in TypeScript.
  - **Status**: DONE.

- [x] **Task 2: Single Full Name, Preferred Name & Editable Identity (`frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`)**
  - Replaced First/Last Name inputs with single Full Name input.
  - Added Country-aware Preferred Name label (`Khmer Name / Chinese Name`).
  - Added select dropdowns for Gender, Blood Type, Marital Status, and Nationality.
  - Removed employee code & badge from Identity Details.
  - **Status**: DONE.

- [x] **Task 3: Address of Birth, Current Residential Address & Province Selectors (`frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`)**
  - Updated address fields to Address of Birth and Residential Address.
  - Added Country dropdown and Province/City dropdown with auto-population.
  - **Status**: DONE.

- [x] **Task 4: Verification**
  - Ran `go test -v ./internal/logic/workforce/...` and `go build ./...` on backend.
  - Ran `npx tsc --noEmit` and `npm run lint` on frontend.
  - **Status**: DONE.

---

## 3. Verification

- [x] `go test -v ./internal/logic/workforce/...` (**PASS**)
- [x] `go build ./...` (**PASS**)
- [x] `npx tsc --noEmit` (**PASS**)
- [x] `npm run lint` (**PASS - 0 errors**)
