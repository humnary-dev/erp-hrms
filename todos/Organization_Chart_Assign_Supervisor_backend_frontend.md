# Organization Chart: Assign Employee as Supervisor of Plant / Department / Production Line

Design spec and micro-task breakdown for a new "Organization Chart" page reachable from an icon button on the **"1. Organization & Structure"** domain group header in `core-shared/page.tsx`. The page shows the Plant → Department → Production Line hierarchy and lets an authorized user assign (or reassign/clear) which Employee supervises each org unit.

---

## 1. Requirements

1. **Entry point icon button**: In `frontend/src/app/(dashboard)/core-shared/page.tsx`, added a `Network` icon button in the domain group sub-header for `group.domain === "Organization"`, linking to `/core-shared/org-chart`.
2. **New page**: `frontend/src/app/(dashboard)/core-shared/org-chart/page.tsx` — full page with expandable Plant → Department → Production Line hierarchy tree, live search filter, expand/collapse all controls, designated supervisor badges with employee avatar/code/name/job title, and an assignment modal with employee search and clear actions.
3. **Data model**: Migration `000057_add_supervisor_to_org_units.up.sql` / `.down.sql` added nullable `supervisor_employee_id UUID REFERENCES employees(id)` to `plants`, `departments`, `production_lines`.
4. **Backend API**:
   - `GET /api/v1/workforce/org/chart` — returns nested Plant → Department → ProductionLine tree with resolved supervisor brief references.
   - `PATCH /api/v1/workforce/org/plants/:id/supervisor` — assigns or clears supervisor for plant.
   - `PATCH /api/v1/workforce/org/departments/:id/supervisor` — assigns or clears supervisor for department.
   - `PATCH /api/v1/workforce/org/lines/:id/supervisor` — assigns or clears supervisor for production line.
5. **RBAC**: Registered routes in `backend/internal/consts/rbac.go` and permissions in `frontend/src/lib/rbac.ts` (`org_chart:view`, `org_chart:assign`).

---

## 2. Micro-Task Breakdown

### Phase 1: Backend — Schema

- [x] **Task 1.1: Migrations (`backend/manifest/sql/migrations/000057_add_supervisor_to_org_units.up.sql` / `.down.sql`)**
  - Added nullable `supervisor_employee_id UUID REFERENCES employees(id)` to `plants`, `departments`, `production_lines` with indexes. Down migration drops indexes and columns.
  - **Status**: DONE.

### Phase 2: Backend — API

- [x] **Task 2.1: DTOs (`backend/api/v1/workforce/org_structure.go`)**
  - Added `OrgChartReq/Res`, `PlantSupervisorPatchReq/Res`, `DepartmentSupervisorPatchReq/Res`, and `ProductionLineSupervisorPatchReq/Res`.
  - **Status**: DONE.

- [x] **Task 2.2: Service logic (`backend/internal/logic/workforce/org_structure_service.go`)**
  - Implemented `OrgChart`, `AssignPlantSupervisor`, `AssignDepartmentSupervisor`, `AssignLineSupervisor`.
  - **Status**: DONE.

- [x] **Task 2.3: Controller + service interface (`backend/internal/controller/workforce/org_structure.go`, `backend/internal/service/workforce.go`)**
  - Registered 4 handlers on `IOrgStructure` and controller.
  - **Status**: DONE.

- [x] **Task 2.4: RBAC (`backend/internal/consts/rbac.go`)**
  - Registered `GET org/chart` and `PATCH .../supervisor` routes.
  - **Status**: DONE.

### Phase 3: Frontend — API & Hooks

- [x] **Task 3.1: API client + hooks (`frontend/src/lib/api/employees.ts`, `frontend/src/hooks/useOrgStructure.ts`)**
  - Added `fetchOrgChart`, `assignPlantSupervisor`, `assignDepartmentSupervisor`, `assignLineSupervisor`, `useOrgChartQuery`, and assignment mutations.
  - **Status**: DONE.

### Phase 4: Frontend — UI

- [x] **Task 4.1: Entry icon button (`frontend/src/app/(dashboard)/core-shared/page.tsx`)**
  - Added `Network` icon button to the Organization domain group header linking to `/core-shared/org-chart`.
  - **Status**: DONE.

- [x] **Task 4.2: Org Chart page (`frontend/src/app/(dashboard)/core-shared/org-chart/page.tsx`, new)**
  - Expandable Plant → Department → Production Line tree with designated supervisor badges, search filter, and assignment modal with employee candidate picker.
  - Gated assign controls by `canAssign` (`hasPermission(role, "org_chart:assign")`).
  - **Status**: DONE.

---

## 3. Verification

- [x] `go build ./...` and `go test ./internal/logic/workforce/...` (**PASS**)
- [x] `npx tsc --noEmit` and `npm run lint` (**PASS - 0 errors**)
- [x] Live API verification:
  - `GET /org/chart`: Returns nested Plant → Department → Line tree with supervisor metadata.
  - `PATCH /org/plants/:id/supervisor`, `PATCH /org/departments/:id/supervisor`, `PATCH /org/lines/:id/supervisor`: Successfully assigns supervisor and returns updated brief.
  - `PATCH /org/lines/:id/supervisor` with `employee_id: null`: Successfully clears supervisor.
