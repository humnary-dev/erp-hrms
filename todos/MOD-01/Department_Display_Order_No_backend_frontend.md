# Department: Add `display_order_no` for Manual List Ordering

Same pattern as `todos/Production_Line_Display_Order_No_backend_frontend.md`, applied to
`departments`. Unlike production lines, Department already has a full CRUD surface
(`GET/POST/PATCH /org/departments` — `internal/logic/workforce/org_structure_service.go`), so this
task is scoped to adding the column and wiring it into what already exists, not building new
endpoints.

**Naming note**: same caveat as the production-line task — the two existing precedents
(`tbl_payment_setting.display_order`, `tbl_employment_contract.display_order`) use no `_no` suffix.
Confirm with the task owner whether `display_order_no` should align to `display_order` before
implementing, so all three (plus production_lines, positions — see the sibling task docs) land on one
consistent name rather than three variants of the same idea.

---

## 0. Current State (checked before writing this spec)

- `departments` (`id, tenant_id, plant_id, parent_department_id, code, name,
  authorized_headcount, is_active`) has **no ordering column and no explicit `ORDER BY` at all**
  today — worse than positions (which at least sorts alphabetically, see the sibling task doc).
  `DepartmentTree` (`org_structure_service.go:22-79`) does:
  ```go
  rows, err := dbkit.Model(ctx, "departments").Where("is_active", true).All()
  ```
  with no `.OrderAsc(...)`, then builds a `byParent[parentID] = append(byParent[parentID], node)` map
  — sibling order in the returned tree is therefore whatever order Postgres happens to return rows in
  (typically insertion order, but not guaranteed), fully arbitrary from the API consumer's point of
  view.
- `DepartmentCreateReq`/`DepartmentUpdateReq` (`api/v1/workforce/org_structure.go:30-54`) have no
  ordering field to set.
- RBAC (`internal/consts/rbac.go:86-88`) already covers `GET`/`POST`/`PATCH` on
  `/org/departments` for `HR_ADMIN`; `SYSTEM_ADMIN` was just added to the `GET` list this session
  (it already had `POST`/`PATCH` but was missing from `GET` — the same class of bug
  `.agents/rules/rbac_route_symmetry.md` exists to prevent). No RBAC changes needed for this task.

---

## 1. Requirements

1. **Migration**: add `display_order_no INTEGER NOT NULL DEFAULT 0` to `departments`, with a backfill
   for existing rows (e.g. `ROW_NUMBER() OVER (PARTITION BY plant_id, parent_department_id ORDER BY
   code)` so siblings under the same parent get distinct, deterministic values instead of all `0`).
2. **`DepartmentTree` must order siblings by `display_order_no`**: add `.OrderAsc("display_order_no")`
   (tie-break `.OrderAsc("code")`) to the query in `org_structure_service.go:25`. Because
   `byParent[parentID]` is built by appending rows in query order, sorting the SQL result is
   sufficient — no extra in-memory sort needed after the tree is assembled.
3. **Create/Update must accept it**: `DepartmentCreateReq`/`DepartmentUpdateReq` get a
   `DisplayOrderNo int \`json:"display_order_no"\`` field; `CreateDepartment`/`UpdateDepartment`
   (`org_structure_service.go:118-216`) persist it the same way `authorized_headcount` is handled
   today.
4. **UI label rule** (same as the production-line task, per
   `.agents/rules/no_raw_enum_text_in_ui.md`): the raw string `display_order_no` must never reach a
   rendered label. Use **"Display Order"** or **"Sequence"**.

---

## 2. Micro-Task Breakdown

### Phase 1: Backend

- [ ] **Task 1.1: Migration** — `ALTER TABLE departments ADD COLUMN IF NOT EXISTS display_order_no
  INTEGER NOT NULL DEFAULT 0;` plus backfill (see §1.1) and a matching `.down.sql`.
- [ ] **Task 1.2: DTOs** (`api/v1/workforce/org_structure.go`) — add `DisplayOrderNo int
  \`json:"display_order_no"\`` to `DepartmentTreeNode` (line ~9-19), `DepartmentCreateReq` (line
  ~30-38), `DepartmentUpdateReq` (line ~45-54).
- [ ] **Task 1.3: Service** (`org_structure_service.go`) — add `.OrderAsc("display_order_no")` to
  `DepartmentTree`'s query (line 25); read/write `display_order_no` in `CreateDepartment` (~118-164)
  and `UpdateDepartment` (~165-216) the same way every other scalar column on this struct is handled.

### Phase 2: Frontend

- [ ] **Task 2.1**: wherever the department tree/select is rendered, confirm it renders in API
  response order (already sorted server-side) — don't re-sort client-side by name.
- [ ] **Task 2.2**: if a create/edit form exposes this field, label it "Display Order" / "Sequence" —
  never `display_order_no` verbatim. Run the same grep self-check as the production-line task before
  calling this done.

### Phase 3: Verification
- [ ] `go build ./...`, `go test -v ./internal/logic/workforce/...`.
- [ ] Manual: create 3 sibling departments under the same plant with out-of-alphabetical
  `display_order_no` values; confirm `GET /org/departments` returns them in that order, not
  alphabetically.
- [ ] `npx tsc --noEmit`, `npm run lint`; confirm no raw `display_order_no` text renders anywhere.
