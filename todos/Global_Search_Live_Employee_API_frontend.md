# Global Search: Live Database Employee Search API Integration

Design spec and micro-task breakdown for updating `GlobalSearch.tsx` to search against the live backend `/api/v1/workforce/employees` API instead of hardcoded sample employees.

---

## 1. Requirements

- **File**: `frontend/src/components/layout/GlobalSearch.tsx`
- **Live Database Search**:
  - Removed hardcoded `EMPLOYEES_SAMPLE`.
  - Used debounced search query (250ms) with `fetchEmployees({ search: debouncedQuery, page_size: 8 })` via `@tanstack/react-query`.
  - Displays actual database employees matching `empCode` (e.g. `EMP-00049`), `badgeNo`, `name`, `department`, or `position`.
  - Clicking an employee result routes directly to `/workforce/employees/${emp.id}`.
  - Combines live employee matches with Master Data, Departments, Plants, and Policy Settings catalog items.
  - Displays loading spinner indicator when fetching live search results.

---

## 2. Micro-Task Breakdown

- [x] **Task 1: Live Search Hook & Integration (`frontend/src/components/layout/GlobalSearch.tsx`)**
  - Implemented debounced live employee search using `fetchEmployees`.
  - Displayed employee cards with real `empCode`, `name`, `deptName`, and `position`.
  - Direct navigation to `/workforce/employees/${id}` on click.
  - Retained plant, department, master data, and policy settings catalog search.
  - **Status**: DONE.

- [x] **Task 2: Verification**
  - Ran `npx tsc --noEmit` and `npm run lint`.
  - Verified live database searching for `EMP-00049`, names, and departments.
  - **Status**: DONE.

---

## 3. Verification

- [x] `npx tsc --noEmit` (**PASS**)
- [x] `npm run lint` (**PASS - 0 errors**)
- [x] Verified live API results and direct routing to `/workforce/employees/${id}`.
