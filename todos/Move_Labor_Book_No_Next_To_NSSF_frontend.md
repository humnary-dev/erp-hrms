# Employee Detail: Move Labor Book No Next to NSSF No

Design spec and micro-task breakdown for moving "Labor Book No" into the Identity Details grid next to "NSSF Card No" in `PersonalPiiTab.tsx`.

---

## 1. Requirements

- **File**: `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`
- **Changes**:
  - In **Identity Details** (Section 1):
    - Placed `Labor Book No` immediately following `NSSF Card No.` in both Edit and View modes.
  - In **Employment Extras** (Section 3):
    - Removed `Labor Book No` input/display field.
  - Retained full form state binding, validation, and PATCH payload syncing.

---

## 2. Micro-Task Breakdown

- [x] **Task 1: Relocate Labor Book No (`frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`)**
  - Moved Labor Book No card & input right next to NSSF Card No in Identity Details.
  - Removed Labor Book No from Employment Extras.
  - **Status**: DONE.

- [x] **Task 2: Verification**
  - Ran `npx tsc --noEmit` and `npm run lint`.
  - Verified layout alignment and form saving.
  - **Status**: DONE.

---

## 3. Verification

- [x] `npx tsc --noEmit` (**PASS**)
- [x] `npm run lint` (**PASS - 0 errors**)
- [x] Verified Labor Book No position and form persistence.
