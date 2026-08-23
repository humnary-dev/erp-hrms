# Prompt for deep-gemma: fix production-line add/edit frontend with department_id

Copy everything below the line into deep-gemma.

---

Fix a bug in `frontend/src/components/admin/ProductionLineFormModal.tsx` in the hrms monorepo
(`/Users/humnary/project/erp/hrms`). Backend and DB already fully support `department_id` on
production lines — this is a frontend-only fix, no backend/migration changes needed.

## The bug

`ProductionLineFormModal.tsx` handles both "Add" and "Edit" for production lines. Two things are
broken in edit mode:

1. **Lines 203-233**: the Plant and Department `SearchableSelect` fields are wrapped in
   `{!isEdit && (...)}` — they only render when *creating* a new line. When editing an existing
   line, these fields don't appear at all, so you can't see or change which plant/department a
   line belongs to.
2. **Lines 70-76** (`saveMutation`'s `isEdit` branch): the `updateProductionLine(...)` call omits
   `plant_id` and `department_id` from its payload entirely — only `code`, `name`, `section`,
   `display_order_no` are sent. So even after fix #1 makes the fields visible, saving an edit
   still wouldn't persist a plant/department change.

Note `plantId`/`departmentId` state is already correctly populated from `editingLine` in the
`useEffect` at lines 47-66 (`setPlantId(editingLine.plant_id ?? "")`,
`setDepartmentId(editingLine.department_id ?? "")`) — that part already works, the bug is purely
in what's rendered and what's sent on save.

## Backend/types (already correct, no changes needed — for reference only)

- DB: `production_lines.department_id UUID NOT NULL REFERENCES departments(id)`
  (`backend/manifest/sql/migrations/000001_extensions_core_shared.up.sql:71-83`).
- Backend Go (`backend/api/v1/workforce/org_structure.go:213-267`,
  `backend/internal/logic/workforce/org_structure_service.go:510-627`): `ProductionLineListItem`,
  `ProductionLineCreateReq`, `ProductionLinePatchReq` all carry `DepartmentID`; Patch already
  accepts and writes an optional `*string` department_id when the frontend sends one.
- Frontend types (`frontend/src/lib/api/lines.ts:1-63`): `ProductionLineDTO.department_id` exists;
  `updateProductionLine(id, data)`'s `data` type already accepts optional `plant_id` and
  `department_id` — the function signature is fine, `ProductionLineFormModal.tsx` just isn't
  passing those fields through.

## Pattern to mirror

`frontend/src/components/admin/DepartmentFormModal.tsx` handles the same shape of problem (a
required parent-entity picker on an edit form) correctly:
- Its Plant `SearchableSelect` is **not** gated by `isEdit` — it renders identically in both
  create and edit mode (~lines 180-186).
- Its save payload includes `plant_id: plantId` for both create and update (~line 72).

Match that pattern here.

## What to change in `ProductionLineFormModal.tsx`

1. Remove the `{!isEdit && (...)}` wrapper around the Plant and Department `SearchableSelect`
   blocks (lines 203-233) so both render in edit mode too, same as create mode.
2. In `saveMutation`'s `isEdit` branch (lines 70-76), add `plant_id: plantId` and
   `department_id: departmentId` to the `updateProductionLine(...)` payload, matching what's
   already sent in the create branch (lines 78-86).
3. Check `handleSubmit`'s validation (lines 103-119): it currently only requires
   `plantId`/`departmentId` `!isEdit` (lines 110-117, `if (!isEdit && !plantId)` /
   `if (!isEdit && !departmentId)`). Since `department_id` is `NOT NULL` in the DB and a line must
   always belong to a plant/department, these validations should apply in edit mode too — drop the
   `!isEdit &&` guard on both so an edit can't be saved with a blank plant/department either
   (mirror how `DepartmentFormModal.tsx` validates its own required Plant field for both modes).

## Verification

- Run the frontend dev server, open the Production Lines admin table, click Edit on an existing
  line: confirm Plant and Department pickers now appear, pre-filled with the line's current
  values.
- Change the Department on an existing line and save; confirm the table's Department column
  reflects the new value after the update (list view already resolves/shows department name
  correctly per `frontend/src/app/(dashboard)/core-shared/page.tsx:574-590` — no changes needed
  there).
- Try clearing the Department picker in edit mode and saving; confirm it's now blocked by
  validation (previously this would have silently succeeded pre-fix #2, or been impossible to even
  attempt pre-fix #1).
- No backend or migration changes are needed for this — if you find yourself editing anything
  under `backend/`, stop and re-check the diagnosis above.
