# Batch Renew Contract — Doesn't Create a New Contract for Employees Still in the FDC-Cap "Bridge" Window

**Source:** User, 2026-08-25: reported Batch Renew on the Contract Evaluation Board doesn't create a
new contract for `EMP-00026`, whose current contract is renewing around 2026-09 and is flagged as a
"UDC" case. User asked whether it's related to the new contract's start date. User then asked to
implement the fix directly, calling it very important.

**Status:** Done — reviewed and independently re-verified 2026-08-25. Every claim below was checked
against the actual code (not just re-read): `decideNextContract`/`IsUdcCapReached` semantics,
`ContractBatchRenew`'s use of `SuggestedContractTo`, `StartDate`'s `v:"required"`, and
`handleOpenDecision`'s `suggested_duration_months === 0` switch all confirmed in place.
`go build`, `go vet`, and `tsc --noEmit` all clean. Reran
`TestContractBatchRenew_BridgeWindowGetsAFiniteEndDate` (passes against an isolated test
container) and `TestDecideNextContract_CapReachedEntersBridgeWindow` (still passes, confirms
`decideNextContract` is genuinely untouched). Re-queried the live dev DB directly: `EMP-00026` now
has an ACTIVE `2026-09-18 → 2026-10-17` FDC contract with prior contract `RENEWED`, matching the
doc's claim exactly, and a tenant-wide sweep for other `contract_to IS NULL` + non-Permanent rows
returns 0, confirming no leftover bad data. Also independently confirmed the "left out of scope"
`position_compensation_contracts.go:253` `LastInsertId()` spot isn't actually broken the same way
— it has its own fallback lookup — so leaving it alone was correct.

---

## Answering the user's question

**Not the start date — the end date.** `start_date` (`contract_to + 1 day`) computes correctly and
consistently everywhere. The bug is that the new contract's `contract_to` (end date) got wrongly set
to `NULL` for an employee who is still one *finite* renewal away from Permanent/UDC, not yet due for
real conversion.

## Root cause (revised from this doc's first draft)

An earlier version of this doc proposed changing `decideNextContract`'s `IsUdcCapReached` flag
itself. That was wrong and was dropped after re-reading
`contract_renewal_suggestion_test.go`'s `TestDecideNextContract_CapReachedEntersBridgeWindow`, which
deliberately asserts `IsUdcCapReached == true` for the finite "bridge term" case too — that's
intentional, tested design: the flag means "the FDC cumulative cap has been reached" (bare `>=
FdcCumulativeCapMonths`), true for **both**:
- a finite "one more bridge-length FDC term" renewal (cap reached, but `< cap + bridge` months), and
- a real, open-ended Permanent/UDC conversion (`>= cap + bridge` months).

The actual bug was entirely downstream: two consumers used `IsUdcCapReached` (or the client's own
guess derived from it) as if it meant "this renewal should be open-ended," which is only true for
the second case.

### 1. `ContractBatchRenew` — the real, load-bearing bug

`internal/logic/workforce/position_compensation_evaluations.go` (was lines 508-607). When the caller
didn't specify `target_contract_type_id`, the function correctly re-derived the target type via
`SuggestNextContract` — but then used the **client-supplied** `item.EndDate` for `contract_to`
regardless. The frontend (`ContractEvaluationBoard.tsx`'s `executeBatchRenew`) decided whether to
send an `end_date` using `!item.is_udc_cap_reached` — true for both bridge and real-conversion cases
— so a bridge-window employee (cap reached, still finite) got submitted with `end_date` omitted.
Result: a new `tbl_employee_contract` row typed **FDC** (finite) with `contract_to = NULL`
(open-ended) — a self-contradictory row. `tbl_employee_contract` has no CHECK constraint tying
`contract_to` nullability to contract type (`migrations/000016_tbl_employee_contract.up.sql`), so
this inserted successfully every time, with no error surfaced anywhere.

Confirmed against `EMP-00026`'s real dev-DB data before the fix: join 2024-07-18, current ACTIVE
FDC contract `2026-07-18 → 2026-09-17` = 25 cumulative months. Tenant's cap=24, bridge=2 (threshold
26) — exactly the bridge case (`decideNextContract` branch 2: one more 1-month FDC term owed, not a
real conversion).

### 2. `ContractEvaluationBoard.tsx`'s single-decision flow — same confusion, smaller blast radius

