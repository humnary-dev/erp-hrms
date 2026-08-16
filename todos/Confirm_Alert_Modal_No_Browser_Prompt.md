# Custom Confirm/Info Modal — No Browser `confirm()`/`alert()` — Deep-Gemma Micro Task Breakdown

Micro-task breakdown for `deep-gemma` execution & verification. Root cause confirmed across **4 files, 6 call sites** (`grep -rn "confirm(\|alert(" frontend/src` minus false positives like `confirmPassword`/`onConfirm`) — this is one repeated pattern, not a single-screen issue.

**Root cause:** every destructive-action confirmation and every one-shot notice in the app currently calls the browser's native, synchronous `window.confirm()` / `window.alert()`:
```tsx
const handleDelete = (id: string) => {
  if (!confirm("Delete this entry? This cannot be undone.")) return;
  // ...
};
```
Native `confirm`/`alert` block the JS event loop, render as an unstyled OS-chrome dialog that can't match the app's light/dark theme or `THEME_CONFIGS` accent color, can't be positioned/animated like every other modal in this app (`CoreEntityFormModal`, `DepartmentFormModal`, `MasterDataManagementModal` all share the same dark-backdrop/rounded-xl/bordered card chrome), and are awkward or outright suppressed in embedded/automated/iframed contexts (browsers increasingly auto-dismiss repeated `confirm()` calls, and Playwright-driven QA has to special-case a `page.on('dialog', ...)` listener just to click through them instead of interacting with real DOM).

**Fix approach:** build one shared, promise-based confirm/info modal system so call sites `await` a real answer instead of getting a blocking return value — same "centralize the copy-pasted pattern into one hook + one component" shape this repo already used for `useFlashStatus` + `StatusToast` (see `todos/Save_Status_Toast_No_Layout_Shift.md`) and for `NumericInput` (see `todos/Numeric_Input_Cannot_Clear_Zero_Fix.md`). Because a React component can't synchronously block like `window.confirm()` does, this needs a provider mounted once near the app root that resolves a `Promise<boolean>` (confirm) or `Promise<void>` (info) when the user clicks a button, exposed to the rest of the app via a hook — not a per-screen local `isOpen` state, since only one confirm/info dialog is ever open at a time app-wide.

**Affected files:**
- `frontend/src/app/(dashboard)/core-shared/page.tsx:457` — `handleDeleteRecord` (generic catalog row delete, added most recently)
- `frontend/src/components/workforce/tabs/ContractHistoryTab.tsx:162` — `alert("Printing contract...")` (info, not confirm)
- `frontend/src/components/workforce/settings/PolicySettingsModal.tsx:295,327,360` — `handleDeleteAlTier`, `handleDeleteSnTier`, `handleDeleteTaxBracket` (3 separate confirms, same file)
- `frontend/src/components/admin/MasterDataManagementModal.tsx:236` — `handleDelete` (positions/grades/skills delete)

---

