# MOD-02 Task 08: Frontend Design System Alignment (Redesign to MOD-01 Standard)

**Module:** MOD-02 Roster & Shift Management
**Depends on:** Tasks 04–07 (all shipped as "Complete") — this task does not add features or change data/API contracts, it restyles existing screens.
**Design Reference:** MOD-01's established pattern — [`EmployeeDetailPage.tsx`](../../frontend/src/components/workforce/EmployeeDetailPage.tsx), [`PlantDetailPage.tsx`](../../frontend/src/components/core-shared/PlantDetailPage.tsx), [`CoreEntityFormModal.tsx`](../../frontend/src/components/admin/CoreEntityFormModal.tsx), [`ConfirmDialog.tsx`](../../frontend/src/components/ui/ConfirmDialog.tsx), [`SearchableSelect.tsx`](../../frontend/src/components/ui/SearchableSelect.tsx), [`lib/theme.ts`](../../frontend/src/lib/theme.ts)
**Status:** Complete
**Target Execution:** Micro-Tasks for `deep-gemma`

---

## Overview

MOD-02's roster screens were built by a separate pass (`deep-gemma`, Tasks 04–07) as a self-contained visual system — internally consistent, but never wired into the shared design-system files MOD-01 uses everywhere else (`lib/theme.ts`, `SearchableSelect`, `ConfirmDialog`, the header-card + underline-tab shell, mono-label typography, skeleton loaders). The result: roster pages look and behave like a different, less polished product bolted onto the app. This task brings MOD-02's frontend up to MOD-01's professional bar **without changing any behavior, data flow, or API contracts** — it is a pure restyle/refactor pass.

Audit basis (file:line references below were verified against current code):

| Shared primitive | MOD-01 usage | MOD-02 usage |
|---|---|---|
| `lib/theme.ts` / `useThemeConfig` | 22 files | 0 files |
| `components/ui/SearchableSelect.tsx` | 2 form modals | 0 files |
| `components/ui/ConfirmDialog.tsx` | 6+ call sites | 0 files |
| Header-card + underline-tabs shell | `EmployeeDetailPage.tsx`, `PlantDetailPage.tsx` | none (3 different tab styles instead) |
| `animate-pulse` skeletons | 4+ files | 0 files (1 spinner only) |

---

## Granular Micro-Tasks for `deep-gemma`

### Micro-Task 1: Route colors through `useThemeConfig` instead of hardcoded `blue-*`
- **Target Files**: `RosterToolbar.tsx`, `RosterPublishModal.tsx`, `ShiftTypeConfigModal.tsx`, `RosterGridTable.tsx`, `RosterBulkAssignModal.tsx`, `ShiftAssignmentModal.tsx`, `BulkShiftAssignmentWizard.tsx`, `RosterConflictReportScreen.tsx`, `OTAuthorizationQueue.tsx`, `ShiftSwapQueue.tsx`, `HolidaySwapManagerModal.tsx`
- **Specification**:
  - Replace hardcoded `bg-blue-600`/`text-blue-600`/`border-blue-*` primary-action classes (e.g. `RosterToolbar.tsx:146`, `RosterPublishModal.tsx:92`, `ShiftTypeConfigModal.tsx:103`) with `themeConfig.bgButton`/`textAccent`/`borderAccent`/`bgSoft`/`ringFocus` from `useThemeConfig()`, matching `CoreEntityFormModal.tsx:249` / `ConfirmDialog.tsx:44`.
  - `ShiftTypeConfigModal.tsx:32` — replace the raw `useState("#3B82F6")` default hex with a themed default (or keep hex only for the user-facing shift-color picker itself, since that one is legitimately free-form per shift, not a UI accent — do not theme-ify data the user is choosing).
  - Leave the free-form shift-color swatches (`RosterToolbar.tsx:204`, `RosterShiftCell.tsx:143`, `RosterGridTable.tsx:181`, `ShiftAssignmentModal.tsx:130`, `BulkShiftAssignmentWizard.tsx:240`, `ShiftTypeConfigModal.tsx:120`) as inline `style={{ backgroundColor: st.color_hex }}` — these render admin-configured per-shift colors, not app theme accents, so they are correctly out of scope for theming. Do not touch them.
  - `RosterShiftCell.tsx:56-63` — replace the string-prefix-based ad hoc badge coloring (indigo/sky/amber by shift-code prefix) with a documented, single mapping table (day/night/OT categories) reusing the same restrained status-color scoping MOD-01 uses in `EmployeeDetailPage.tsx:242-247`.
  - `RosterToolbar.tsx:197-200` — replace the inline hex+alpha-suffix technique for the active filter pill with a Tailwind class pair (e.g. `bg-{accent}-50 text-{accent}-700`) consistent with how MOD-01 renders active-filter chips elsewhere.