`handleOpenDecision` pre-filled the mgmt-decision form's `decision` from `item.is_udc_cap_reached`
too (`"AUTO_UDC"` vs `"APPROVE_RENEWAL"`). `ContractEvaluationMgmtDecision`
(`position_compensation_evaluations.go:471`) nulls `contract_to` whenever `mgmt_decision ===
"AUTO_UDC"`, **even if** a correct, non-empty `proposed_end_date` was already computed (which it
was, here — `ContractEvaluationGenerateBatch` populates evaluations via the same correct
`SuggestNextContract` call). So a bridge-window employee routed through the evaluation/single-decision
UI would silently get the same wrong NULL end date if the HR user didn't manually flip the
pre-filled decision before submitting.

## Fix shipped

1. **`ContractBatchRenew`** (`position_compensation_evaluations.go`): when it resolves
   `targetTypeID` itself via `SuggestNextContract`, it now also takes that suggestion's own
   `SuggestedContractTo` for `contract_to`, instead of trusting the client's `end_date` guess. A
   caller that explicitly passes `target_contract_type_id` (a genuine manual override) is
   unaffected — the client-supplied `end_date` is still respected in that case.
2. **`BatchRenewItemReq.StartDate`** (`api/v1/workforce/contract_evaluations.go`): added
   `v:"required"` — was previously optional, so a missing start date could reach the insert as an
   empty string.
3. **`ContractEvaluationBoard.tsx`**: `handleOpenDecision`'s decision default now checks
   `existingEval.suggested_duration_months === 0` (the actual open-ended signal, per
   `nextContractDecision`'s own doc comment: "a duration of 0 means open-ended") instead of
   `item.is_udc_cap_reached`.
4. **Incidental bug found and fixed in the same function**: `ContractBatchRenew`'s
   `RenewedIDs` response was always `["0", "0", ...]` — `res.LastInsertId()` isn't supported by
   Postgres' driver (no MySQL-style auto-increment), so it silently returned 0 every time. Fixed by
   generating the row's UUID client-side (`uuid.NewString()`) and inserting it explicitly, same
   pattern already used elsewhere in this codebase, instead of reading it back from the insert
   result. (Caught because the new regression test below asserts on `renewed_ids`.)

## Verification

- `go build ./...` clean; `go test ./internal/logic/workforce/...` — all existing tests pass
  unchanged, including `TestDecideNextContract_CapReachedEntersBridgeWindow` (confirms
  `decideNextContract` itself was correctly left untouched).
- `npx tsc --noEmit` clean on the frontend change.
- New regression test: `internal/integrationtest/contract_batch_renew_test.go`
  (`TestContractBatchRenew_BridgeWindowGetsAFiniteEndDate`) — seeds an employee at exactly 25
  cumulative months (cap 24, bridge 2), calls `POST /contracts/batch-renew` with the same payload
  shape the pre-fix frontend sent (no `end_date`, no `target_contract_type_id`), and asserts the
  renewed contract is FDC with a non-null, correctly-computed `contract_to`. **Confirmed this test
  fails against the pre-fix code** (reverted the fix locally, reran — fails) and passes with it.
- **Live-verified against the real `EMP-00026` record** in the local dev DB (not just a test
  fixture): restarted the backend with the fix, called `POST /contracts/batch-renew` for
  `EMP-00026` with the exact same payload shape the UI would have sent
  (`current_contract_id` = their real ACTIVE FDC contract ending 2026-09-17, no `end_date`). Before
  the fix this would have inserted `contract_to = NULL`; after the fix the new row is
  `contract_from=2026-09-18, contract_to=2026-10-17, type=FDC` — a correct 1-month bridge term.
  **This was a real mutation, not a dry run** — `EMP-00026`'s dev-DB contract really was renewed as
  part of this verification (their prior contract is now `RENEWED` status, matching what the user
  was originally trying to do).
- Audited `tbl_employee_contract` for any pre-existing rows with `contract_to IS NULL` and a
  non-Permanent type (the "already-broken by this bug before today" case flagged in this doc's first
  draft) — **none found**, so no data cleanup was needed.

## Deliberately left out of scope (found during investigation, not fixed here)

- `internal/logic/workforce/position_compensation_contracts.go:253` has the same
  `res.LastInsertId()` pattern that was broken in `ContractBatchRenew` — not touched, since it's a
  different function or a different code path; flagging in case it matters there too.
- `ContractBatchRenewRes.UdcConverted`/`FdcRenewed` counters and the `udc_converted` field name are
  still keyed off the same "cap reached" (not "really open-ended") semantics — cosmetic/reporting
  only, doesn't affect what gets written to the database, left as-is.
- No check that `start_date` is actually after the old contract's `contract_to` — `v:"required"`
  only guarantees non-empty. Not needed to fix the reported bug; worth a follow-up if a caller other
  than this UI's own date math ever supplies `start_date` directly.