## Task 1: Shared Confirm/Info Modal Component
- [x] **File**: `frontend/src/components/ui/ConfirmDialog.tsx` (new)
- [x] **Description**: Purely presentational — `<ConfirmDialog open title message confirmLabel cancelLabel? variant="confirm" | "info" danger? onConfirm onCancel? />`. Match the existing modal chrome exactly (see `CoreEntityFormModal.tsx`/`DepartmentFormModal.tsx`): `fixed inset-0 z-50 bg-black/65 backdrop-blur-xs` overlay, `bg-white dark:bg-slate-950 border ... rounded-xl` card, header with icon + title + close `X`, footer buttons right-aligned. `variant="confirm"` renders Cancel + Confirm buttons (Confirm styled `bg-rose-600 hover:bg-rose-500` text-white when `danger` is set, otherwise the screen's `themeConfig.bgButton` accent); `variant="info"` renders a single acknowledgement button and no Cancel. Reuse `AlertCircle`/`CheckCircle2`/`X` from `lucide-react` for icons, consistent with `CoreEntityFormModal`'s error banner styling.
- [x] **Status**: DONE.

---

## Task 2: Promise-Based Provider + Hooks
- [x] **File**: `frontend/src/hooks/useConfirmDialog.tsx` (new — `.tsx` because it exports the provider component alongside the hooks, same as other provider+hook pairs in this codebase)
- [x] **Description**: `ConfirmDialogProvider` (mounted once, holds the single current dialog's state + its pending resolver in a ref) rendering one `<ConfirmDialog>` from Task 1. Exposes two hooks via context:
  - `useConfirm()` → `(opts: { title: string; message: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean }) => Promise<boolean>` — resolves `true`/`false` on Confirm/Cancel/backdrop-dismiss. Drop-in semantic replacement for `if (!confirm(...)) return;` via `if (!(await confirm({...}))) return;`.
  - `useAlertDialog()` → `(opts: { title: string; message: string }) => Promise<void>` — resolves once the single button is clicked. Drop-in replacement for `alert(...)`.
  Only one dialog can be queued at a time (matches how `confirm`/`alert` behaved) — a second call while one is open should queue behind it or reject with a clear dev error, not silently clobber the pending resolver's Promise.
- [x] **Status**: DONE.

---

## Task 3: Mount the Provider
- [x] **File**: `frontend/src/app/providers.tsx`
- [x] **Description**: Wrap `children` with `<ConfirmDialogProvider>` inside the existing `<QueryClientProvider>`, same one-time-mount pattern already used there for react-query.
- [x] **Status**: DONE.

---

## Task 4: `core-shared/page.tsx`
- [x] **File**: `frontend/src/app/(dashboard)/core-shared/page.tsx`
- [x] **Description**: In `handleDeleteRecord` (line ~457), replace `if (!confirm(...)) return;` with `const ok = await confirm({ title: "Delete Entry", message: \`Delete this ${entity.name} entry? This cannot be undone.\`, confirmLabel: "Delete", danger: true }); if (!ok) return;` — function becomes `async`, caller (`onClick`) wraps in a no-await-needed arrow (`onClick={() => handleDeleteRecord(...)}` already works with an async handler).
- [x] **Status**: DONE.

---

## Task 5: `ContractHistoryTab.tsx`
- [x] **File**: `frontend/src/components/workforce/tabs/ContractHistoryTab.tsx`
- [x] **Description**: Line ~162, replace `onClick={() => alert("Printing contract...")}` with `onClick={() => alertDialog({ title: "Print Contract", message: "Printing contract..." })}` via `useAlertDialog()`.
- [x] **Status**: DONE.

---

## Task 6: `PolicySettingsModal.tsx`
- [x] **File**: `frontend/src/components/workforce/settings/PolicySettingsModal.tsx`
- [x] **Description**: Replace all 3 confirms (`handleDeleteAlTier` line 295, `handleDeleteSnTier` line 327, `handleDeleteTaxBracket` line 360) with `useConfirm()`, each function becoming `async`, same `danger: true` styling (all three are destructive tier/bracket deletes).
- [x] **Status**: DONE.

---

## Task 7: `MasterDataManagementModal.tsx`
- [x] **File**: `frontend/src/components/admin/MasterDataManagementModal.tsx`
- [x] **Description**: Line ~236, replace `handleDelete`'s `confirm(...)` with `useConfirm()`, `danger: true`.
- [x] **Status**: DONE.

---

## Task 8: Verification
- [x] **Frontend TypeScript Compiler**: `npx tsc --noEmit` (expect 0 errors).
- [x] **Frontend ESLint Check**: `npm run lint` (expect 0 errors).
- [x] **Manual check**: trigger each of the 6 replaced call sites (5 confirms, 1 info) and confirm: no native browser dialog appears anywhere in the app; the themed modal opens, matches light/dark mode, Cancel/backdrop-click resolves `false` without side effects, Confirm/OK resolves and proceeds; only one dialog is ever visible at a time even if two are triggered back-to-back.
- [x] **Grep re-check**: `grep -rn "window\.confirm\|window\.alert\|[^.]confirm(\|[^.]alert(" frontend/src` (excluding `confirmPassword`/`onConfirm`/etc. false positives) returns zero remaining native-dialog call sites.
- [x] **Status**: DONE.
