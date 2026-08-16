# Shift Add Code Column — Frontend Micro-task Breakdown

Task breakdown for adding a `code` column (e.g. `"SH-01"`, `"SH-02"`, `"SH-03"`) to the Master Shifts catalog in the frontend (`core-shared/page.tsx`). Backend migration (`000047_add_code_to_shift.up.sql`) and `refSpec` updates are implemented by Antigravity.

---

## Task 1: Update Mock Data and Entity Definition
- [x] **File**: `frontend/src/app/(dashboard)/core-shared/page.tsx`
- [x] **Description**: In `INITIAL_MOCK_TABLE_DATA.shifts`, add `code` fields to shift items:
  - `sh_1`: `code: "SH-01"`, `name: "CAM-DAY-SHIFT (07:00 - 16:00, 1h lunch)"`
  - `sh_2`: `code: "SH-02"`, `name: "CAM-NIGHT-SHIFT (22:00 - 06:00, 130% Art. 144)"`
  - `sh_3`: `code: "SH-03"`, `name: "CAM-OT-SHIFT (16:30 - 18:30, Authorized OT)"`
- [x] **Status**: DONE.

---

## Task 2: Update Core Entity Catalog Card Tags
- [x] **File**: `frontend/src/app/(dashboard)/core-shared/page.tsx`
- [x] **Description**: In `CORE_ENTITIES` item where `id === "shifts"`, update `tags` array to include code references (`["SH-01 Day (07-16)", "SH-02 Night (22-06)", "8.0 hrs/day"]`).
- [x] **Status**: DONE.

---

## Task 3: Verification
- [x] **TypeScript Compiler**: `npx tsc --noEmit` (expect 0 errors).
- [x] **ESLint Check**: `npm run lint` (expect 0 errors).
- [x] **Manual UI check**: Verify Shift card and Shift catalog table display the `Code` column cleanly.
- [x] **Status**: DONE.
