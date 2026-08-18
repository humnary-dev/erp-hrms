# Employee Detail: Remove Redundant Employment Meta Section

Design spec and micro-task breakdown for removing the redundant "Employment Meta" section from `PersonalPiiTab.tsx` since employment details (Emp Code, Join Date, Department, Line, Position, Plant, Status) are now prominently displayed in the top header summary card before the tabs.

---

## 1. Requirements

- **File**: `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`
- **Changes**:
  - Removed the redundant `Employment Meta` section containing duplicate fields for Join Date, Probation End Date, Last Contract, Last Contract End Date, Department, Production Line, and Position.
  - Relocated the Employee Code with History icon button (`setIsCodeHistoryModalOpen(true)`) into the `Identity Details` section (next to Badge No / Emp Code) so the code history modal remains accessible.
  - Removed unused `useEmployeeContractsQuery` and `latestContract` variables.
  - Kept `Identity Details`, `Contact & Address`, `Employment Extras` (Labor Book No, Pay Frequency), `Biometric Status`, and edit form intact.

---

## 2. Micro-Task Breakdown

- [x] **Task 1: Remove Employment Meta & Relocate Code History (`frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`)**
  - Integrated Code History modal trigger into Identity Details.
  - Removed the `Employment Meta` block from `PersonalPiiTab.tsx`.
  - Cleaned up unused imports and contract query variables.
  - **Status**: DONE.

- [x] **Task 2: Verification**
  - Ran `npx tsc --noEmit` and `npm run lint`.
  - Verified clean layout in view and edit modes.
  - **Status**: DONE.

---

## 3. Verification

- [x] `npx tsc --noEmit` (**PASS**)
- [x] `npm run lint` (**PASS - 0 errors**)
- [x] Verified removal of redundant Employment Meta section while preserving Code History modal access.
