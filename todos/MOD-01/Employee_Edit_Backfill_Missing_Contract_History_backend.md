# Employee Edit — If Contract History Is Empty, Backfill It (Self-Healing Safety Net)

**Source:** User, 2026-08-29, verbatim: *"employee edit, if employee contract history = nil,
initial employee contract."*

**Status:** Not started

**Directly related to two other tasks — read both before implementing:**
- `todos/MOD-01/Employee_Contract_History_Backfill_backend.md` (Done, 2026-08-23) — the one-time
  bulk backfill tool this reuses.
- `todos/New_Employee_Auto_Create_Initial_Contract_History_backend.md` (Not started) — the
  complementary fix for `Create()` so *new* employees stop landing with zero history in the first
  place. **This task is not a substitute for that one** — see "How this relates" below.

---

## The gap this closes

`tbl_employee_contract` is only ever written by explicit contract actions (`ContractCreate`,
`ContractEvaluationMgmtDecision`, `ContractBatchRenew`) — `employees.Create()` still doesn't write
one (that's the other task above). A one-time bulk backfill (`hack/backfill-contract-history`,
already shipped 2026-08-23) fixed every employee that had zero history *at the time it ran*, but
nothing stops the same zero-history state from recurring afterward — a new employee created before
the `Create()` fix ships, any direct-SQL-inserted record, or any other edge case that bypasses
normal contract-management actions. The bulk tool is a one-shot fix, not an ongoing guarantee.

**Ask:** make Employee Edit (`PATCH /employees/:id`) self-healing — whenever someone edits an
employee who currently has zero `tbl_employee_contract` rows, backfill their contract history as
part of that edit, the same moment HR happens to touch the record, instead of waiting for someone
to notice and re-run the bulk tool.

## Reuse `generateContractChain` — do not insert a single naive row

The already-shipped backfill has a clean, per-employee, already-transactional function:
`generateContractChain(ctx, tenantID, employeeID, joinDate, basicSalary, actorID, stage)`
(`contract_history_backfill.go:110+`). **This is what must be called here** — not a simplified
"insert one row using the employee's current `employment_contract_id`" approach, for the same
reason the original backfill task rejected that shape: an employee who's been employed for, say,
3 years needs a *plausible chain* up to their correct current stage (Probation → FDC → ... →
PERMANENT, per `decideNextContract`'s tenure rule), not a single freshly-dated row that would
misrepresent them as just starting Probation today. `generateContractChain` already does exactly
this and already returns the resulting contract type ID to write back onto
`employees.employment_contract_id` — reuse that return value the same way
`BackfillEmployeeContractHistory` does.

## Where to hook it

Inside `Patch` (`employee_registry_service.go:407+`), within its existing `dbkit.Transaction`:

1. Check `id NOT IN (SELECT DISTINCT employee_id FROM tbl_employee_contract)` for `req.ID` — same
   condition the batch backfill's employee-selection query already uses, so behavior is identical
   for "has history" vs. "needs backfill."
2. If true: load the employee's `join_date`/`basic_wage_monthly` (already need to be read/available
   in `Patch`'s existing flow or a cheap extra lookup), call `generateContractChain` with
   `reqctx.UserID(ctx)` as the actor — note this is actually **better** than the batch job's
   workaround of using `created_by` (a real authenticated user is always available inside a live
   `PATCH` request, unlike the unauthenticated background-job context `generateContractChain`'s
   batch caller runs in).
3. Update `employees.employment_contract_id` to the chain's resulting final-stage type ID, same as
   the batch backfill does — happens naturally in the same transaction as whatever else `Patch` is
   already updating.
4. This must not fire for terminated/archived employees — mirror the batch backfill's own
   `is_archived = false` / `employee_status != 'TERMINATED'` guards (`Patch` already calls
   `EnsureNotTerminated` up front, so the terminated case may already be covered — confirm archived
   employees can even reach `Patch` before assuming the guard is redundant).

## How this relates to the `Create()` task — both are needed, neither replaces the other

- `Create()` fix: stops **new** employees from ever having zero history (prevention).
- This task: **heals** any employee who still ends up with zero history anyway — pre-existing
  stragglers, timing gaps before the `Create()` fix ships, or any future edge case that bypasses
  normal creation (cure). Since `Patch` already happens naturally whenever HR maintains a record,
  this makes the zero-history state effectively self-correcting over time without needing another
  manual bulk-tool run.

## Explicitly not changing

- `BackfillEmployeeContractHistory` / `hack/backfill-contract-history` itself — still useful as a
  one-shot "fix everyone right now" tool; this task doesn't replace it, just adds a live trigger
  for the same underlying logic.
- `generateContractChain`'s stage-progression rule or wage-history assumption (flat, current
  `basic_wage_monthly`) — unchanged, inherited as-is from the already-shipped backfill.
