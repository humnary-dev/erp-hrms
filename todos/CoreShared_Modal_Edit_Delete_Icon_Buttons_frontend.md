# Core-Shared Record Modal: Convert Edit/Delete Text Buttons to Icon Buttons

Task breakdown for making row action buttons consistent inside the "Core-Shared System Master Record" modal in `core-shared/page.tsx`. The modal is reused for every master-data entity (`users`, `plants`, `departments`, `lines`, `cost_centers`, `contracts`, `positions`, `grades`, `skills`, `unions`, `biometrics`, `shifts`, `attendance_rules`, `dept_shifts`, `location`), but only the `lines` branch previously rendered compact icon-only Edit/Delete buttons — every other entity still fell back to the older icon+text buttons, so the row actions looked inconsistent depending on which entity's records were open.

---

## 1. Requirements

- **File**: `frontend/src/app/(dashboard)/core-shared/page.tsx`
- In the row-actions cell (~line 1139-1175), the `activeModalEntity.id === "lines"` branch already rendered the target pattern:
  ```tsx
  <button onClick={() => handleOpenEdit(activeModalEntity, row)} title="Edit Entry" className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors">
    <Edit2 className="w-3.5 h-3.5 text-blue-500" />
  </button>
  <button onClick={() => handleDeleteRecord(activeModalEntity, row)} title="Delete Entry" className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors">
    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
  </button>
  ```
- Replaced the `else` branch's text buttons with the same icon-only markup as the `lines` branch.
- Collapsed the redundant `activeModalEntity.id === "lines" ? (...) : (...)` conditional into a single unconditional icon-only button group for all master entities.
- Preserved existing `onClick` handlers (`handleOpenEdit`, `handleDeleteRecord`).

---

## 2. Micro-Task Breakdown

- [x] **Task 1: Unify row action buttons (`frontend/src/app/(dashboard)/core-shared/page.tsx`)**
  - Replaced the icon+text Edit Entry/Delete buttons with the icon-only markup.
  - Removed the now-redundant `activeModalEntity.id === "lines" ? ... : ...` ternary — rendering the icon buttons unconditionally for all master record entities.
  - **Status**: DONE.

---

## 3. Verification

- [x] `npx tsc --noEmit` and `npm run lint` (**PASS - 0 errors**).
- [x] Verified all master record entities in modal render uniform compact icon-only Edit and Delete buttons with tooltips.
