# Position & Compensation and Transfer — Report AND Export Both Need Real Templates

**Source:** User, 2026-08-28

**Status:** Done

---

## Ask

Two separate but structurally-related gaps on the Position & Compensation Board and the Transfer
Board:
1. **Report** (PDF) — must generate from a real, admin-uploadable template instead of hardcoded HTML.
2. **Export** (CSV/XLSX) — must derive its column set from a real, admin-uploadable template
   instead of a fixed hardcoded column list.

## Implementation

### Report side (HTML templates)
- Types: `POSITION_COMPENSATION_REPORT`, `TRANSFER_REPORT`, `TERMINATION_REPORT`
- Migration `000091`, `board_report_templates.go`, Go `html/template` with `{{range .Rows}}`

### Export side (Excel templates)
- Types: `POSITION_COMPENSATION_EXPORT`, `TRANSFER_EXPORT`, `TERMINATION_EXPORT`
- Migration `000092`, `board_export_templates.go` — mirrors `EMPLOYEE_LIST` pattern:
  - Looks up current `tbl_template` row for the board's export type
  - Reads header row from uploaded `.xlsx` and matches columns via `normalizeColName`
  - Falls back to hardcoded default columns when no template exists
- All three `*Export` functions wired; field resolvers accept Khmer/English/Chinese header aliases
- Frontend: export types added to `EXCEL_TEMPLATE_TYPES` in `templateTypes.ts`