### Micro-Task 2: Replace native `<select>` pickers with `SearchableSelect`
- **Target Files**: `RosterToolbar.tsx`, `RosterBulkAssignModal.tsx`, `ShiftSwapModal.tsx`
- **Specification**:
  - `RosterToolbar.tsx:160-171` (department filter) → `SearchableSelect`.
  - `RosterBulkAssignModal.tsx:97-108` (shift type picker) → `SearchableSelect`.
  - `ShiftSwapModal.tsx:88-99`, `118-128`, `145-155` (employee picker + two shift pickers) → `SearchableSelect`, matching the usage pattern already established in `DepartmentFormModal.tsx` / `ProductionLineFormModal.tsx`.
  - Verify keyboard nav and clear/empty states behave the same as MOD-01's existing `SearchableSelect` call sites — no new component variant needed.

### Micro-Task 3: Standardize modal chrome via `ConfirmDialog` and shared header/footer bands
- **Target Files**: `RosterBulkAssignModal.tsx`, `ShiftAssignmentModal.tsx`, `RosterPublishModal.tsx`, `ShiftTypeConfigModal.tsx`, `OTAuthorizationQueue.tsx`, `ShiftSwapQueue.tsx`
- **Specification**:
  - Replace the module-wide backdrop `bg-slate-900/60 backdrop-blur-sm` (`RosterBulkAssignModal.tsx:73`, `ShiftAssignmentModal.tsx:64`, `RosterPublishModal.tsx:33`, `ShiftTypeConfigModal.tsx:69`) with MOD-01's `bg-black/65 backdrop-blur-xs` (`ConfirmDialog.tsx:50`).
  - Give every modal header/footer the banded treatment MOD-01 uses: `bg-slate-50 dark:bg-slate-900 border-b` header with icon chip + X button, `bg-slate-50 ... border-t` footer with right-aligned buttons (`ConfirmDialog.tsx:58-103`) — currently these are flat/transparent (`RosterBulkAssignModal.tsx:75` header, `:195` footer).
  - `OTAuthorizationQueue.tsx:221-260` and `ShiftSwapQueue.tsx:255-289` are two near-duplicate hand-rolled reject-reason dialogs with no header bar, icon chip, or X-close. Replace both with `ConfirmDialog` (its existing props should cover a reason-textarea variant; extend `ConfirmDialog` with an optional textarea slot if needed rather than hand-rolling a third variant) — this removes ~70 lines of copy-pasted markup.

### Micro-Task 4: Adopt the header-card + underline-tabs shell on roster pages
- **Target Files**: `roster/page.tsx`, `roster/queues/page.tsx`, `roster/conflicts/page.tsx`, `roster/config/page.tsx`, `HolidaySwapManagerModal.tsx`
- **Specification**:
  - `roster/queues/page.tsx:77-103` uses filled pill-button tabs; `HolidaySwapManagerModal.tsx:59-82` uses a third, amber-tinted pill style. Consolidate both onto the `border-b-2` underline-tab convention from `EmployeeDetailPage.tsx:398-415` — one tab idiom module-wide.
  - `roster/page.tsx:197`, `config/page.tsx:19`, `conflicts/page.tsx:61`, `queues/page.tsx:34` each wrap content in `className="flex-1 p-6 space-y-6 max-w-[1600px] mx-auto pb-24"`. The dashboard shell (`app/(dashboard)/layout.tsx:17`) already applies `p-6` — drop the duplicate `p-6`, the `max-w-[1600px]` clamp, and the `pb-24` magic-number gutter so roster pages match every other module's width/gutter (`core-shared/page.tsx:924`'s bare `space-y-5`).

### Micro-Task 5: Typography — align headings and form labels with MOD-01
- **Target Files**: all four `roster/*/page.tsx`, `RosterBulkAssignModal.tsx`, `ShiftAssignmentModal.tsx`
- **Specification**:
  - Page titles: change `text-2xl font-extrabold ... tracking-tight` (repeated in `roster/page.tsx:210` and the other 3 pages) to MOD-01's `text-xl sm:text-2xl font-bold` (`EmployeeDetailPage.tsx:261`).
  - Form field labels: change plain `font-bold text-slate-700` labels (`RosterBulkAssignModal.tsx:94`, `ShiftAssignmentModal.tsx:98`) to MOD-01's micro-label convention `text-[10px] font-mono font-semibold uppercase tracking-wider` (`CoreEntityFormModal.tsx:153`).
  - Normalize button radius/weight across MOD-02's own files — pick one recipe (`rounded-lg`, matching MOD-01's `px-3.5 py-1.5 text-xs font-semibold rounded-lg`) instead of the current mix of `rounded-lg`/`rounded-xl` and `font-medium`/`font-semibold`/`font-bold`/`font-extrabold` seen across `RosterToolbar.tsx`, `BulkShiftAssignmentWizard.tsx:391`, and others.

