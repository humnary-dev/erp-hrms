# Import Employee Template — Lookup Columns By Name (Not UUID), Auto-Create If Missing

**Source:** User, 2026-08-29, verbatim: *"create task import template replace nationality_id by
nationality_name, plant_id by plant_name, department_id by department_name, production_id by
production_name, ...other because you didn't know about those id, they can only understand name. if
query by name is nil please create those object."*

**Status:** Done

**Supersedes a decision already shipped, on purpose:**
`todos/MOD-01/Import_Employee_Template_Match_Add_Employee_Fields_backend_frontend.md` (Done,
2026-08-29) explicitly chose option (a) — *"shipped (a) — raw UUIDs in lookup columns, with helper
text in the import wizard noting the UUID requirement. Code/name resolution remains a follow-up
task."* This is that follow-up, now with a concrete requirement (name-based + auto-create) rather
than an open question. That file's `bulkImportColumns` (28 columns) and
`bulkImportRowToCreateReq` are the baseline this task modifies — not rebuilding from scratch.

---

## Columns to rename (ID → name)

| Was (UUID, shipped) | Becomes (human-typed name) | Resolved against |
|---|---|---|
| `nationality_id` | `nationality_name` | `tbl_nationality.name` |
| `plant_id` | `plant_name` | `plants.name` |
| `department_id` | `department_name` | `departments.name`, scoped to the resolved plant |
| `line_id` | `production_line_name` | `production_lines.name`, scoped to resolved plant+department |
| `shift_id` | `shift_name` | `tbl_shift.name` (Master Shifts catalog) |
| `grade_id` | `grade_name` | `tbl_grade.name` |
| `position_id` | `position_name` | `tbl_position.name` |
| `skill_id` | `skill_name` | `tbl_skill.name` |
| `employment_contract_id` | `employment_contract_name` | `tbl_employment_contract.name` — **see the exception below, do not blindly apply the auto-create rule here** |

`badge_no`, `full_name`, dates, `basic_wage_monthly`, etc. are untouched — this only affects the 9
foreign-key-shaped columns above.

## Critical finding — none of these tables enforce a unique name today

Checked directly against the dev DB schema (`pg_constraint`): `plants`, `departments`,
`production_lines`, `tbl_grade`, `tbl_position`, `tbl_skill`, `tbl_shift`,
`tbl_employment_contract`, and `tbl_nationality` **only have a primary key on `id`** — no unique
constraint on `name` (or `code`) anywhere, tenant-scoped or otherwise. So "look this name up" is not
guaranteed to be a 1-row answer today, and two rows can legitimately (or accidentally) share a name
right now.

This has to be handled explicitly, not glossed over:

- **Resolve as tightly-scoped as possible** — department lookup must filter by the already-resolved
  `plant_id`, not just `name` tenant-wide; production line lookup must filter by resolved
  `plant_id` + `department_id`. Reduces, but does not eliminate, ambiguity.
- **If a name resolves to more than one row, that's a hard row error** ("row 14: 'Finishing &
  Packing' matches 2 departments in this plant — ambiguous, fix the source data or use a more
  specific name"), never a silent "pick the first one."
- **Recommend adding a scoped unique constraint** as part of this work (e.g.
  `UNIQUE(tenant_id, name)` for tenant-global tables like `tbl_grade`/`tbl_skill`/`tbl_position`/
  `tbl_shift`/`tbl_nationality`/`plants`; `UNIQUE(tenant_id, plant_id, name)` for `departments`;
  `UNIQUE(tenant_id, plant_id, department_id, name)` for `production_lines`) — this both makes
  lookup deterministic going forward and stops the new auto-create step (below) from ever silently
  producing duplicate-by-name rows on a re-run of the same import file. Worth confirming no existing
  data already violates these before adding the constraint.

## Auto-create when a name doesn't resolve — not the same policy for every entity

The user's ask ("if query by name is nil please create those object") is right for lightweight
master data, but two of these entities carry enough configured behavior elsewhere in the app that
silently spawning one from a bare CSV name is a real risk, not just a convenience. Treat these as
two different tiers:

**Tier 1 — safe to auto-create from just a name** (`tbl_nationality`, `tbl_grade`, `tbl_position`,
`tbl_skill`): these are lightweight lookup tables already — `PositionDTO`/`SkillDTO`/`GradeDTO` have
no other required fields beyond `name`; bonus/wage-default fields default to 0/null the same way a
manually-created one via Settings would, `display_order_no` appended to the end of the existing
list. Straightforward.

