# Renew Contract — Floor Basic Wage at the Target Contract Type's Default Basic Wage

**Source:** User, 2026-08-25: "create task renew contract, if basic wage monthly smaller than
contract(employee_contract.contract_id).default_basic_wage, than default_basic_wage as basic_wage
in contract." Task file only — no code changed yet.

**Status:** Done — Implemented `FloorRenewalBasicWage` in `profilevalidation.go`, applied to `ContractBatchRenew`, `ContractEvaluationMgmtDecision`, `ContractWorkerDecision`, and `SuggestNextContract`, and verified via `TestContractBatchRenew_FloorsBasicWageAtTargetContractTypeDefault` in `contract_batch_renew_test.go`.
Independently re-verified 2026-08-25: read every call site rather than trusting this summary,
confirmed all three "Open questions" below are answered by the code (see that section), reran
`go build ./...`, `go vet ./...`, `go test ./internal/logic/workforce/...`, and
`go test ./internal/integrationtest/... -run TestContractBatchRenew` (both cases pass against an
isolated Postgres testcontainer), and `npx tsc --noEmit` — all clean.

---

## Ask

When renewing a contract, if the wage that would be written to the new contract is **smaller**
than the target contract type's `default_basic_wage_monthly`, use `default_basic_wage_monthly`
instead — i.e. the contract type's default acts as a floor, not a fixed override.

Mapping the user's shorthand to the real schema (confirmed by reading the code, not table names
that literally exist):
- "employee_contract.contract_id" → `tbl_employee_contract.employment_contract_id`, the FK on a
  contract-history row pointing at its contract type/template.
- "contract(...).default_basic_wage" → `tbl_employment_contract.default_basic_wage_monthly`
  (`manifest/sql/migrations/000002_employees.up.sql`), the per-contract-type default wage.
- "basic wage monthly" / "basic_wage in contract" → the wage being written to the new
  `tbl_employee_contract` row, column `basic_salary` (also mirrored onto
  `employees.basic_wage_monthly`).

## Investigation — confirmed by reading the code

### This is a different rule from the existing `MaybeAutoPromoteWage` toggle

`profilevalidation.go:94-143` (`MaybeAutoPromoteWage`) already reads
`tbl_employment_contract.default_basic_wage_monthly`, but it's gated behind the tenant toggle
`auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly`, and when
it fires it **unconditionally overwrites** the wage with the default (no comparison), writing
through `position_history`/`ApplyPositionChange` rather than directly into
`tbl_employee_contract.basic_salary`. It's only invoked from `ContractCreate`
(`position_compensation_contracts.go:68-128`), not from either renewal path below.

The user is asking for a **floor**, always applied during renewal, independent of that toggle:
`basic_salary = max(computed_wage, target_type.default_basic_wage_monthly)`.

### Renewal paths that would need this

