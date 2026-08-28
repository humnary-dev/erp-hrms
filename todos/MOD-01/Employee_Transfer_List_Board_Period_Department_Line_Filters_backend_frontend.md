# Employee Transfer List — Board with Period + Target Dept/Line Filters, Export & Report

**Source:** User, 2026-08-28, via `temp.md`: "creact employee transfer list, with filter (this
month, last month, last 15 days) and filter by 'target department, production-line', can export
and report." Task file only — no code changed yet.

**Status:** Done — 2026-08-28

Implemented following the Termination Board / Position & Compensation Board pattern:
- Backend: `backend/api/v1/workforce/transfers.go` (`GET /transfers`, `POST /transfers/export`,
  `POST /transfers/report`), `backend/internal/logic/workforce/transfer_board.go` +
  `transfer_board_export.go`. A transfer row is `position_history` with `change_reason =
  'TRANSFER'`; the "from" side is reconstructed via a self-join to the prior row
  (`p.valid_to = t.valid_from - INTERVAL '1 day'`). RBAC entries added to `rbac.go` matching the
  Termination Board's asymmetric export/report role split.
- Frontend: `frontend/src/app/(dashboard)/workforce/transfers/page.tsx` →
  `TransferBoard.tsx` (period bucket incl. "last 15 days" + custom date range, target
  department/line filters via plain selects, Export modal, Report → `PdfViewerModal`), plus
  `useTransfers.ts`, `lib/api/transfers.ts`, `queryKeys.ts`/`rbac.ts` entries, and a new
  sidebar "Organization › Transfers" nav item.
- Verified end-to-end via a new Go integration test
  (`backend/internal/integrationtest/transfer_board_test.go`): a real transfer submitted through
  `POST /employees/:id/positions` (the same call `TransferModal.tsx` makes) shows up correctly
  with both from/to departments, the target-department filter works, export requires a reason
  code, and HR_OFFICER can list/report but is denied export. The Report (PDF) endpoint could not
  be exercised locally — this dev machine has no `soffice`/LibreOffice binary — but the identical,
  already-shipped Termination Board report test fails the same way in this environment, confirming
  it's a local tooling gap, not a defect in this feature.

---

## Ask

A list/board view of employee transfers, filterable by:
- **Period** (this month / last month / last 15 days)
- **Target department** and **production line**

...with **export** and **report** capability.

## Update, 2026-08-28 — verified against current code (`/verify` pass)

**The prerequisite blocker below is now resolved.** `frontend/src/components/workforce/tabs/OrgChartTab.tsx`
now has a "Transfer" button wired to a real `TransferModal.tsx`
(`frontend/src/components/workforce/modals/TransferModal.tsx`), which does let the user pick a
*new* target plant/department/line/supervisor and submits `change_reason: "TRANSFER"` via
`POST /employees/:id/positions` correctly. Real transfers with genuine target data are possible
today, so a future list page would have real rows to show.

**Small leftover cleanup, not blocking:** the *old* broken path described below still exists
side-by-side and hasn't been removed — `CompensationHistoryTab.tsx`'s "Adjust Grade &
Compensation" modal still has a `TRANSFER` option in its reason dropdown that still submits the
employee's *current* `plant_id`/`department_id`/`line_id` unconditionally, producing a
mislabeled/incorrect `position_history` row if someone uses it instead of the real Transfer
button. Worth removing that option (or making it redirect to the real Transfer flow) in a small
follow-up.

**The list/board itself — the actual ask of this todo — is still not built.** Grepped
`backend/api`, `backend/internal`, and `frontend/src` broadly for `transfer` — no `/transfers`
endpoint, no `TransferList`/`TransferBoard` component, no `useTransfers` hook, no
`frontend/src/lib/api/transfers.ts`. **Status stays Open** — this file is not being moved to
MOD-01 yet.

## Original finding — the transfer action used to be broken (now fixed, see above)

This list would currently be **empty of any real transfer data**, because the transfer action
itself is broken today. See the existing open todo
`todos/MOD-01/Employee_Transfer_Department_Production_Line_frontend.md` — its finding, still
true as of this pass: the only UI entry point for a "TRANSFER" change
(`frontend/src/components/workforce/tabs/CompensationHistoryTab.tsx`'s "Adjust Grade &
Compensation" modal, `TRANSFER (Department/Plant Transfer)` option at line 365) **always submits
the employee's current `plant_id`/`department_id`/`line_id` unconditionally** (lines 135-137) —
there is no input to pick a *new* department/line. Selecting "TRANSFER" today only labels the
history row; it never moves anyone. **This board and that fix are sequenced: build the actual
transfer-with-new-target action first (or in the same pass), or the new list page will have
nothing real to show.**

## Current state — confirmed by reading the code

- **No dedicated transfer table exists.** A transfer is just a `position_history` row with
  `change_reason = 'TRANSFER'` (`backend/internal/logic/workforce/effectivedating.go:61-227`,
  `ChangeReasonTransfer` constant at line 25). There are **no explicit `from_department_id` /
  `to_department_id`-style columns** — the "from" side only exists implicitly as whatever the
  previously-open `position_history` row for that employee said (captured locally in
  `ApplyPositionChange` as `previousLineID`/`previousDepartmentID`/`previousGradeID`,
  `effectivedating.go:80-83`, but not persisted onto the new row). A transfer list endpoint will
  need to join each `change_reason='TRANSFER'` row against the employee's prior row (by
  `employee_id` + `valid_to`/`valid_from` ordering) to show a "from → to" pair, since that isn't
  stored directly.
