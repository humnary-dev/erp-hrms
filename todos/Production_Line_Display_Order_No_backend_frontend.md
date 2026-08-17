# Production Line: Add `display_order_no` for Manual List Ordering

Design spec and micro-task breakdown for adding a manual sort-order column to `production_lines` so
production line lists (dropdowns, the core-shared master data table, any future org-structure views)
render in a deliberate factory-floor order (e.g. Sewing Line A → B → C → D, not alphabetical) instead
of whatever order the DB happens to return rows in.

---

## 0. Current State

- `production_lines` now has `display_order_no INTEGER NOT NULL DEFAULT 0` added via migration `000051`.
- Backend endpoints for Production Lines (`GET/POST/PATCH/DELETE /api/v1/workforce/org/lines`) return rows sorted by `display_order_no ASC, code ASC`.

---

## 1. Requirements

1. **Migration**: `000051_add_display_order_no_to_production_lines.up.sql` added `display_order_no` and backfilled existing rows ordered by department and code.
2. **Sorting**: Production line queries sort by `display_order_no ASC, code ASC`.
3. **UI Label Rule**: Uses **"Display Order"** (via `formatLabel("display_order_no")` returning `"Display Order"`).

---

## 2. Micro-Task Breakdown

### Phase 1: Backend — Schema

- [x] **Task 1.1: Migration (`backend/manifest/sql/migrations/000051_add_display_order_no_to_production_lines.up.sql`)**
  - Added `display_order_no INTEGER NOT NULL DEFAULT 0`.
  - Backfilled existing rows with `ROW_NUMBER() OVER (PARTITION BY tenant_id, department_id ORDER BY code ASC)`.
  - Added `.down.sql` dropping the column.
  - Applied via `go run ./hack/migrate up` (**version=51 dirty=false**).
  - **Status**: DONE.

### Phase 2: Backend — List Endpoint

- [x] **Task 2.1: DTOs (`api/v1/workforce/org_structure.go`)**
  - Added `ProductionLineListReq`, `ProductionLineListRes`, `ProductionLineListItem`, `ProductionLineCreateReq`, `ProductionLineCreateRes`, `ProductionLinePatchReq`, `ProductionLinePatchRes`, `ProductionLineDeleteReq`, `ProductionLineDeleteRes`.
  - **Status**: DONE.

- [x] **Task 2.2: Service Logic (`internal/logic/workforce/org_structure_service.go`)**
  - Implemented `ProductionLineList`, `ProductionLineCreate`, `ProductionLinePatch`, `ProductionLineDelete`.
  - `ProductionLineList` sorts by `display_order_no ASC, code ASC`.
  - `ProductionLineDelete` enforces `CheckMasterDependencies` against child `employees`.
  - **Status**: DONE.

- [x] **Task 2.3: Controller + Routes (`internal/controller/workforce/org_structure.go`)**
  - Bound handlers to `/api/v1/workforce/org/lines`.
  - **Status**: DONE.

- [x] **Task 2.4: RBAC (`backend/internal/consts/rbac.go`)**
  - Added route permissions for `GET/POST/PATCH/DELETE /api/v1/workforce/org/lines`.
  - **Status**: DONE.

### Phase 3: Frontend

- [x] **Task 3.1: API Client (`frontend/src/lib/api/lines.ts`)**
  - Created `lines.ts` with `fetchProductionLines`, `createProductionLine`, `updateProductionLine`, `deleteProductionLine`.
  - **Status**: DONE.

- [x] **Task 3.2: List Rendering & Core-Shared Integration (`frontend/src/app/(dashboard)/core-shared/page.tsx`)**
  - Wired `fetchProductionLines`, `handleSaveRecord`, and `handleDeleteRecord` to Production Lines API.
  - **Status**: DONE.

- [x] **Task 3.3: Edit UI & UI Label Rule (`frontend/src/lib/formatters.tsx`)**
  - Mapped `display_order_no` to `"Display Order"`.
  - **Status**: DONE.

---

## 3. Verification

- [x] Backend build: `go build ./...` (**PASS**).
- [x] Backend tests: `go test ./internal/logic/workforce/...` (**PASS**).
- [x] Migration status: `go run ./hack/migrate version` (**version=51 dirty=false**).
- [x] Frontend TypeScript compiler: `npx tsc --noEmit` (**0 errors**).
- [x] Frontend ESLint check: `npm run lint` (**0 errors**).
