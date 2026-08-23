# Department Edit/New — Searchable Plant Selection — Frontend Task List

**Source of truth:** [backend/api/v1/workforce/org_structure.go](../backend/api/v1/workforce/org_structure.go) + [backend/internal/logic/workforce/org_structure_service.go](../backend/internal/logic/workforce/org_structure_service.go) — the create/update endpoints and the strict plant_id relationship this task must consume. **Depends on:** nothing outstanding on the backend side; the endpoints below are live.

**Goal:** on the Department Add/Edit form, the "Plant" field must become a real **searchable selection** bound to `plant_id` — never free text, never the plant's display name. The backend department-plant relationship is the `departments.plant_id` foreign key; create/update requests are validated against it strictly (a `plant_id` that doesn't resolve to an existing `plants` row is rejected — the backend never fuzzy-matches a name or creates a plant on the department's behalf). The frontend's job is to make it impossible for the user to submit anything but a real plant.

Today this field doesn't work like a relation at all: `core-shared/page.tsx`'s `departments` mock rows carry `plant: "Phnom Penh SEZ Plant 1"` as a **plain string**, and `CoreEntityFormModal.tsx` renders every non-status field (including this one) as a bare `<input type="text">` — see its `fieldKeys.map(...)` loop around [CoreEntityFormModal.tsx:127-135](../frontend/src/components/admin/CoreEntityFormModal.tsx#L127-L135). There is also no existing searchable/combobox component anywhere in this codebase to reuse — every other plant/department picker in the app (`AddEmployeeWizard.tsx:275`) is a plain native `<select>`. Both gaps need closing here.

## Phase 0 — Backend Contract (already live)

- `POST /api/v1/workforce/org/departments` — create. Body: `{code, name, plant_id, parent_department_id?, authorized_headcount?, is_active}`. Returns `{id}`.
- `PATCH /api/v1/workforce/org/departments/:id` — update. Same body shape, `plant_id` required on every save (re-send the current value, don't omit it).
- `plant_id` must be an existing `plants.id` for the tenant or the request 422s with `"selected plant does not exist"` — surface that message verbatim on save failure, don't reword it.
- `GET /api/v1/workforce/org/departments` (department tree) now also returns `plant_id`, an expanded `plant: {id, name, code}`, `parent_department_id`, and `is_active` per node — use `plant` to pre-populate the selection when opening the edit form for an existing department, don't re-derive it from a name lookup.
- `GET /api/v1/workforce/org/plants` (already wired via `usePlantsQuery`) is the source of selectable options — `{id, name, code, headcount}` per plant.
- RBAC: `HR_ADMIN`, `SYSTEM_ADMIN` can create/update; anyone else gets a 403 — gate the Add/Edit UI accordingly (Phase 4).

## Phase 1 — API Client Layer (`src/lib/api/`)

- [ ] **`types.ts`** — `DepartmentTreeNodeDTO` ([types.ts:293-299](../frontend/src/lib/api/types.ts#L293-L299)) is stale against the backend response; add `plant_id: string`, `plant?: RefDTO`, `parent_department_id?: string`, `is_active: boolean` to match what `GET /org/departments` now returns. Add `DepartmentCreateInput` / `DepartmentUpdateInput` request types mirroring Phase 0's body shape exactly (snake_case, `plant_id` not `plant`).
- [ ] **`employees.ts`** (or a new `departments.ts` if it's getting crowded) — add `createDepartment(input)` and `updateDepartment(id, input)`, same per-resource function style as `fetchPlants`/`fetchDepartmentTree` ([employees.ts:228-236](../frontend/src/lib/api/employees.ts#L228-L236)), not a generic CRUD wrapper.
- [ ] **`queryKeys.ts`** — invalidate `workforceKeys.departmentTree()` after a successful create/update so the tree view and any open pickers refresh.
- [ ] **Mock layer** (`src/mocks/handlers.ts`, `db.ts`) — add mocked `POST`/`PATCH /org/departments` so the form is testable before/without a live backend, matching the existing mock seeding pattern.

## Phase 2 — Reusable Searchable Select Component

Nothing like this exists yet — every dropdown in the app today is a native `<select>`. Build it once, generically, so it's reusable beyond this one field (parent-department picker, nationality picker, etc. are all candidates later — don't hardcode it to plants).

- [ ] **`src/components/ui/SearchableSelect.tsx`** (new) — controlled combobox: text input that filters a local `{id, label}` option list client-side as the user types (option lists here are small — tens of plants, not thousands — so no server-side search/debounce needed), dropdown panel of matches, keyboard nav (↑/↓/Enter/Esc), click-outside-to-close, clear button. Match the existing form input styling exactly (see `CoreEntityFormModal.tsx`'s input/select classes around [line 118](../frontend/src/components/admin/CoreEntityFormModal.tsx#L118) and [line 128](../frontend/src/components/admin/CoreEntityFormModal.tsx#L128) — same border/bg/dark-mode tokens) so it doesn't look like a foreign component dropped into this design system.
- [ ] Selecting an option stores `{id, label}` (or just the `id`, caller's choice) — the component must never expose or round-trip a raw display string as the value; the form layer is responsible for submitting `plant_id`.

## Phase 3 — Wire Into the Department Form

- [ ] Give Department its own dedicated form (or a `entityCode === "DEPARTMENTS"` special case inside `CoreEntityFormModal.tsx`) instead of falling through the generic `fieldKeys.map` text-input renderer — the generic renderer can't know "plant" is a relation, only a dedicated field list can.
- [ ] Render "Plant" using Phase 2's `SearchableSelect`, options from `usePlantsQuery()` (`{id: p.id, label: `${p.name} (${p.code})`}`), required, no free-text fallback path.
- [ ] On open-for-edit, pre-select using the department's `plant_id`/`plant` from `GET /org/departments` (Phase 0) — not a name match against the plants list.
- [ ] Wire submit to Phase 1's `createDepartment`/`updateDepartment` (replacing `core-shared/page.tsx`'s local `setTableData` mock updater for the `departments` entity — see `handleSaveRecord` around [page.tsx:389-418](../frontend/src/app/(dashboard)/core-shared/page.tsx#L389-L418)), surfacing the backend's 422 (`"selected plant does not exist"`) and 409 (`"a department with this code already exists"`) messages as inline form errors, not a silent failure or the generic toast.
- [ ] Refresh `core-shared/page.tsx`'s Departments list/table off `useDepartmentTreeQuery()` (flattened) instead of the hardcoded `INITIAL_MOCK_TABLE_DATA.departments` array, so a saved record actually persists past a page reload.

## Phase 4 — RBAC Gating

Following this repo's existing dev-role-selector convention (`Header.tsx`'s role dropdown):
- [ ] `HR_ADMIN` / `SYSTEM_ADMIN` — see and use the Add/Edit actions on the Departments card.
- [ ] All other roles — hide the Add/Edit actions (or disable with a tooltip), matching whatever convention the Plant detail page uses for non-privileged roles today.

## Explicitly Not Building Here

- Drag-to-restructure of the department tree (mentioned as a future item in `core-shared/page.tsx`'s domain description) — out of scope, this task is only the Plant field + real save wiring.
- Turning `parent_department_id` into a searchable select too — reuse Phase 2's component for it later if wanted, but it's not required for this task to ship.
- Wiring any other `core-shared/page.tsx` mock entity (plants list itself already has a real detail page; lines, cost centers, contracts, etc. stay mock) — Departments only.
