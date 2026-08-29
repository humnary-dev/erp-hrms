# Completed Training Report (With Trainee Attendance)

**Source:** User, 2026-08-29: "create task to report completed training report its contain trainee
attendance."

**Status:** Done

## Ask

A filterable board-level report (period/programme/department/line/position, like the other board
reports) covering completed training sessions, listing each session's trainees with their
attendance outcome (completed/absent).

## Hard dependency

This report is only meaningful once
[[Training_Attendance_Review_And_Complete_Session_backend_frontend]] exists — right now nothing in
the codebase ever writes `tbl_training_session.status` past its `SCHEDULED` default, or
`tbl_training_participant.status` past `ENROLLED` (confirmed: no PATCH endpoint touches either
column, see that task file's "Current state"). Build attendance-review first, or this report has no
real `COMPLETED` sessions / no `COMPLETED`/`ABSENT` participants to show.

## Current state — the correct reusable pattern (found while researching this task)

This codebase already has a clean, genuinely tbl_template-driven repeating-row report mechanism —
**use this**, not the ODT-mailmerge or hardcoded-HTML-loop patterns mentioned in
[[Training_Schedule_And_Trainee_List_Print_backend_frontend]] (that file's open design question is
superseded by this finding; see the note added there).

- **`backend/internal/logic/workforce/board_report_templates.go`** — the shared "board report"
  mechanism used by disciplinary, contract, transfer, termination, union, and document reports
  alike:
  - Template-type constants at the top (lines 20-28), e.g.
    `TemplateTypeDisciplinaryBoardReport = "DISCIPLINARY_BOARD_REPORT"` — a new
    `TemplateTypeTrainingReport = "TRAINING_REPORT"` constant goes here.
  - A `<feature>ReportData { boardReportMeta; Rows []<feature>ReportRow }` struct pair per report
    (e.g. lines 87-100 for disciplinary) — one row struct per output row.
  - `renderBoardReportHTML(ctx, templateType, data, fallbackHTML)` (line 339-370): loads the
    tenant's uploaded `.html` tbl_template (`tbl_template` row where `type = templateType` and
    `is_current = true`), parses it with Go's **`html/template`** (genuinely supports
    `{{range .Rows}}...{{end}}` for a variable-length row list — this is real repeating-row
    templating, tenant-customizable), executes it against `data`. If no template is uploaded yet,
    falls back to a code-generated HTML string with the same loop (e.g.
    `fallbackDisciplinaryBoardReportHTML`, line 486) — same visual shape, just not customizable
    until a tenant uploads their own `.html` template.
  - End-to-end flow to copy (`backend/internal/logic/workforce/disciplinary_board_export.go:125-194`,
    `BoardReport` method): query filtered rows → map to report-row structs → `renderBoardReportHTML`
    → `pdfconvert.ToPDF(ctx, "<name>.html", []byte(htmlBody))` → upload to
    `tenants/<tenant>/reports/<name>-<uuid>.pdf` via `storage.Upload` → return a signed URL +
    `expires_in_seconds` + `row_count` (`DisciplinaryBoardReportRes` shape,
    `backend/api/v1/workforce/disciplinary_board.go:85-90`).
