# Employee Contract List Board — Filtered Modal (Contract Type, Status, Expired Period), Report & Excel Export

**Source:** User, 2026-08-28: "create task contract management is employee contract list with modal
fileted(contract type, status, expired period), contract list report and excel export, and anoter
employement contract." Task file only, per the standing task-creation convention — no code changed
yet. Must follow the two standing template rules already in memory
([[feedback_reports_need_templates]], [[feedback_exports_need_templates]]) — Report and Export both
need to be `tbl_template`-backed from day one, not hardcoded HTML/columns.

**Status:** Done

---

## Ask

A management/board view across **all employees'** signed contracts (not scoped to one employee),
with a **filter modal** offering:
- **Contract type** (e.g. Probation, FDC, UDC — whatever contract types the tenant has defined)
- **Status** (ACTIVE / EXPIRED / RENEWED / TERMINATED)
- **Expired period** (contracts expired/expiring within some window)

...plus **Report** and **Excel Export** capability — mirroring the board pattern already built for
Transfers, Disciplinary Records, Position & Compensation, Employee Union Management, and Employee
Documents.

The ask also mentions "**and another employment contract**" — read literally this is ambiguous; see
the "Two different 'contract' concepts already exist" note below and the open question about it.
Most likely it's the user flagging that this new board (actual signed contracts, `tbl_employee_contract`)
is a *different* thing from the existing "Employment Contract" master-data page (contract *type*
definitions, `tbl_employment_contract`) — worth confirming rather than assuming.

## Current state — confirmed by reading the code

**Per-employee contract history already exists and works well; there is no cross-employee board at
all.** Same shape of gap as every prior board before it was built (Union, Disciplinary, Transfer,
Employee Document).

- **Schema** (`backend/manifest/sql/migrations/000016_tbl_employee_contract.up.sql`):
  `tbl_employee_contract` — `id, employee_id, employment_contract_id (FK), contract_from (DATE),
  contract_to (DATE), duration (months), status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status
  IN ('ACTIVE','EXPIRED','RENEWED','TERMINATED')), basic_salary, tenant_id`, indexed on
  `(employee_id, contract_from DESC)`. The `status` column already matches the ask's "status" filter
  exactly — no new enum/mapping needed. `contract_to` is the natural column for the "expired period"
  filter.
- **Two different "contract" concepts already exist — don't conflate them:**
  1. `tbl_employee_contract` — an actual **signed contract instance** for one employee (what this
     new board lists). Per-employee CRUD lives in `position_compensation_contracts.go`'s
     `ContractList`/`ContractCreate` (`GET/POST /employees/:id/contracts`), surfaced today only via
     `ContractHistoryTab.tsx` on the Employee Detail page.
  2. `tbl_employment_contract` — the **master list of contract *types*** (code, name, other_name,
     default_duration_months, default_basic_wage_monthly, next_employment_contract_id for renewal
     chaining, a linked print template). Full CRUD already exists:
     `position_compensation_contracts.go`'s `EmploymentContractList/Create/Patch/Delete`
     (`GET/POST/PATCH/DELETE /employment-contracts`, `rbac.go:98-101`), with a working admin UI —
     `frontend/src/components/admin/ContractFormModal.tsx`. This is what the new board's "contract
     type" filter dropdown should read from (`useEmploymentContractsQuery()` already exists in
     `hooks/useEmployeeSubResources.ts`) — **it does not need to be built**, just consumed.
- **A near-identical query already exists as a blueprint, but scoped to alerts only**
  (`position_compensation_evaluations.go:28`, `ContractExpiringList`): joins
  `tbl_employee_contract c` → `employees e` → `tbl_employment_contract tc` → `plants`/`departments`/
  `production_lines`/`tbl_position`, hardcoded to `status = 'ACTIVE' AND contract_to <= targetDate`
  (a "days-until-expiry" alert list), filterable today only by `plant_id`/`department_id`/
  `contract_type_code`. The new board endpoint is this same join shape, generalized: drop the
  hardcoded status/date constraint and instead accept the three ask filters (contract type, status,
  and a contract_to period/bucket) as real parameters — very little new querying logic needed.
- **`GET /workforce/contracts/expiring` already exists and is a *different* feature** (a
  proactive alert list feeding notifications — see
  [[Plant_Notification_Types_New_Employee_Change_Contract_Expiry_backend]]), not to be confused with
  or replaced by this board.
- **The `/workforce/contracts` route is already taken** — `frontend/src/app/(dashboard)/workforce/
  contracts/page.tsx` renders `ContractEvaluationBoard.tsx` (the contract evaluation/renewal
  workflow board). This new board needs its own route (see open questions).
- **RBAC** (`rbac.go:65-68, 98-101, 196-206`): per-employee contract routes are `HRAdmin`-only;
  `/employment-contracts` (master types) is `HRAdmin, SystemAdmin`; `/contracts/expiring` and
  `/contracts/evaluations` are `HRAdmin, SystemAdmin, PlantManager(, PayrollManager)`. No consistent
  single precedent to copy — needs a decision (see open questions), same situation the Document
  Board todo hit.
