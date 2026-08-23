# Employee Contract History Backfill — Probation → FDC → FDC → UDC

**Source:** Conversation request, 2026-08-23. User asked for a task to "generate employee contracts" per the rule: Probation 2 months → FDC 6 months → FDC 6 months (self-renewing) → once cumulative tenure reaches ≥ 2 years 2 months, switch to PERMANENT/UDC (open-ended). Investigation found this exact rule is already fully built and shipped (`todos/Contract_Evaluation_Batch_Renew_And_Worker_Confirmation_System.md`, commit `a082e36`) — the settings table `employment_contract_stage_setting` ships with these exact defaults (2/6/24/2/true = 26 months), and `contract_renewal_suggestion.go`'s `decideNextContract()` is unit-tested against precisely this threshold (`TestDecideNextContract_ForcesUdcAtSeniorityThreshold`). Confirmed with the user this doc should instead cover the actual gap: **a one-time backfill of `tbl_employee_contract` history rows for employees who don't have any**, applying the existing rule retroactively from each employee's `join_date`.

**Status (2026-08-23):** Shipped. All three tasks below are done, plus one bug discovered mid-implementation and fixed alongside Task 1 (see "Bonus fix" under Task 1).

---

## The gap, confirmed

`tbl_employee_contract` (the per-employee contract history table) is only ever written by explicit contract-management actions:
- `ContractCreate` (manual add) — `position_compensation_contracts.go:102`
- `ContractEvaluationMgmtDecision` (direct-execute renewal) — `position_compensation_evaluations.go:466`
- `ContractBatchRenew` — `position_compensation_evaluations.go:545` (and a third renewal path at `:711`)

**`employees.Create()` (`employee_registry_service.go:185-329`) never inserts a `tbl_employee_contract` row.** It only sets `employees.employment_contract_id` to whatever contract type the API caller passed at hire time (`employee_registry_service.go:242`) — not derived from tenure, and never self-corrected afterward, since both renewal paths above require an *existing* contract row to key off of. So any employee created through the real API and never subsequently touched by a manual/renewal action has **zero** contract history and a stale `employment_contract_id`.

This doesn't affect `dev_seed.sql`'s 52 mock employees — all 52 already have hand-authored contract history rows in the seed (comment at `dev_seed.sql:553-556`: "so employees land across every stage as of 2026-08-18"). The gap is specifically **real employees created via the API** (in any environment, including any created in this dev DB outside the seed script) — a growing set, since nothing closes this gap going forward either. See "Related, out of scope" below.

---

## Building block already exists — use it, don't reinvent it