- **DTO shape to mirror**: `DisciplinaryBoardReportReq`
  (`backend/api/v1/workforce/disciplinary_board.go:71-83`) — filters only, no row selection (whole
  filtered set becomes the report), no `reason_code` requirement (that's export-only, line 48).
- **Frontend pattern to mirror**: `DisciplinaryBoard.tsx` — permission-gated
  (`hasPermission(role, "disciplinary-board:report")`, line 90) header "Report" button
  (line 288-296) → `useReportDisciplinaryBoardMutation` → opens a shared PDF preview modal with a
  `title`/`filename` prop (line 591-597) — reuse that same PDF-preview modal component for training.
- **Template registration** (three places, keep in sync — see
  `Report_Templates_ID_Card_Labor_Ministry_NSSF_ODT_backend_frontend.md`):
  1. Migration widening `tbl_template_type_check` to include `TRAINING_REPORT`.
  2. `backend/api/v1/workforce/templates.go` — every `v:"in:..."` template-type tag.
  3. `frontend/src/components/admin/NewTemplateModal.tsx` — `TEMPLATE_TYPES` array +
     `PLACEHOLDER_MAP` (placeholders exposed to whoever designs the tenant's `.html` template, e.g.
     `{{.CompanyName}}`, `{{range .Rows}}{{.EmpCode}}{{end}}`, etc. — document the exact field names
     from the new report-row struct here).

## Data shape

- **Row = one training participant** within a matching completed session (not one row per session —
  a session with 12 trainees produces 12 rows), joined `tbl_training_participant` →
  `tbl_training_session` (date, programme, status) → `employees` (emp_code, full_name, department,
  line, position — same join path documented in
  [[Training_Schedule_And_Trainee_List_Print_backend_frontend]]).
- **Filters**: session date range, programme, department/line/position — mirror
  `DisciplinaryBoardReportReq`'s filter shape. Default `tbl_training_session.status = 'COMPLETED'`
  (this is specifically the *completed* training report per the ask); consider whether to also let
  the filter include `CANCELLED` sessions or keep it strictly `COMPLETED`-only — **recommend
  strictly `COMPLETED`-only**, matching the report's name.
- **Ordering**: recommend the same convention established in
  [[Training_Schedule_And_Trainee_List_Print_backend_frontend]] — by session date, then production
  line, then employee code within each session — for consistency across the training feature's
  printed outputs, though the user didn't explicitly ask for line/emp-code ordering on this
  particular report; confirm before assuming.
- **Attendance column**: participant `status` (`COMPLETED` / `ABSENT` — `ENROLLED`/`CANCELLED`
  shouldn't appear once [[Training_Attendance_Review_And_Complete_Session_backend_frontend]]'s
  "block complete while anyone is still ENROLLED" rule is in place, but render defensively either
  way).

## Scope

### Backend
- [x] Add `TemplateTypeTrainingReport` constant + `trainingReportData`/`trainingReportRow` structs
      in `board_report_templates.go`, following the existing per-feature pattern exactly.
- [x] `POST /training/report` (or `/training-board/report`, match whatever base path the training
      board ends up using) — `TrainingReportReq`/`Res` DTOs in `training.go`, mirroring
      `DisciplinaryBoardReportReq`/`Res`.
- [x] Service method mirroring `BoardReport` (`disciplinary_board_export.go:125-194`): filtered
      query → `buildTrainingReportData` → `renderBoardReportHTML` → `pdfconvert.ToPDF` → upload →
      signed URL response.
- [x] Migration: widen `tbl_template_type_check` with `TRAINING_REPORT`.
- [x] RBAC: add the new route to `backend/internal/consts/rbac.go`, same role set as other training
      routes.

### Frontend
- [x] Header "Report" button on `TrainingBoard.tsx`, permission-gated, calling a new
      `useReportTrainingMutation`, opening the existing shared PDF preview modal component (same one
      `DisciplinaryBoard.tsx` uses) with an appropriate title/filename.
- [x] `NewTemplateModal.tsx`: add `TRAINING_REPORT` to `TEMPLATE_TYPES` + its `PLACEHOLDER_MAP`
      entries so tenants can design/upload their own `.html` layout.

## Related

- [[Training_Schedule_And_Trainee_List_Print_backend_frontend]] (now `todos/MOD-01/`, already
  shipped) chose a different mechanism — a per-session HTML-loop PDF (option (b) from that file,
  not tbl_template-driven) — since it prints one session's own schedule + trainee list, not a
  filtered cross-session board report. This report is a distinct shape (many sessions, one
  filtered/period report, like the other board reports) and should use `board_report_templates.go`
  regardless of what the print task ended up doing — no conflict between the two.
- Depends on `todos/MOD-01/Training_Attendance_Review_And_Complete_Session_backend_frontend.md`
  (also already shipped) for there to be any `COMPLETED` sessions/participants to report on —
  confirm its actual shipped shape (endpoint names, exact status-transition rules) still matches
  what this task assumes before implementing, since it may have landed differently than the
  original spec described.
