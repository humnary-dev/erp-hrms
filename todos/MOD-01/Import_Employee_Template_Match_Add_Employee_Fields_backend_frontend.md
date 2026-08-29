# Import Employee — CSV Template/Parser Should Match Add Employee Wizard's Field Set

**Source:** User, 2026-08-29: "create task import employee template to the same of new employee."

**Status:** Done

---

## Current state — confirmed by reading the code

Bulk import (`RegistryToolbar.tsx` → `BulkImportWizard.tsx` → `POST /employees/bulk-import`) only
handled a **deliberately small 10-column subset** of what `EmployeeCreateReq` actually accepts —
explicitly flagged as such in the backend's own comment:

- `backend/internal/logic/workforce/employee_registry_bulk.go:21-28`
  (`bulkImportColumns`) — *"a deliberately small subset of EmployeeCreateReq's full field set... A
  production import would likely accept every EmployeeCreateReq field; this covers what's needed to
  prove the per-row-reuses-Create path."*
- `frontend/.../BulkImportWizard.tsx:11-22` (`BULK_IMPORT_TEMPLATE_HEADERS`) mirrored the same 10
  columns for the downloadable CSV template — comment there says it must match the backend's
  expected header row, in order.
- `processBulkImportRows` (`employee_registry_bulk.go:127-146`) only copied those 10 mapped fields
  into `EmployeeCreateReq` before calling the same `Create` path a single-employee POST uses — every
  other field on `EmployeeCreateReq` was left at its zero value for every imported row, regardless of
  what else might be in the CSV.

**Today's 10 columns:** `badge_no, full_name, date_of_birth, national_id, mobile_primary,
employment_contract_id, basic_wage_monthly, join_date, plant_id, department_id`

**What the Add Employee wizard (`AddEmployeeWizard.tsx`, current 2-step version) actually collects,
that bulk import does not:**

- Step 1 (Personal): `preferred_name`, `gender`, `marital_status`, `national_id_expiry`,
  `place_of_birth`, `nssf_no`, `labor_book_no`, `nationality_id`, `address_line1`, `city`, `state`,
  `postal_code`
- Step 2 (Assignment & Wage): `line_id`, `shift_id`, `grade_id`, `position_id`, `skill_id`,
  `overtime_basic_wage_monthly`

That's the actual scope of "same as new employee" — matching the wizard's real field set, not
`EmployeeCreateReq`'s full struct. A few `EmployeeCreateReq` fields exist that **neither** the
wizard nor bulk import expose today (`blood_type`, `mobile_secondary`,
`emergency_contact_name/mobile/relationship`, `address_line2`, `probation_end_date`,
`pay_frequency`, `currency`, `reports_to_id`, `hazardous_duty_flag`) — out of scope here unless the
wizard itself grows those fields first; note them so nobody assumes they're forgotten.

## What needs to change

### Backend (`employee_registry_bulk.go`)

- Extend `bulkImportColumns` to the fuller field list above.
- Extend `processBulkImportRows`'s row→`EmployeeCreateReq` mapping to populate every new column
  (including `overtime_basic_wage_monthly`, which needs the same `strconv.ParseFloat` treatment
  `basic_wage_monthly` already gets).
- Each row already goes through the real `Create` path, so per-row validation (national ID length,
  NSSF ID length, phone format, wage ceiling, duplicate detection, age minimum) is automatically
  correct for every new column too — no separate validation logic needed.

### Frontend (`BulkImportWizard.tsx`)

- Extend `BULK_IMPORT_TEMPLATE_HEADERS` to match the backend's new column list, in the same order.
- The "Required columns: ..." helper text (`:222-224`) should probably distinguish required vs.
  optional columns once the list grows past the current all-required set — check readability once
  the real column count is known.

## Open question — raw UUIDs vs. human-readable codes for lookup columns

Today's `plant_id`/`department_id`/`employment_contract_id` columns expect raw UUIDs, matching
exactly what `EmployeeCreateReq` takes over the API. That's fine for 2 columns but becomes a real
usability problem once `line_id`, `shift_id`, `grade_id`, `position_id`, `skill_id` join them — a
human filling in a CSV has no realistic way to know a production line's UUID, whereas the wizard
lets them pick "Sewing Line 03" from a dropdown.

Needs a decision before backend work starts:

- **(a) Keep raw UUIDs** — simplest to implement (no new lookup logic), but the template becomes
  unusable without a separate UUID lookup step (e.g. exporting the employee list first, or looking
  values up in Settings). Matches today's behavior exactly.
- **(b) Accept human-readable codes and resolve server-side** — e.g. plant/department/line codes,
  employment contract `code` (`PERMANENT`/`PROBATION`/`FDC`), grade/position/skill `name` or a
  `code` field if one exists. Mirrors how the wizard's dropdowns show names, not IDs. Needs a
  resolve-by-code step per row (similar to `LookupRefs`/`tbl_employment_contract.code` lookups
  already used elsewhere in this codebase, e.g. `EmployeeListReq.EmployeeType` resolving via
  `tbl_employment_contract.code`) before falling back to `Create`'s existing UUID-based fields, and
  clear per-row error messages when a code doesn't resolve (e.g. row 14: unknown department code
  "ASSY-2").
- Recommend (b) for anything a real HR user would actually fill in by hand, but this is a real
  design decision — not implemented here, flagging for a decision before code changes.

**Implementation decision:** shipped **(a)** — raw UUIDs in lookup columns, with helper text in the
import wizard noting the UUID requirement. Code/name resolution remains a follow-up task.

## Explicitly not changing

- The `Create` path itself, duplicate detection, wage ceiling, or code-generation logic — bulk
  import already correctly reuses all of it per row.
- Fields neither the wizard nor bulk import currently support (see list above).

## Implementation notes (2026-08-29)

- Backend: `bulkImportColumns` and `bulkImportRowToCreateReq` now cover all 28 wizard-aligned
  columns (10 required + 18 optional), ordered personal → assignment & wage.
- Frontend: template download and required/optional helper text updated to match; UUID hint added
  for lookup columns.