`decideNextContract(stage StageSetting, cumulativeMonths int, current *contractTypeInfo) nextContractDecision` (`contract_renewal_suggestion.go:133-199`) is a **pure function** (no DB/ctx dependency) — exactly the primitive a backfill needs. Called iteratively (`current = nil` initially, accumulating `cumulativeMonths` by each step's returned duration), it can walk an employee's timeline from `join_date` forward to today, stage by stage.

**Do not build this by looping `SuggestNextContract()` instead** (`contract_renewal_suggestion.go:201-308`) — two reasons:
1. It's designed for one-step renewal (loads *the current* DB contract row, suggests *one* next stage), not full-history reconstruction.
2. **It currently has a bug that would make it useless here anyway**: its active-contract lookup (`:228-231`) queries columns `is_active` and `contract_start_date`, neither of which exists on `tbl_employee_contract` (the real columns are `status` and `contract_from` — confirmed against migrations `000016`/`000045`, and against how every other call site in this codebase correctly queries `status = 'ACTIVE'`, e.g. `position_compensation_evaluations.go:29`). The query errors, the error is swallowed (`current` only gets set inside the `err == nil` branch), so `SuggestNextContract` today always behaves as if the employee has no contract on file. **Recommend fixing this bug as part of this task** — it's a one-line column-name fix, and leaving it broken means every backfilled employee would immediately hit the same dead-end the day someone runs the real evaluation/renewal flow against them.

---

## Open Design Questions

### 1. Historical wage per backfilled stage
The seed's hand-typed wage progression per stage (e.g. `EMP-00001`: 238.00 Probation → 260.40 FDC → 280.00 PERMANENT) doesn't match any discoverable formula — not `tbl_employment_contract.default_basic_wage_monthly` (seeded flat at 220/230/250 regardless of employee), not a stored percentage anywhere. It was hand-typed for realism, not computed. A backfill job has no rule to derive historical wages from. Pick one:
- **(a) Flat — every synthesized row uses the employee's current `basic_wage_monthly`.** Simplest, no fabricated financial history, but probation/early-FDC rows will show today's (likely higher) wage instead of a plausible lower starting wage.
- **(b) Use each stage's `tbl_employment_contract.default_basic_wage_monthly`.** Only meaningful if `profile_setting`'s `auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly` toggle is on for the tenant (default `false`); when off, this manufactures wage history the tenant's own settings say shouldn't exist.
- **Recommend (a)** — the backfill's job is to give these employees correct *contract-type/date* history so the evaluation/renewal pipeline works going forward; inventing a wage curve is a separate, speculative exercise with no ground truth to anchor it to.

### 2. Should this also close the gap for *future* hires?
A pure backfill only fixes employees who exist today — every employee created via `Create()` afterward will still get zero contract history (see "Building block" section's root-cause description). Two independent decisions:
- **In scope for this doc**: does the backfill also need to run periodically (not just once), or is `employees.Create()` itself getting a follow-up fix to insert the initial Probation `tbl_employee_contract` row at hire time?
- **Recommend flagging, not silently bundling**: this doc's ask was specifically the backfill. Fixing `Create()` to insert a Probation row at hire time is a small, closely-related follow-up worth doing (see "Related, out of scope" below) — call it out to the user rather than deciding unilaterally to expand this task's scope.

---

## Backend — Shipped 2026-08-23

### Task 1 — Fix `SuggestNextContract`'s broken active-contract query — done
- [x] `contract_renewal_suggestion.go:228-231`: replaced `.Where("is_active", true).OrderDesc("contract_start_date")` with `.Where("status", "ACTIVE").OrderDesc("contract_from")`.
- [x] **Bonus fix, found while adding test coverage:** `SuggestNextContract` never wrapped its DB calls in `dbkit.Transaction` at all — it only ever worked correctly when called from *inside* `ContractEvaluationGenerateBatch`/`ContractBatchRenew`'s own already-open transaction (whose session var it piggybacked on via ctx-propagation). Called directly via `GET /employees/:id/contracts/next` — its only other caller — it ran with **no RLS tenant session var set at all**, invisible only because this dev DB's connecting role happens to be a Postgres superuser (bypasses RLS unconditionally, regardless of `FORCE ROW LEVEL SECURITY`). Under any properly-scoped non-superuser role (i.e. a real deployment, per `000020_rls_policies`'s own doc comment about needing "a different, non-owner role"), this endpoint would always see zero rows. Fixed by renaming the original function body to `suggestNextContract` (unexported) and wrapping it in a new exported `SuggestNextContract` that opens `dbkit.Transaction(ctx, ...)` — confirmed safe to call from an already-open transaction too: GoFrame's default `PropagationNested` behavior means a `dbkit.Transaction` call made while `ctx` already carries one runs as a real savepoint-nested transaction, not a conflicting second top-level one.
- [x] Added `internal/integrationtest/contract_next_suggestion_test.go` (`TestContractNextSuggestion_ReadsExistingActiveContract`) — creates a real tenant/employee/contract row through the actual HTTP stack and asserts the endpoint reads it back correctly. This test is what surfaced the transaction-wrapping bug above (it failed with a raw `invalid input syntax for type uuid: ""` Postgres error before that fix) — the testcontainers Postgres role isn't a superuser, so it enforces RLS for real, unlike this dev DB.

### Task 2 — `BackfillEmployeeContractHistory` — done
New file `internal/logic/workforce/contract_history_backfill.go`. Implemented as speced, with one addition found necessary at runtime: `dbkit.TransactionAsRole` only sets the Postgres session var, not the Go-level `reqctx.TenantID(ctx)` value that `loadStageSetting()` (and the new `generateContractChain` helper) also depend on — added an explicit `ctx = reqctx.WithTenantID(ctx, tenantID)` at the top of the per-tenant closure to fix (confirmed via a real `pq: invalid input syntax for type uuid: ""` failure on first run against the dev DB, same class of gap as the bonus fix above, different call path).
- [x] Lists active tenants, wraps each in `dbkit.TransactionAsRole`, reuses `loadStageSetting()` unchanged.
- [x] Finds employees with zero `tbl_employee_contract` rows via `NOT IN (SELECT DISTINCT employee_id ...)`, excluding `is_archived = true` and `employee_status = 'TERMINATED'`.
- [x] Walks the chain via `decideNextContract` (confirmed `DurationMonths == 0` is the function's own documented open-ended/permanent signal — no guessing needed, it's in `nextContractDecision`'s doc comment).
- [x] `basic_salary` on every synthesized row = the employee's current `basic_wage_monthly` (Open Design Question 1, option (a), as recommended).
- [x] `created_by`/`updated_by` on synthesized rows = the target employee's own `created_by` (not `reqctx.UserID(ctx)`, which is empty in this unauthenticated background-job context and would violate the columns' `NOT NULL` constraint) — a decision made during implementation, not called out in the original spec.
- [x] Updates `employees.employment_contract_id` to the chain's final stage.
- [x] Returns `[]ContractHistoryBackfillResult{TenantID, Backfilled}`.

### Task 3 — `hack/backfill-contract-history` CLI — done
Mirrors `hack/backfill-mobile-hash/main.go` exactly.

### Verification
- [x] Ran against a real dev employee (`EMP-00053`, joined 5 days before "today," zero prior contract rows): generated exactly one `ACTIVE` Probation row (`2026-08-18` → `2026-10-17`), corrected `employment_contract_id` from whatever it was at hire to `PROBATION`. Re-ran the tool — `employees_backfilled=0`, confirming idempotency.
- [x] Confirmed via `GET /employees/:id/contracts/next` (post-fix) that this employee now correctly shows `current_contract_type=PROBATION` and suggests `FDC` next — and that a long-tenured seeded employee (`EMP-00001`, joined 2021, already `PERMANENT`) correctly keeps suggesting `PERMANENT`, not a regression into re-suggesting Probation.
- [x] Confirmed the 52 seeded employees (all already have history) are untouched by the `NOT IN` query — only the one real gap employee was ever selected.
- [x] `go build`/`go vet`/`go test ./...` clean, including the new integration test.

---

## Related, out of scope for this doc
- **`employees.Create()` never creates an initial Probation contract row** — the same root cause that created this backlog keeps producing new employees with no contract history. Worth a short, separate follow-up (insert one `tbl_employee_contract` row for the Probation stage inside `Create()`'s existing transaction) once this backfill ships, so the gap stops growing. Not built here since it wasn't the ask — flagged for the user to decide on separately.
- Per-grade/position variation of the stage-setting rule (one tenant-wide rule only) — pre-existing limitation, unrelated to backfilling history under the current rule.
- The `auto_convert_to_permanent_at_cap = false` tenant behavior (FDC renews forever past the cap rather than ever becoming PERMANENT) — pre-existing, shipped-as-is behavior; a backfill under that setting would just keep generating bridge-length FDC rows indefinitely up to "now," which is correct per that tenant's own configuration, not a bug to fix here.
