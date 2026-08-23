# Position (`tbl_position`): Add `display_order_no` for Manual List Ordering

Same pattern as `todos/Production_Line_Display_Order_No_backend_frontend.md` and
`todos/Department_Display_Order_No_backend_frontend.md`, applied to the `tbl_position` job-title
master catalog. Position already has full CRUD (`GET/POST/PATCH/DELETE /positions` —
`internal/logic/workforce/position_compensation_jobhistory.go`), so — like Department — this task is
scoped to adding the column and wiring it into what already exists.

**Naming note**: same caveat as the sibling task docs — align `display_order_no` vs. the existing
`display_order` precedent (`tbl_payment_setting`, `tbl_employment_contract`) once, across all four
tables (production_lines, departments, positions, and whichever comes next), rather than deciding it
per-task.

---

## 0. Current State (checked before writing this spec)

- `tbl_position` (`id, name, tenant_id, other_name, default_basic_wage_monthly,
  evaluation_score_standard, default_position_bonus`) has no ordering column. `PositionDropdownList`
  (`position_compensation_jobhistory.go:114-139`) currently does:
  ```go
  rows, err := dbkit.Model(ctx, "tbl_position").
      Fields("id", "name", "other_name", "default_basic_wage_monthly", "default_position_bonus", "evaluation_score_standard").
      OrderAsc("name").All()
  ```
  — alphabetical by name. This is the thing to replace.
- Full CRUD already exists: `PositionMasterCreate`/`PositionMasterPatch`/`PositionMasterDelete`
  (`position_compensation_jobhistory.go:190-246`). Delete already runs a dependency check
  (`CheckMasterDependencies` against `employees.position_id` and `position_history.position_id`)
  before allowing deletion — i.e. the "prevent delete master data with child relationships" pattern
  from `todos/Prevent_Delete_Master_Data_Child_Relationship_backend_frontend.md` is **already
  implemented for positions**, worth reusing as the reference implementation if that broader task is
  picked up later.
- RBAC (`internal/consts/rbac.go:67, 147-149`) already covers `GET/POST/PATCH/DELETE /positions` for
  `HR_ADMIN`; `SYSTEM_ADMIN` was just added to the `GET` list this session (it already had
  `POST`/`PATCH`/`DELETE` but was missing from `GET` — same class of bug as the department fix, both
  caught by `.agents/rules/rbac_route_symmetry.md`). No RBAC changes needed for this task.
- Note the sibling tables `tbl_skill` (`SkillList`) and `tbl_grade` (`GradeList`, via the shared
  `listRefBriefs` helper, `position_compensation_jobhistory.go:170-188`) have the exact same
  "orders by name, no manual ordering" gap. Out of scope for this task as scoped (Department +
  Position only, per the request this was written against), but flag them as obvious next candidates
  if this pattern is being rolled out systematically — `listRefBriefs` in particular is shared by
  `GradeList` and would need either a parallel non-generic path or a `displayOrderCol` parameter added
  to stay generic.

---

## 1. Requirements

1. **Migration**: add `display_order_no INTEGER NOT NULL DEFAULT 0` to `tbl_position`, backfilled from
   current alphabetical order (`ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY name)`) so existing
   rows don't all collapse to `0`.
2. **`PositionDropdownList` must order by `display_order_no`**: change `.OrderAsc("name")` to
   `.OrderAsc("display_order_no")` (tie-break `.OrderAsc("name")` for determinism when two rows share a
   value).
3. **Create/Patch must accept it**: `PositionMasterCreateReq` gets `DisplayOrderNo int
   \`json:"display_order_no"\``; `PositionMasterPatchReq` gets `DisplayOrderNo *int
   \`json:"display_order_no"\`` (matching this struct's existing partial-update pointer convention —
   see `OtherName *string`, `DefaultBasicWageMonthly *float64`, etc. at
   `api/v1/workforce/position_compensation.go:457-465`); `PositionItem` (the list response shape, same
   file line ~428-435) gets `DisplayOrderNo int \`json:"display_order_no"\``.
4. **UI label rule** (per `.agents/rules/no_raw_enum_text_in_ui.md`, same as both sibling tasks): raw
   `display_order_no` must never reach a rendered label — use **"Display Order"** / **"Sequence"**.

---

## 2. Micro-Task Breakdown

### Phase 1: Backend

- [ ] **Task 1.1: Migration** — `ALTER TABLE tbl_position ADD COLUMN IF NOT EXISTS display_order_no
  INTEGER NOT NULL DEFAULT 0;` plus backfill and `.down.sql`.
- [ ] **Task 1.2: DTOs** (`api/v1/workforce/position_compensation.go`) — add `DisplayOrderNo` to
  `PositionItem` (~428-435), `PositionMasterCreateReq` (~445-452, plain `int`), and
  `PositionMasterPatchReq` (~457-465, `*int` for partial-update semantics).
- [ ] **Task 1.3: Service** (`position_compensation_jobhistory.go`) —
  - `PositionDropdownList` (114-139): swap `OrderAsc("name")` → `OrderAsc("display_order_no")` (+
    `OrderAsc("name")` tie-break), add `"display_order_no"` to the `Fields(...)` list and map it onto
    `PositionItem.DisplayOrderNo`.
  - `PositionMasterCreate` (190-205): include `"display_order_no": req.DisplayOrderNo` in the
    `g.Map{...}` insert data.
  - `PositionMasterPatch` (207-231): add the `if req.DisplayOrderNo != nil { data["display_order_no"]
    = *req.DisplayOrderNo }` branch, matching the existing pattern for every other pointer field in
    that function.

### Phase 2: Frontend
- [ ] **Task 2.1**: confirm the position dropdown/list renders in API response order (already sorted
  server-side) rather than re-sorting alphabetically client-side.
- [ ] **Task 2.2**: if a create/edit form exposes this field, label it "Display Order" / "Sequence" —
  never `display_order_no` verbatim. Same grep self-check as the other two tasks in this series.

### Phase 3: Verification
- [ ] `go build ./...`, `go test -v ./internal/logic/workforce/...`.
- [ ] Manual: create 3 positions with out-of-alphabetical `display_order_no` values; confirm
  `GET /positions` returns them in that order.
- [ ] `npx tsc --noEmit`, `npm run lint`; confirm no raw `display_order_no` text renders anywhere.