### Micro-Task 6: Loading and empty states
- **Target Files**: `OTAuthorizationQueue.tsx`, `ShiftSwapQueue.tsx`, `HolidaySwapManagerModal.tsx`, `RosterConflictReportScreen.tsx`
- **Specification**:
  - Replace bare loading text (`OTAuthorizationQueue.tsx:116-119` "Loading OT requests...", `ShiftSwapQueue.tsx:141-146`, `HolidaySwapManagerModal.tsx:88`, `RosterConflictReportScreen.tsx:132-135`) with `animate-pulse` skeleton rows matching MOD-01's convention (see `RegistryToolbar.tsx`, `DocumentVaultTab.tsx`, `BulkImportWizard.tsx` for the pattern), or at minimum the `Loader2` spinner treatment already used correctly in `RosterGridTable.tsx:43-49`.
  - Bring the bare one-line empty states (`OTAuthorizationQueue.tsx:120-125`, `ShiftSwapQueue.tsx:147-152`, `HolidaySwapManagerModal.tsx:89-92`) up to the icon + heading + subtext pattern already done correctly in `RosterGridTable.tsx:52-62` and `RosterConflictReportScreen.tsx:136-145` — use those two as the in-module reference so all empty states in the roster module look the same.

### Micro-Task 7: Remove orphaned duplicate component
- **Target File**: `components/roster/BulkShiftAssignmentWizard.tsx`
- **Specification**:
  - This 436-line 4-step wizard is never imported anywhere (confirmed via grep) and duplicates `RosterBulkAssignModal.tsx`'s job with a different UI. Decide which is canonical (recommend keeping `RosterBulkAssignModal.tsx` since it's the one actually wired into `roster/page.tsx`) and delete the other, or wire the wizard in if product wants the multi-step flow instead — do not leave both in the tree.

### Micro-Task 8: Roster grid responsiveness and the dead List/Calendar toggle
- **Target Files**: `RosterGridTable.tsx`, `RosterToolbar.tsx`, `roster/page.tsx`
- **Specification**:
  - `RosterToolbar.tsx:28-29,106-131` renders a List/Calendar view-mode toggle that `roster/page.tsx` never reads — only the grid ever renders. Either remove the dead toggle UI or implement the alternate view; a non-functional control is worse than none for a "professional" bar.
  - `RosterGridTable.tsx:66-80` — grid overflows horizontally below ~1000px with only a sticky first column and no responsive collapse. At minimum add a horizontal-scroll affordance (shadow/gradient edge indicating more columns) consistent with any existing wide-table pattern in MOD-01; a stacked/condensed mobile layout is out of scope unless product requests it.
  - `BulkShiftAssignmentWizard.tsx:226` and `ShiftAssignmentModal.tsx:116` shift-type grids use bare `grid-cols-2` with no responsive breakpoints — add `sm:`/`md:` variants so options don't crowd on narrow modal widths.

### Micro-Task 9: Trilingual label parity in Shift Type config
- **Target File**: `components/admin/ShiftTypeConfigModal.tsx`
- **Specification**:
  - `ShiftTypeConfigModal.tsx:174-183` has a Khmer name field but no Chinese name field, despite the MOD-02 master plan requiring EN/KH/ZH labels for shift codes. Add a Chinese name input alongside the existing Khmer one, same field styling.
  - Surface the native name (Khmer/Chinese) in `RosterGridTable.tsx` shift cells using the same "Native:" badge convention `EmployeeDetailPage.tsx:265-271` uses for employee names, rather than only ever showing `emp.full_name` / the English shift code.

---

## Explicitly Not Changing

- No new backend endpoints, no schema changes, no changes to CBA validation logic, roster generation, publishing lifecycle, or any API contract from Tasks 01–03.
- No behavior changes to filters, wizards, or approval flows beyond the modal-chrome/component-swap described above — this is a visual/consistency pass, not a feature pass.
- Free-form, user-chosen colors (shift-type `color_hex` swatches and pickers) stay as hex-driven inline styles — only *app-accent* colors (buttons, active states, focus rings) move onto `useThemeConfig`.