- **Report/Export mechanism is now mature and proven** — six boards already use it:
  - Report: `TemplateTypePositionCompensationReport`, `TemplateTypeTransferReport`,
    `TemplateTypeTerminationReport`, `TemplateTypeDisciplinaryBoardReport`,
    `TemplateTypeEmployeeUnionReport`, `TemplateTypeEmployeeDocumentReport` all live in
    `backend/internal/logic/workforce/board_report_templates.go`, each with its own
    `build*ReportData`/`fallback*ReportHTML` pair driven by `renderBoardReportHTML()`.
  - Export: the matching `TemplateType*Export` consts live in
    `backend/internal/logic/workforce/board_export_templates.go`, same one-per-board shape.
  - `templates_service.go` already lists every one of these template-type strings as valid for admin
    template management. Adding `EMPLOYEE_CONTRACT_REPORT` / `EMPLOYEE_CONTRACT_EXPORT` is a matter
    of following an established pattern six times over, not building new infrastructure.
  - Filter-building pattern to mirror: `transfer_board.go`'s `transferBoardFilters` struct +
    `applyTransferBoardFilters()` — one shared filter function so the list, export, and report
    endpoints all read identical rows for a given filter set.
- **Frontend — only the per-employee tab exists.** `ContractHistoryTab.tsx` (367 lines) already
  renders a styled status badge (`statusBadgeCls`: ACTIVE/RENEWED/TERMINATED color mapping —
  EXPIRED isn't currently styled there, worth checking) for one employee's contracts. No board page,
  no filter modal, no cross-employee contract list anywhere in `frontend/src`.

## Recommended solution shape

1. **Backend board endpoint**: new `GET /employee-contracts` (naming TBD, see open questions),
   generalizing `ContractExpiringList`'s join (`tbl_employee_contract c` → `employees e` →
   `tbl_employment_contract tc` → plant/department/line/position) into a
   `contractBoardFilters` struct + `applyContractBoardFilters()` shared by list/export/report,
   parameterized by:
   - `status` — direct match against the `status` enum column.
   - `contract_type_id` (or code) — match against `tc.id`/`tc.code`.
   - Expired-period bucket on `contract_to` — see open question on bucket shape (forward-looking
     `Expired / Expiring in 30/60/90 days` vs backward-looking `this_month/last_month/custom`, same
     question the Document Board todo raised for `expiry_date` — these are the same kind of column).
2. **RBAC**: add `GET .../employee-contracts(/export|/report)` entries to `rbac.go`. Recommend
   confirming against the closest precedent — per-employee contract routes are `HRAdmin`-only today,
   but `/contracts/expiring` (same underlying data, just pre-filtered) already allows
   `SystemAdmin`/`PlantManager`. Pick one and apply it consistently rather than inventing a third
   role set.
3. **Report**: new `TemplateTypeEmployeeContractReport = "EMPLOYEE_CONTRACT_REPORT"` in
   `board_report_templates.go`, with a `buildEmployeeContractReportData`/
   `fallbackEmployeeContractReportHTML` pair alongside the existing six.
4. **Export**: new `TemplateTypeEmployeeContractExport = "EMPLOYEE_CONTRACT_EXPORT"` in
   `board_export_templates.go`, following the same proven per-board pattern (see
   `transfer_board_export.go` for the shape: build filtered rows once, hand to the Excel-template
   renderer).
5. **Frontend**: new board page + `ContractListBoard.tsx`, cloning the RBAC-gated Export/Report
   button structure already used by `TransferBoard.tsx`/`DisciplinaryBoard.tsx`. New
   `ContractFilterModal.tsx`, cloning `TransferFilterModal.tsx`/`DisciplinaryFilterModal.tsx`
   (`size="fit"` per [[modal_size_convention]]), filters go in the modal while search stays inline
   per [[Disciplinary_Board_Filters_To_Modal_Search_Stays_Inline_frontend]]'s established convention:
   - **Contract type** — plain `<select>` fed by the *existing* `useEmploymentContractsQuery()`.
   - **Status** — plain `<select>` over the four DB enum values.
   - **Expired period** — bucketed date-range filter on `contract_to` (see open question on shape).
6. New sidebar nav entry (distinct from the existing "Contract Evaluation" entry at
   `/workforce/contracts`) and i18n labels (EN/KM/ZH per [[i18n_system]]), matching every prior
   board.

## Open questions

- [ ] **What does "and another employment contract" mean concretely?** Candidates: (a) nothing to
      build — just the user flagging that this board is distinct from the existing Employment
      Contract *type* master-data page, so don't conflate them; (b) the board needs a visible
      link/action to that existing master-data page (e.g. "Manage Contract Types"); (c) something
      not yet covered by either existing feature. Needs the user to clarify before implementation
      starts — the rest of this task spec assumes (a).
- [ ] Exact expired-period bucket shape: forward-looking tiers (`Expired`, `Expiring in 30/60/90
      days`, `All`, `Custom range`) vs the backward-looking `this_month/last_month/last_15_days/
      custom` convention used by Transfer/Union/Disciplinary boards' *transaction-date* filters —
      same open question the Document Board todo raised for `expiry_date`; worth resolving both
      the same way for consistency since they're the same kind of column.
- [ ] RBAC role set for the board/export/report routes — match the narrower per-employee contract
      routes (`HRAdmin` only) or the wider `/contracts/expiring` set (`HRAdmin, SystemAdmin,
      PlantManager`)?
- [ ] Exact route/page naming: `/workforce/employee-contracts`, `/workforce/contracts/list`, etc. —
      must not collide with the existing `/workforce/contracts` (Contract Evaluation Board).
- [ ] Should the board default to showing all statuses, or default to `ACTIVE` with the others
      available via the filter — same "sensible default vs. show-everything" question raised on
      prior boards (Union's `dis_active`, Document's `is_current`)?
- [ ] Should `RENEWED` contracts (superseded by a later one) surface on the board by default, or be
      hidden unless explicitly filtered for — they're historical rows still tied to the employee.
