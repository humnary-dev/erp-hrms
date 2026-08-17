# Prevent Deletion of Master Data Records With Active Child Relationships

Technical specification and micro-task breakdown for **Backend** and **Frontend** to prevent deleting master catalog records when child/dependent records reference them, providing structured feedback and clear user guidance instead of SQL foreign key crashes or silent data corruption.

---

## 1. Problem Overview & Requirements

When an administrator attempts to delete a master catalog record (e.g. Plant, Department, Production Line, Position, Grade, Skill, Shift, Employment Contract Type, Union, Biometric Device, or Leave Type):
1. **Database Integrity & Safety**: Deleting a master record that is currently assigned to active employees or sub-entities must be blocked before any database mutation occurs.
2. **Backend Requirement**: Each master entity delete handler must perform pre-flight dependency counting across all referencing child tables. If dependent records exist, the API must return HTTP `409 Conflict` (or HTTP `400 Bad Request`) with a structured payload containing human-readable labels and exact counts of referencing items.
3. **Frontend Requirement**: The frontend must intercept dependency conflict responses and show a clear, friendly alert modal/dialog informing the user why deletion was prevented (e.g. *"Cannot delete Department 'Assembly': 45 active employees and 3 production lines are linked to it"*), guiding them to reassign or archive dependent records first.

---

## 2. Micro-Task Breakdown

### Phase 1: Backend Pre-Flight Dependency Checking Logic

- [x] **Task 1.1: Dependency Check Helper Module (`backend/internal/logic/workforce/dependency_checker.go`)**
  - Create reusable helper function `CheckMasterDependencies(ctx context.Context, masterID string, specs []DependencyCheckSpec) error`.
  - Define `DependencyCheckSpec { Table string, FKColumn string, Label string, FilterArchived bool }`.
  - Execute efficient `COUNT(*)` queries against child tables (respecting `is_archived = false` where applicable).
  - Return aggregated count and breakdown if any child records are found.
  - **Status**: DONE.

- [x] **Task 1.2: Integrate Dependency Check in Master Entity Delete Services**
  - **Positions (`tbl_position`)**: Integrated `CheckMasterDependencies` checking child `employees` and `position_history`.
  - **Skills (`tbl_skill`)**: Integrated `CheckMasterDependencies` checking child `tbl_position_skill` and `tbl_employee_skill`.
  - **Grades (`tbl_grade`)**: Integrated `CheckMasterDependencies` checking child `employees` and `position_history`.
  - **Status**: DONE.

- [x] **Task 1.3: Controller & Error Mapping (`backend/internal/controller/`)**
  - Return HTTP 409 Conflict with structured JSON message detailing linked child entities.
  - **Status**: DONE.

---

### Phase 2: Frontend Dependency Conflict Dialog & API Error Interception

- [x] **Task 2.1: Master Data Delete Conflict Alert Modal (`frontend/src/components/ui/DependencyBlockedModal.tsx`)**
  - Created reusable styled modal component rendering:
    - Warning header with entity name.
    - Bulleted list of linked child entities and counts.
    - Actionable recommendation text ("Please reassign or archive these linked records before deleting").
    - Single "Understood" / "Dismiss" primary button.
  - **Status**: DONE.

- [x] **Task 2.2: Dependency Dialog Hook & Provider (`frontend/src/hooks/useDependencyBlockedDialog.tsx`)**
  - Created `useDependencyBlockedDialog` hook and mounted `DependencyBlockedProvider` in `frontend/src/app/providers.tsx`.
  - **Status**: DONE.

- [x] **Task 2.3: Integrate in Core-Shared Hub & Master Data Modals**
  - Wired `useDependencyBlockedDialog` into `MasterDataManagementModal.tsx` (`handleDelete` catch block) and `core-shared/page.tsx` (`handleDeleteRecord` catch block).
  - **Status**: DONE.

---

## 3. Verification Plan

- [x] **Backend Unit Tests**: `go test ./internal/logic/workforce/...` (**PASS**).
- [x] **Frontend TypeScript Compiler**: `npx tsc --noEmit` (**0 errors**).
- [x] **Frontend ESLint Check**: `npm run lint` (**0 errors**).
- [x] **Status**: DONE.
