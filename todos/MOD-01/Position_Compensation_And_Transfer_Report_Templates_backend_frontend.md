# Position & Compensation Report and Transfer Report — Need Real Templates

**Source:** User, 2026-08-28: "set rule, every report should has template (.odt, .xlsx, .html...)
position & compensation and employee transfer does not have template at all. you create task to
build template for these 2 report."

**Status:** Done

---

## Ask

The "Report" button on the Position & Compensation Board and the Transfer Board (both built
2026-08-28) must generate their PDF from a real, admin-uploadable template — like every other
report in this system already does — instead of a hardcoded HTML string baked into Go code.

## Implementation (2026-08-28)

- Added `POSITION_COMPENSATION_REPORT`, `TRANSFER_REPORT`, and `TERMINATION_REPORT` template types
  (migration `000091_add_board_report_template_types`).
- Board reports use admin-uploadable `.html` templates executed with Go `html/template` (`{{range .Rows}}`).
- `renderBoardReportHTML` in `board_report_templates.go` looks up `tbl_template` and falls back to
  the previous hardcoded HTML when no template is uploaded.
- Frontend template upload UI updated (`NewTemplateModal`, `TemplateManagementPage`, `templateTypes.ts`).
