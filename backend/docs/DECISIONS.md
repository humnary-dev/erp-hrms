# MOD-01 Backend — Open Question Resolutions

Resolves the 5 blockers listed in [todos/MOD-01_HRM_Workforce_backend.md](../../todos/MOD-01_HRM_Workforce_backend.md)
§"Open Questions", made before writing Phase 1 migrations so the schema doesn't fork later. Each is a
judgment call, not a re-litigation of the source docs — flag any of these to the module owner if a
different answer is actually intended.

## 1. `tbl_employment_contract` — now defined

Added as its own tenant-scoped master table (`manifest/sql/migrations/000002_employees.up.sql`),
modeled after the sibling master tables (`tbl_grade`, `tbl_position`): `id`, `tenant_id`, `code`
(e.g. `PERMANENT`/`PROBATION`/`FDC`/`TEMP`/`APPRENTICE`/`AGENCY` — the old `employee_type` enum
values become seed rows, not schema), `name`, `default_duration_months` (nullable — null means
indefinite, e.g. `PERMANENT`), `default_basic_wage_monthly` (consumed by `profile_setting`'s
auto-promote-wage toggle), `is_active`, `display_order`. Unique on `(tenant_id, code)`.

`employees.employment_contract_id` and `tbl_employee_contract.employment_contract_id` both FK into
this table as originally specified.

## 2. `tbl_nationality` — now defined, deliberately NOT tenant-scoped

Unlike `tbl_grade`/`tbl_position`/`tbl_skill` (genuinely tenant-specific org concepts), a list of
world nationalities is a fixed reference set no tenant has reason to redefine — so this table has no
`tenant_id` column and is shared across all tenants: `id`, `name` (UNIQUE), `iso_code` (CHAR(2),
ISO 3166-1 alpha-2, UNIQUE). Seeded once in `manifest/sql/seed/` with the standard country list,
not per-tenant. `employees.nationality_id` FKs into it unchanged.

If a future requirement needs tenant-specific nationality lists (unlikely), this is a breaking
change — flag before assuming otherwise.

## 3. `employee_type` stale references — replacement shape

`employee_type` is fully retired at the schema level; nowhere in the migrations does that column or
enum exist. Replacement shape for the API/response layer (Phase 4, not built yet in this pass):

- `GET /employees` query param: keep accepting `employee_type` as an alias, but resolve it by
  joining `employment_contract_id → tbl_employment_contract.code` rather than filtering a literal
  column — e.g. `?employee_type=PERMANENT` becomes `WHERE employment_contract_id IN (SELECT id FROM
  tbl_employment_contract WHERE code = 'PERMANENT')`.
- `GET /employees` response shape (§4.4): replace the flat `"employee_type": "PERMANENT"` field with
  an `"employment_contract": { "id": "uuid", "code": "PERMANENT", "name": "Permanent" }` object,
  consistent with how `department`/`plant`/`line`/`shift`/`grade` are already expanded in that same
  response.
- `EMPLOYEE_CREATED` event payload (§7): same substitution — carry `employment_contract_id` +
  `employment_contract_code`, not `employee_type`.
- Document checklist (§5.6): re-key the required-doc matrix off `tbl_employment_contract.code`
  instead of the old enum. Same values, different column to join on.

This is a decision on *shape*, not an implementation — Phase 4/5 code still needs to build it.

## 4. `PREFIX_LINE_GLOBAL_NUMBER` — confirmed dropped

Going with the 3-scheme version already reflected in `db-blueprint/03-workforce.md`'s
`EMPLOYEE_CODE_CONFIG` CHECK constraint (`NUMBER_ONLY` / `PREFIX_GLOBAL_NUMBER` /
`PREFIX_LINE_SCOPED_NUMBER`). §5.1's prose in the module doc still describes a 4th scheme
(`PREFIX_LINE_GLOBAL_NUMBER`) — that's the stale side, per the db-blueprint doc's own note that this
combination "added a distinct `employee_code_counters` shape for a combination no factory actually
asked for, and has been dropped." Migrations implement 3 schemes only.

## 5. Core-shared tables — bootstrap in MOD-01's own migration set

`tenants`, `users`, `plants`, `departments`, `production_lines`, `cost_centers` (from
`db-blueprint/01-core-shared.md`) are created in migration `000001` as bootstrap tables owned by this
module's migration set, per the todo's placeholder assumption. This is provisional: when a second
module ships, these tables need to move to a shared/platform migration set that runs before any
module-specific one, and MOD-01's `000001` should be trimmed to just the extension setup. Flag this
migration for a follow-up split before MOD-02 starts its own migrations.

`cost_centers` is included here even though MOD-01's table list didn't originally call it out,
because `db-blueprint/01-core-shared.md` defines it alongside the other four and the Org Structure
screens (§1.1, "Cost Center") reference it.