**Tier 2 — auto-create, but needs real default values and must be visible after the fact**
(`plants`, `departments`, `production_lines`, `tbl_shift`): these have columns beyond `name` that
matter (`code` at minimum for plant/department/line — check each table's NOT NULL columns before
implementing). Auto-creating a whole new **Plant** or **Department** from one misspelled CSV cell is
a bigger deal than auto-creating a Grade — a typo could silently expand the org structure. Still
implement auto-create per the ask, but:
  - Generate a sensible `code` (e.g. slugified from the name, or a running placeholder) since the
    CSV won't supply one.
  - **The bulk import job's result/error report must list every auto-created reference object**
    (entity type, name, which row triggered it) alongside the existing success/error counts —
    `bulk_import_jobs.error_report` (or a new `created_refs` field) should carry this, and the
    wizard's result view should surface it prominently. HR must not discover a phantom plant weeks
    later with no idea where it came from.

**Tier 3 — do not auto-create** (`tbl_employment_contract`): a contract type isn't just a label —
`default_duration_months`, `default_basic_wage_monthly`, and `template_id` (which drives what PDF
Print produces) are all real configuration that Contract Renewal Suggestion and Print logic depend
on being deliberately set up (see `Move_Wage_Defaults_Position_To_Grade_backend_frontend.md` /
`position_compensation_contracts.go`). Auto-creating a bare, unconfigured contract type from a CSV
typo would produce a type that silently breaks those features the first time it's used. **Treat an
unresolved `employment_contract_name` as a hard row error instead** ("row 9: employment contract
type 'FCD' not found — check spelling or create it first in Settings → Employment Contracts"), same
as today's behavior for a bad `employment_contract_id`.

## Within-one-file duplicate prevention

If 50 rows in the same CSV all say `plant_name = "Phnom Penh Plant"` and it doesn't exist yet, that
must create it **once**, not 50 times. Cache resolved/created name→ID per entity type for the
lifetime of the single `BulkImportCreate` request (a plain map keyed by lowercased/trimmed name is
enough — no need to hit the DB again for a name already resolved or created earlier in the same
file), not a fresh query-then-maybe-insert on every row.

## What changes

### Backend (`employee_registry_bulk.go`, building on the already-shipped 28-column version)

- Replace the 9 UUID columns in `bulkImportColumns` with their `_name` equivalents.
- Add resolve-or-create helpers per Tier-1/Tier-2 entity (scoped lookup → insert-if-missing →
  cache), and a resolve-or-error helper for Tier-3 (`tbl_employment_contract`).
- Wire department/production-line resolution to depend on the row's already-resolved plant (and
  department, for lines) — order matters within a row's processing, same dependency chain the
  Add Employee wizard's UI already enforces (Plant → Department → Line).
- Extend the job result reporting to list auto-created reference objects, not just row
  success/error counts.

### Frontend (`BulkImportWizard.tsx`)

- Update `BULK_IMPORT_TEMPLATE_HEADERS` to the `_name` columns.
- Drop the "must be a UUID" helper text just added for the shipped version; replace with guidance
  that unmatched plant/department/production line/shift/grade/position/nationality names will be
  created automatically, while an unmatched employment contract type will fail the row.
- Surface auto-created references and ambiguous-name errors in the import result view (currently
  only shows success/error counts, per the Done task's implementation notes).

## Explicitly not changing

- The Add Employee wizard itself — unaffected, still uses real dropdowns bound to actual IDs.
- `Create`'s own validation/duplicate-detection/wage-ceiling logic — unchanged, still runs per row
  after the new name-resolution step produces real IDs.

## Implementation notes (2026-08-29)

- Backend: `employee_registry_bulk_resolve.go` — scoped case-insensitive name lookup, per-request
  cache, Tier-1/2 auto-create with slugified codes, Tier-3 hard error for unknown contract types.
- Migration `000102_bulk_import_name_uniques` — `created_refs JSONB` on `bulk_import_jobs` plus
  scoped `lower(name)` unique indexes for deterministic lookup.
- API: `BulkImportStatusRes.created_refs` (raw JSON array passthrough).
- Frontend: template headers + helper text updated; result view shows amber "Auto-Created Reference
  Data" panel alongside the existing error report.