**1. `ContractBatchRenew`** (`position_compensation_evaluations.go:508-618`) — the primary "Renew"
action wired to the Contract Evaluation Board's batch-renew flow
(`ContractEvaluationBoard.tsx`'s `executeBatchRenew` → `POST /contracts/batch-renew`).

Wage is currently computed at lines 553-559:
```go
var basicSalary float64
if item.NewBasicSalary != nil && *item.NewBasicSalary > 0 {
	basicSalary = *item.NewBasicSalary
} else {
	emp, _ := dbkit.Model(ctx, "employees").Where("id", item.EmployeeID).One()
	basicSalary = emp["basic_wage_monthly"].Float64()
}
```
`targetTypeID` (the type whose default we'd compare against) is already resolved earlier in the
same loop iteration, at lines 520-539 — either from `item.TargetContractTypeID` (manual override)
or from `SuggestNextContract`'s `sugg.SuggestedContractType.ID`. So the floor comparison can slot
in right after line 559, once both `basicSalary` and `targetTypeID` are known, before the
`newContract` map is built at line 562.

**2. `ContractEvaluationMgmtDecision`'s `DirectExecute` path** (`position_compensation_evaluations.go:447-498`)
— the single-employee "approve renewal now" flow. Wage is `req.ProposedBasicSalary` (line 480),
written straight from the caller with no server-side floor either. Same target-type resolution
pattern at lines 449-460 (`targetContractTypeID`). Not explicitly named by the user's request but
is the other code path that creates a renewal contract row — flagging as an open question below
rather than assuming it's in scope.

### Fetching the target type's default wage

`MaybeAutoPromoteWage` (`profilevalidation.go:103-111`) shows the exact query pattern already used
in this codebase for this lookup:
```go
defaultWage, err := dbkit.Model(ctx, "tbl_employment_contract").
	Where("id", employmentContractID).
	Value("default_basic_wage_monthly")
if err != nil {
	return fmt.Errorf("...: %w", err)
}
if defaultWage.IsEmpty() {
	return nil // e.g. PERMANENT types have no default — not every type sets one
}
```
Same `IsEmpty()` guard would be needed here — `default_basic_wage_monthly` is nullable and
PERMANENT-type contracts commonly leave it unset (individually negotiated), so "no default" must
mean "no floor," not "floor at 0."

### Wage ceiling interaction

`ValidateWageCeiling` (`profilevalidation.go:12-...`, `profile_setting.max_basic_wage_monthly`) is
called by `MaybeAutoPromoteWage` and by direct wage-edit paths
(`employee_registry_service.go:211`, `position_compensation_positions.go:163`), but **not** by
either renewal path above — `ContractBatchRenew` and `ContractEvaluationMgmtDecision` currently
write `basic_salary` with no ceiling check at all. If a contract type's
`default_basic_wage_monthly` is ever configured above the tenant's ceiling, floor logic could push
a renewed contract's wage above the max with nothing catching it. Flagged as an open question below
— may be pre-existing, out-of-scope behavior, or may need the same `ValidateWageCeiling` call added
alongside this change.

## Plan

1. In `ContractBatchRenew`, after `basicSalary` is computed (position_compensation_evaluations.go:559)
   and `targetTypeID` is known, look up `tbl_employment_contract.default_basic_wage_monthly` for
   `targetTypeID` (same query shape as `MaybeAutoPromoteWage`), and if it's non-empty and greater
   than `basicSalary`, raise `basicSalary` to that default before it's written into `newContract`
   (line 562) and the `employees` update (line 588).
2. Decide whether `ContractEvaluationMgmtDecision`'s `DirectExecute` path (open question below)
   gets the same floor for consistency.
3. Decide whether to call `ValidateWageCeiling` on the floored value (open question below).
4. Add a regression test in `internal/integrationtest/contract_batch_renew_test.go` (existing file,
   already has `TestContractBatchRenew_BridgeWindowGetsAFiniteEndDate` as a pattern to follow):
   seed an employee whose current/proposed wage is below the target type's
   `default_basic_wage_monthly`, call batch-renew with no `new_basic_salary` override, assert the
   renewed contract's `basic_salary` equals the type's default, not the employee's old wage.
5. No frontend changes expected — this is a server-side floor applied regardless of what the UI
   sends; `ContractEvaluationBoard.tsx`'s batch-renew payload doesn't need new fields.

## Open questions — answered by the shipped implementation

- **Scope: does the floor apply beyond `ContractBatchRenew`?** Yes — it was applied to all three
  code paths that write a new `tbl_employee_contract` renewal row, not just the batch flow:
  `ContractBatchRenew` (`position_compensation_evaluations.go:569-576`),
  `ContractEvaluationMgmtDecision`'s `DirectExecute` branch (`:480-490`), and
  `ContractWorkerDecision`, the worker ESS accept-offer path (`:747-751`). It was also applied to
  `SuggestNextContract`'s preview (`contract_renewal_suggestion.go:314-318`) so the wage a caller
  sees before renewing already matches what would be written — avoids a preview/actual mismatch.
- **Does an explicit override still get floored?** Yes, unconditionally — `FloorRenewalBasicWage`
  runs on the final resolved `basicSalary`/`salary` value regardless of whether it came from a
  caller-supplied override (`item.NewBasicSalary`, `req.ProposedBasicSalary`) or a fallback to the
  employee's current `basic_wage_monthly`. Matches the literal reading of the ask: the floor always
  wins when the resolved wage is below the target type's default.
- **Wage ceiling (`ValidateWageCeiling`)?** Deliberately not added — none of the three renewal paths
  call it today (confirmed unchanged), so this stays a pre-existing gap rather than new scope. Not
  addressed by this task; worth its own follow-up if a contract type's `default_basic_wage_monthly`
  is ever configured above `profile_setting.max_basic_wage_monthly`.

`FloorRenewalBasicWage` itself (`profilevalidation.go:145-170`) treats `default_basic_wage_monthly`
being null/empty as "no floor" rather than "floor at 0" (e.g. PERMANENT contract types, which are
individually negotiated and typically leave the default unset) — same `IsEmpty()` guard pattern this
doc's Investigation section called out from `MaybeAutoPromoteWage`.
