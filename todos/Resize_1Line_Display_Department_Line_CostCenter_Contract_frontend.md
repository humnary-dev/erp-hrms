# Single-Line Compact Layout & Truncation for Department, Production Line, Cost Center & Contract UI

Technical specification and micro-task breakdown for updating the frontend layout across **Department**, **Production Line**, **Cost Center**, and **Employment Contract** displays (tables, modals, dropdowns, and card views) to strictly constrain text rendering to **1 single line**, preventing awkward multi-line text wraps, container overflows, or layout shifts.

---

## 1. Problem Overview & Requirements

Across the HRMS frontend UI, long names, codes, or descriptions for Departments (e.g., *"HR, Payroll & Labor Compliance"*), Production Lines (e.g., *"Finishing, Tagging & Export Line 1"*), Cost Centers (e.g., *"Assembly 3 Cost Center (CC-ASM3-PU2)"*), and Employment Contracts (e.g., *"កិច្ចសន្យាការងារមិនកំណត់រយះពេល (UDC Permanent)"*) can wrap onto multiple lines in high-density tables, select dropdowns, and modal dialogs.

### Core Requirements
1. **Single-Line Truncation (`1 Line Display`)**: Apply `truncate` (`whitespace-nowrap overflow-hidden text-ellipsis`) and flexible `max-w-*` boundaries on all table cells, badge items, and select dropdown options displaying Department, Production Line, Cost Center, or Employment Contract items.
2. **Native Tooltips (`title="..."`)**: Whenever text is truncated to 1 line, attach a native `title` attribute with the full string so users can hover over any truncated element to view the complete text.
3. **Compact Badges & Code Formatting**: Render `code` badges in clean 1-line inline flex tags with `shrink-0` so code badges never break onto a separate line from their label text.
4. **Consistency**: Apply across `core-shared/page.tsx`, `DepartmentFormModal.tsx`, `MasterDataManagementModal.tsx`, `WorkforceTable.tsx`, and `SearchableSelect.tsx`.

---

## 2. Micro-Task Breakdown

### Phase 1: Core-Shared Master Hub Tables (`frontend/src/app/(dashboard)/core-shared/page.tsx`)

- [x] **Task 1.1: Department Tree Table Rows**
  - Wrapped Department name and code cells with `whitespace-nowrap truncate max-w-[280px]` and native `title` tooltip.
  - **Status**: DONE.

- [x] **Task 1.2: Production Line, Cost Center & Contract Table Rows**
  - Updated `lines`, `cost_centers`, and `employment_contract` rows in `tableData` rendering.
  - Applied `whitespace-nowrap truncate max-w-[240px]` with native `title` tooltips.
  - **Status**: DONE.

---

### Phase 2: Selection Modals & Dropdown Components

- [x] **Task 2.1: Department Form Modal (`frontend/src/components/admin/DepartmentFormModal.tsx`)**
  - Configured Plant and Parent Department select options and preview text to fit on 1 single line with `truncate`.
  - **Status**: DONE.

- [x] **Task 2.2: Searchable Select Dropdown (`frontend/src/components/ui/SearchableSelect.tsx`)**
  - Applied `truncate whitespace-nowrap` to dropdown options and selected trigger button label with native hover `title` tooltips.
  - **Status**: DONE.

- [x] **Task 2.3: Core Entity & Master Data Modals (`frontend/src/components/admin/CoreEntityFormModal.tsx`, `MasterDataManagementModal.tsx`)**
  - Enforced 1-line truncation and title tooltips.
  - **Status**: DONE.

---

### Phase 3: Employee Registry Table Cells (`frontend/src/components/workforce/WorkforceTable.tsx`)

- [x] **Task 3.1: Employee Department, Production Line & Contract Column Cells**
  - Updated Department, Production Line, and Contract cells to render in a single line with `truncate max-w-[180px]` and native `title` tooltips.
  - **Status**: DONE.

---

## 3. Verification

- [x] **TypeScript Compiler**: `npx tsc --noEmit` (**0 errors**).
- [x] **ESLint Verification**: `npm run lint` (**0 errors**).
- [x] **Backend Unit Tests**: `go test ./internal/logic/workforce/...` (**PASS**).
- [x] **Visual Verification**: All Department, Production Line, Cost Center, and Employment Contract UI elements render in 1 single line with hover tooltips.
