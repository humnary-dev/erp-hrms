# Mini Sidebar: Collapsible Mini Sidebar Icon & Toggle

Design spec and micro-task breakdown for adding a mini sidebar collapsible toggle and icon-only mini sidebar mode.

---

## 1. Requirements

- **Global Store (`frontend/src/store/useWorkforceStore.ts`)**:
  - Added `isSidebarCollapsed: boolean` (default `false`).
  - Added `setSidebarCollapsed: (collapsed: boolean) => void` and `toggleSidebarCollapsed: () => void`.
  - Persisted `isSidebarCollapsed` in `hrms-theme-storage`.
- **Sidebar Component (`frontend/src/components/layout/Sidebar.tsx`)**:
  - When collapsed:
    - Width contracts to `w-16` with smooth transition.
    - Header shows Factory logo and expand button (`PanelLeftOpen`).
    - Navigation renders centered icon-only buttons with floating tooltips and badges on hover.
    - Footer renders compact tenant icon.
  - When expanded:
    - Width expands to `w-64`.
    - Header includes collapse toggle icon button (`PanelLeftClose`).
    - Navigation renders full label + count badge.
- **Header Component (`frontend/src/components/layout/Header.tsx`)**:
  - Added a mini sidebar toggle icon button (`PanelLeft`) on the left of Header next to Global Search.

---

## 2. Micro-Task Breakdown

- [x] **Task 1: Store & State (`frontend/src/store/useWorkforceStore.ts`)**
  - Added `isSidebarCollapsed`, `setSidebarCollapsed`, and `toggleSidebarCollapsed` to Zustand store with local storage persistence.
  - **Status**: DONE.

- [x] **Task 2: Sidebar Mini Mode (`frontend/src/components/layout/Sidebar.tsx`)**
  - Added collapsible layout transitions between `w-64` and `w-16`.
  - Rendered icon-only mode with floating tooltips, brand icon, and toggle button.
  - **Status**: DONE.

- [x] **Task 3: Header Toggle Icon (`frontend/src/components/layout/Header.tsx`)**
  - Added mini sidebar toggle icon button on the left of Header.
  - **Status**: DONE.

- [x] **Task 4: Verification**
  - Ran `npx tsc --noEmit` and `npm run lint`.
  - **Status**: DONE.

---

## 3. Verification

- [x] `npx tsc --noEmit` (**PASS**)
- [x] `npm run lint` (**PASS - 0 errors**)
- [x] Verified smooth collapsing and expanding of sidebar with tooltips in mini mode.
