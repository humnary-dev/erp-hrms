# Training Management — Board Filter Modal + Page-Wizard Add Flow

**Source:** User request (chat, 2026-08-29): "create task to build training management with filter modal (programme, period, position) and 'add new' work flow use page modal (page1-> {date, programme, ....} ->page2 {employee list with filtered by department, production-line, position})"
**Status:** Done

---

## Ask

Build a Training Management module (board/list page) with:
1. A filter modal on the board with fields: **programme**, **period**, **position**.
2. An "Add new" workflow implemented as a two-page modal wizard:
   - **Page 1** — session form: `date`, `programme`, plus other fields TBD (see Open questions).
   - **Page 2** — employee picker: list of employees filterable by `department` → `production-line` → `position`, for selecting who is enrolled in the session.

## Current state — confirmed by reading the code

- **Greenfield backend.** No `training`/`programme`/`period` tables, migrations, or models exist anywhere in `backend/manifest/sql/migrations/`.
- **RBAC scaffolding already reserved but unused.** `frontend/src/lib/rbac.ts:55` defines module id `"TRAINING-MANAGEMENT"`; its metadata block (`~line 80`) has `label: "14. Training Management"`, category `"Talent & Compliance"`, description `"Safety certifications, vocational skill training & compliance tracking"`, `defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "HR_OFFICER"]`. No route, page, or component consumes it yet.
- **Filter modal pattern to copy:** `frontend/src/components/workforce/disciplinary/DisciplinaryFilterModal.tsx` + wiring in `DisciplinaryBoard.tsx` (~lines 118–137). Same shape reused in `frontend/src/components/workforce/unions/EmployeeUnionBoard.tsx` and `frontend/src/components/workforce/transfers/TransferBoard.tsx`/`TransferFilterModal.tsx`:
  - Parent owns filter state; modal is a controlled dumb component (`isOpen`, `filters`, `onChange(patch)`, `onReset`, `onClose`).
  - Department options: `useDepartmentTreeQuery()` + `flattenDepartmentTree()` from `frontend/src/hooks/useOrgStructure.ts`.
  - Production line options: `fetchProductionLines(plantId?, departmentId?)` from `frontend/src/lib/api/lines.ts`, cascaded — enabled only once a department is picked.
  - Position options: `fetchPositions()` from `frontend/src/lib/api/masterData.ts`, not cascaded, 5-min `staleTime`.
  - Disciplinary's filter also has a period bucket (`ALL | this_month | last_month | last_15_days | custom` with a `DateInput` range when `custom`) — likely the right model for the "period" filter here too (see Open questions).
- **No shared wizard/multi-step-modal component exists.** `frontend/src/components/workforce/wizards/AddEmployeeWizard.tsx` and `BulkImportWizard.tsx` hand-roll it: local `const [step, setStep] = useState(1)`, a step-indicator row, `{step === N && (...)}` conditional blocks, prev/next buttons gated by per-step validity booleans (e.g. `canAdvanceStep1`). Build the training add-flow the same way — no reusable wizard to extend.

## Recommended solution

### Backend
- New migration adding:
  - `tbl_training_programme` (id, tenant_id, name, category?, active) — reference list of training programmes.
  - `tbl_training_session` (id, tenant_id, programme_id FK, date, plus page-1 fields TBD, created_by, created_at) — one row per scheduled training instance; this is what page 1 of the wizard creates.
  - `tbl_training_participant` (id, session_id FK, employee_id FK, status, created_at) — join table for page-2 enrollment.
- Endpoints, modeled on the disciplinary/union board pattern:
  - `GET /training/programmes` — for the programme filter and the page-1 select.
  - `GET /training/sessions?programmeId=&period=&positionId=&page=&pageSize=` — board list with the three filters.
  - `POST /training/sessions` — page-1 submit.
  - `GET /training/sessions/{id}/eligible-employees?departmentId=&lineId=&positionId=` — page-2 filtered employee list, reusing existing department/line/position query helpers used elsewhere in workforce.
  - `POST /training/sessions/{id}/participants` — bulk-add employees selected on page 2.

### Frontend
- New board page under the existing `TRAINING-MANAGEMENT` RBAC module (`frontend/src/lib/rbac.ts`) — route + component don't exist yet, need to be added alongside the module registration.
- `TrainingFilterModal.tsx`, modeled directly on `DisciplinaryFilterModal.tsx`:
  - `programme` — select, sourced from `GET /training/programmes`.
  - `period` — reuse the disciplinary bucket pattern (`ALL | this_month | last_month | custom` date range) unless the intended meaning is different (see Open questions).
  - `position` — select, sourced from `fetchPositions()`.
- `TrainingSessionWizard.tsx` (or similar), hand-rolled two-step modal like `AddEmployeeWizard.tsx`:
  - Page 1: `date`, `programme` select, + remaining fields TBD.
  - Page 2: employee list with cascading `department → production-line → position` filters (same three hooks as the filter modal), multi-select, submit → `POST /training/sessions/{id}/participants`.
- On final submit: `POST /training/sessions` (page 1) then `POST .../participants` (page 2 selection), close modal, refetch board list.

## Open questions — resolved for this implementation

- **Period:** Disciplinary-style bucket (`ALL | this_month | last_month | last_15_days | custom`) applied to `session_date` on the board filter.
- **Page 1 fields:** `date`, `programme`, plus `location`, `trainer`, `description`.
- **Programme admin:** Reference list only (`GET /training/programmes`); seeded in `dev_seed.sql`, no CRUD screen in this task.
- **Page 2:** Multi-select with “Select all filtered” shortcut; no max-participants cap.
- **Scope:** Session creation + roster only; no employee training-history tab or certification tracking (follow-up tasks).
