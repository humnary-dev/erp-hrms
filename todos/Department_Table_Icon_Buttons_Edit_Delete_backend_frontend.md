# Department: Convert Edit Button to Icon Button and Add Delete Icon Button

Design spec and micro-task breakdown for updating the department table in `core-shared/page.tsx` to render compact icon-only Edit and Delete action buttons, along with supporting backend delete logic with master dependency checks.

---

## 1. Requirements

1. **Frontend UI Transformation**:
   - In `core-shared/page.tsx` Department Tree table, replaced the text-heavy `<button><Edit2 /> Edit Entry</button>` with compact icon buttons matching production line action buttons:
     - **Edit Icon Button**: `<button title="Edit Department" className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 ..."><Edit2 className="w-3.5 h-3.5 text-blue-500" /></button>`
     - **Delete Icon Button**: `<button title="Delete Department" className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 ..."><Trash2 className="w-3.5 h-3.5 text-rose-500" /></button>`
   - Protected deletion with `useConfirm` modal and handled relational dependency errors with `useDependencyBlockedDialog`.
   - Refresh department tree query on successful deletion.

2. **Backend Deletion & Relational Integrity**:
   - Added `DELETE /api/v1/workforce/org/departments/:id` endpoint.
   - Enforce master dependency validation (`CheckMasterDependencies`) against:
     - `employees.department_id` (active employees)
     - `departments.parent_department_id` (sub-departments / child departments)
     - `production_lines.department_id` (production lines belonging to this department)
   - Added RBAC permission for `DELETE:/api/v1/workforce/org/departments/:id` to `RoleHRAdmin, RoleSystemAdmin`.

---

## 2. Micro-Task Breakdown

### Phase 1: Backend — Department Deletion Endpoint

- [x] **Task 1.1: DTOs (`backend/api/v1/workforce/org_structure.go`)**
  - Added `DepartmentDeleteReq` and `DepartmentDeleteRes` for `DELETE /org/departments/:id`.
  - **Status**: DONE.

- [x] **Task 1.2: Service Logic (`backend/internal/logic/workforce/org_structure_service.go`)**
  - Implemented `DeleteDepartment(ctx, req)` with `CheckMasterDependencies` against `employees`, `departments` (parent_department_id), and `production_lines`.
  - Deleted row from `departments` table.
  - **Status**: DONE.

- [x] **Task 1.3: Controller & Service Interface (`backend/internal/controller/workforce/org_structure.go`, `backend/internal/service/workforce.go`)**
  - Exposed `DeleteDepartment` on `OrgStructureService` and wired controller handler.
  - **Status**: DONE.

- [x] **Task 1.4: RBAC Permissions (`backend/internal/consts/rbac.go`)**
  - Registered `"DELETE:/api/v1/workforce/org/departments/:id": {RoleHRAdmin, RoleSystemAdmin}`.
  - **Status**: DONE.

### Phase 2: Frontend — API & Mutation Hook

- [x] **Task 2.1: API Client & Hook (`frontend/src/lib/api/employees.ts`, `frontend/src/hooks/useOrgStructure.ts`)**
  - Exported `deleteDepartment(id: string)` and `useDeleteDepartmentMutation()`.
  - **Status**: DONE.

### Phase 3: Frontend — UI Table Transformation

- [x] **Task 3.1: Icon Buttons in Department Table (`frontend/src/app/(dashboard)/core-shared/page.tsx`)**
  - Updated department row actions to render side-by-side icon buttons for Edit (`<Edit2>`) and Delete (`<Trash2>`).
  - Added `canDeleteDepartment` with RBAC permission check.
  - Wired `handleDeleteDepartment(dept)` to trigger confirmation dialog and handle dependency blocked errors gracefully.
  - **Status**: DONE.

---

## 3. Verification

- [x] `go build ./...` and `go test ./internal/logic/workforce/...` (**PASS**)
- [x] `npx tsc --noEmit` and `npm run lint` (**PASS - 0 errors**)
- [x] Verified `DELETE /api/v1/workforce/org/departments/:id` blocks deletion with 409 if active employees or production lines are attached.
- [x] Verified `DELETE /api/v1/workforce/org/departments/:id` succeeds for standalone/leaf department.
