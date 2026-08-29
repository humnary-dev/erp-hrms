# New Employee (Wizard) & Import Employee Must Auto-Create Initial Contract History Row

**Source:** User, 2026-08-29, verbatim: *"new employee or import employee must generate contract
history selected contract type, contract_start should date of joined, contract_end plant->
contract setting."*

**Status:** Not started

---

## Current state — confirmed by reading the code

`employeeRegistryService.Create` (`employee_registry_service.go`) — the single path both the Add
Employee wizard and bulk import (`processBulkImportRows` → `svc.Create`) funnel through — **never
writes a `tbl_employee_contract` row**. Confirmed by grep: every `INSERT ... tbl_employee_contract`
in the codebase lives in `position_compensation_contracts.go`'s `ContractCreate` (the manual
"Add Contract" action, `POST /employees/:id/contracts`) or in the contract-renewal/evaluation flows
(`position_compensation_evaluations.go`) — none of them fire from employee creation.

**Practical effect:** an employee created via either the wizard or bulk import has **zero contract
history rows** until someone opens Contract History and manually adds one later, even though
`EmployeeCreateReq` already carries `EmploymentContractID`, `JoinDate`, and `BasicWageMonthly` — all
the inputs an initial contract row needs are already being submitted, just never written to
`tbl_employee_contract`.

## What to build

On successful employee creation (both paths — see "Where to put it" below), also insert one
`tbl_employee_contract` row using data already present on `EmployeeCreateReq`:

- `employment_contract_id` = `req.EmploymentContractID` (the type already selected in the wizard /
  resolved from the CSV's `employment_contract_name`).
- `contract_from` = `req.JoinDate` — matches the ask exactly ("contract_start should date of
  joined").
- `duration` = the selected employment contract type's own `tbl_employment_contract
  .default_duration_months` (needs a lookup — `EmployeeCreateReq` doesn't carry a duration field
  today). If that contract type has no default duration configured (e.g. a PERMANENT type, which
  `MaybeAutoPromoteWage`'s existing doc comment already treats as "individually negotiated" /
  indefinite), leave `duration`/`contract_to` unset — same guard `ContractCreate` already uses
  (`if req.DurationMonths > 0`).
- `contract_to` = `DeriveContractEndDate(ctx, joinDate, duration)` when duration > 0 — **reuse the
  existing function** (`profilevalidation.go`), don't reimplement its date math. This is the same
  function manual Contract creation already calls, driven by the tenant's `profile_setting
  .contract_end_pattern`/`contract_end_day_threshold`.
- `basic_salary` = `req.BasicWageMonthly` (already being submitted).
- `status` = `"ACTIVE"`.

**Reuse `ContractCreate`'s logic rather than duplicating the insert** — either call it directly
(constructing a `ContractHistoryCreateReq` from the just-created employee's ID + these fields) or
extract its core insert+`DeriveContractEndDate`+`MaybeAutoPromoteWage` logic into a shared internal
helper both `ContractCreate` and `Create` call. Don't hand-roll a second copy of that insert.

## Clarification needed — "plant -> contract setting"

Searched the whole codebase for any per-**plant** contract setting (a plant-scoped override of
contract duration/end-date rules) — **it doesn't exist anywhere**. The only real "contract setting"
in this app is the **tenant-wide** `profile_setting.contract_end_pattern` /
`contract_end_day_threshold`, which is exactly what `DeriveContractEndDate` already reads and is
what manual Contract creation already uses. Best guess is that's what was meant here (i.e.
"[Employment] Contract setting," not literally "the plant's contract setting") — flagging this
explicitly rather than silently guessing, since the alternative reading (a genuine new per-plant
contract policy override) doesn't exist today and would be a materially bigger, separate task
(new settings entity, UI, migration) rather than "reuse what's already there."

## Where to put it

Both the wizard and bulk import already call the *same* `Create` function — so this belongs
**inside `Create` itself**, once, not duplicated into `BulkImportCreate`/`processBulkImportRows`
separately. Should run inside the same `dbkit.Transaction` the employee INSERT already runs in, so
a failure to create the contract row rolls back the whole employee creation rather than leaving a
half-onboarded employee with no contract — an employee with no initial contract row is exactly the
data-integrity gap this task exists to close, so this shouldn't be best-effort/silently-skippable.

## Side effect worth a decision, not just an assumption

If this reuses `ContractCreate`'s logic wholesale, `MaybeAutoPromoteWage` (an opt-in tenant toggle,
`profile_setting.auto_promote_basic_wage_monthly...`) would also fire on this initial contract.
Since the employee's `basic_wage_monthly` was just explicitly set at creation (by the user, or from
the selected grade's default via the wizard's own auto-fill), auto-promoting it again immediately
after to the contract type's default wage could silently overwrite what was just entered. Worth
confirming whether that toggle should apply on initial hire or only on later contract
renewals/changes — flagging rather than assuming either way.

## Explicitly not changing

- `ContractCreate` itself, `DeriveContractEndDate`, or the tenant `profile_setting` schema.
- Manual "Add Contract" / Contract History tab behavior for existing employees — unaffected.