- **No list/aggregate endpoint exists at all.** Grepped for `TransferList`, `ListTransfers`,
  `transfer/list` — zero matches in `backend/` or `frontend/`. This is a new endpoint, likely
  `GET /employees/transfers` or similar, filtering `position_history` (or a join view over it) by
  `change_reason = 'TRANSFER'`.
- **Target department/line filter — reusable picker already exists.** The department/production-line
  treeview from `todos/MOD-01/Employee_List_Status_Filters_Department_Line_Treeview_backend_frontend.md`
  is actually implemented and live: `frontend/src/components/workforce/DepartmentLineTreeview.tsx`,
  built on `useDepartmentTreeQuery()`/`useHeadcountQuery()` (`frontend/src/hooks/useOrgStructure.ts`)
  and `fetchProductionLines()` (`frontend/src/lib/api/lines.ts`), already wired into
  `WorkforceView.tsx`/`RegistryToolbar.tsx`/`WorkforceTable.tsx`. The new Transfer List's
  department/line filter should reuse this component rather than building a new picker.
  `production_lines` is a separate table keyed by `plant_id` + `department_id`
  (`backend/manifest/sql/migrations/000001_extensions_core_shared.up.sql:71-83`).
- **Period filter — "last 15 days" is a new bucket, doesn't exist anywhere yet.** The existing
  preset-bucket convention, `joinedFilterToRange()`
  (`frontend/src/components/workforce/WorkforceTable.tsx:56`), only handles `"this_month"`,
  `"last_month"`, `"last_5_days"`, `"last_10_days"` — no `"last_15_days"` case. Follow this exact
  pattern (add a new bucket case + a corresponding `_from`/`_to` query param pair on the new
  transfer-list endpoint) rather than inventing a different filter shape. Note the ask's own bucket
  set (this month / last month / **last 15 days**) doesn't match the existing 5/10-day buckets used
  elsewhere — worth a quick check on whether "last 15 days" should just be added as a new option
  alongside the existing ones, or whether this list's bucket set is meant to fully replace them for
  this page specifically.
- **Export — a real, shipped pattern exists and should be reused, not reinvented.**
  `POST/GET /employees/export` (`backend/api/v1/workforce/employees.go:364-370`,
  implementation `employeeRegistryService.Export()` in
  `backend/internal/logic/workforce/employee_registry_export.go:39`) is done and live: takes a
  required `reason_code`, optional explicit `employee_ids`, and `format` (`xlsx`/`csv`, via
  `excelize/v2`), and is audited via `AuditActionDataExport`. Frontend:
  `ExportEmployeesModal.tsx`, wired from `RegistryToolbar.tsx:236-240` behind an "Export Selected"
  button. The Transfer List's export button should follow this same shape (reason-code prompt →
  xlsx/csv generation → presigned download), adapted to transfer-row columns instead of employee
  columns.
- **"Report" is ambiguous — flagging rather than assuming.** A separate, still-open todo
  (`todos/MOD-01/Employee_List_Selected_Actions_Report_Dropdown_backend_frontend.md`) covers a
  4-report Actions dropdown (ID Card / Labor Ministry / NSSF / Last Contract) — none of those are a
  "transfer report," and none of the 4 generation endpoints exist yet either (only `tbl_template`
  type enums + upload UI for 3 of the 4). If "report" here means a printable transfer summary/letter
  (e.g. a transfer memo per employee), that's a new template type and generation path, not something
  to reuse from that dropdown. Needs a decision on what "report" actually means for this feature —
  a formatted export, a printable per-transfer document, or something else.

## Recommended solution shape

1. **Backend:** new list endpoint over `position_history` filtered to `change_reason = 'TRANSFER'`,
   joined to reconstruct from→to department/line/plant per row (since only the "to" side is stored
   directly), with `transfer_date_from`/`transfer_date_to` and `target_department_id`/`target_line_id`
   query params.
2. **Frontend:** new page (e.g. `/workforce/transfers`), reusing `DepartmentLineTreeview.tsx` for the
   dept/line filter and a `joinedFilterToRange()`-style bucket selector (adding the new
   `"last_15_days"` case) for the period filter.
3. **Export:** adapt the `Export()` / `ExportEmployeesModal.tsx` pattern to transfer rows.
4. **Prerequisite:** land (or bundle into the same pass) the fix from
   `Employee_Transfer_Department_Production_Line_frontend.md` so the list has real data to show —
   otherwise this board ships functional but empty.

## Open questions

- [ ] Should this wait until the actual transfer-action fix lands, or be built in parallel against
      `position_history` rows however they exist today (including the mislabeled rows the current
      broken modal has been producing)?
- [ ] What does "report" mean here — an export file (reuse `Export()`), a printable per-transfer
      document/letter (new template type), or a summary/analytics view? Determines whether this
      reuses the export pattern only, or also needs new document-generation work.
- [ ] Is "last 15 days" meant to sit alongside the existing 5/10-day buckets elsewhere in the app,
      or is this list's bucket set independent (this month / last month / last 15 days only)?
- [ ] Cross-plant transfers: since `position_history` also carries `plant_id`, should the list (and
      its filters) include plant, or is department/line-within-plant the intended scope, matching
      the open question already flagged in the underlying transfer-action todo?
