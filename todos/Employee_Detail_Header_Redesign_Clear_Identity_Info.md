# Employee Detail: Clear Identity Header & Pre-Tab Attributes Redesign

Design spec and micro-task breakdown for redesigning the Employee Detail Page top section before the tabs in `EmployeeDetailPage.tsx` to prominently and clearly display:
1. `Emp Code` (and `Badge No`) in high-visibility font
2. Both Names: English Name (`firstNameEn` `lastNameEn`) and Native / Khmer / Chinese name (`lastName` `firstName`, `preferredName`)
3. Sex / Gender & Age (computed from `dateOfBirth`)
4. Date of Joined (`joinDate`) with tenure duration
5. Department (`deptName`) & Production Line (`lineName`)
6. Position (`position.name`) & Grade / Plant

---

## 1. Requirements

- **File**: `frontend/src/components/workforce/EmployeeDetailPage.tsx`
- **Visual Typography & Clarity**:
  - Clear typography with accessible contrast in both Dark and Light themes.
  - High-visibility Identity Badges for `Emp Code` and `Badge No`.
  - Prominent dual-name presentation: English Name in primary title font and Khmer / Chinese / Native name in a dedicated bilingual script pill.
  - Pre-tab structured Key Information Bar / Card Grid:
    - **Position & Grade**: Position Title, Grade badge, Plant name.
    - **Department & Line**: Department name and Production Line.
    - **Sex & Age**: Gender (Sex), Age (calculated from `dateOfBirth`), Date of Birth.
    - **Date of Joined & Tenure**: Date Joined (`joinDate`), Tenure duration (e.g. `2 yrs 4 mos tenure`), Employment Status (`ACTIVE` / `PROBATION` / `TERMINATED`), Contract Type.
- Maintained all existing tab functionality and modals (Terminate, Reinstate, PII Erasure).

---

## 2. Micro-Task Breakdown

- [x] **Task 1: Identity & Key Attributes Header Component (`frontend/src/components/workforce/EmployeeDetailPage.tsx`)**
  - Implemented comprehensive, high-contrast, pre-tab summary card.
  - Added helper functions for age calculation (`calculateAge`) and tenure formatting (`formatTenure`).
  - Rendered dual names (English and Khmer/Chinese), emp-code, sex, age, joined date, department, production line, and position.
  - **Status**: DONE.

- [x] **Task 2: Verification**
  - Ran `npx tsc --noEmit` and `npm run lint`.
  - Verified layout responsiveness, typography legibility, and dark/light theme styling.
  - **Status**: DONE.

---

## 3. Verification

- [x] `npx tsc --noEmit` (**PASS**)
- [x] `npm run lint` (**PASS - 0 errors**)
- [x] Verified high-contrast pre-tab attributes and bilingual name badges.
