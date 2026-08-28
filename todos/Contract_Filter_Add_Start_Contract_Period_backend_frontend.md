# Contract Filters — Add "Start Contract Period" Filter (contract_from)

**Source:** User, 2026-08-28: "create new task file for contract management filter add (start
contract period) I try to query about just renew to print employment contract but status renew
will show old contract cannot print new contract. So I try another approach start contract with
contract type and status = active." Task file only, per the standing task-creation convention — no
code changed yet.

**Status:** Not started.

---

## Ask

Add a **"start contract period"** filter — a date-range filter on `contract_from` — to contract
filtering, to be used together with **contract type** and **status** filters.

Motivation (user's own words, restated): they tried to locate a just-renewed employee's contract in
order to print it by filtering on `status = RENEWED`, but that surfaced the **old** contract, not
the new one that actually needs printing. Their workaround was to filter instead by **start
contract period + contract type + status = ACTIVE**, which correctly lands on the new contract.

## Current state — confirmed by reading the code

- **Renewal flips the OLD row's status, it doesn't advance a pointer.** When a contract is renewed,
  the existing `tbl_employee_contract` row's `status` is set to `'RENEWED'` and a **new row** is
  inserted for the new contract period (own `contract_from`/`contract_to`, `status` defaulting to
  `ACTIVE`) — confirmed at `position_compensation_contracts.go:114`,
  `position_compensation_evaluations.go:468,557,738`, and `contract_history_backfill.go:142`. There
  is no FK/pointer from the old row to the row it was renewed into.
- **This confirms the user's diagnosis exactly**: `status = RENEWED` identifies the *previous*
  contract, never the new one. The only reliable way to find "the contract this employee/this batch
  was just renewed into" is by the new row's own attributes — start date range, contract type, and
  `status = ACTIVE` — not by chasing the old row's status.
- **A sibling task already specs the natural home for this filter.**
  [[Employee_Contract_List_Board_Type_Status_Expired_Period_Filters_Report_Export_backend_frontend]]
  (created the same day, task-file only, not yet built) specs a new cross-employee contract board
  with a filter modal offering **Contract type**, **Status**, and **Expired period**
  (`contract_to`-based). This request is the same board/query shape, just one more filterable column
  — `contract_from` instead of `contract_to`.
- **Existing single-employee code already solves "find the latest contract" correctly** by ordering
  on `contract_from DESC`, regardless of status — this is the established correct pattern elsewhere,
  it just doesn't exist yet as a *board-level, cross-employee, filterable-by-range* capability:
  - `ContractPrint` / `ContractsPrintMerged`
    (`backend/internal/logic/workforce/contract_print.go:210`) — `Order("contract_from DESC, id
    DESC")` to resolve one employee's newest contract for printing.
  - "Last Contract Report" in `SelectedActionsDropdown.tsx` takes `contractsQuery.data?.[0]` from
    `fetchContractHistory`, which the backend already orders `contract_from DESC` — see
    [[Last_Contract_Report_Attach_To_Contract_History_backend_frontend]].
  - Both of these work correctly once you already know *which employee*. The actual gap is the
    cross-employee **board/list** use case — "which employees have a contract that started in a
    given period" — which has no endpoint or UI today.

## Recommended solution

Add the "Start contract period" filter as a fourth filter on the same Employee Contract List Board
being spec'd in the sibling task, rather than as a separate feature:

- **Backend**: extend the sibling task's planned `contractBoardFilters` struct /
  `applyContractBoardFilters()` with a `contract_from` range (e.g. `start_date_from`/`start_date_to`
  query params, or whatever bucket-vs-custom-range shape gets chosen for that task's "expired
  period" open question — recommend resolving both the same way since they're the same kind of
  column, just opposite directions: `contract_from` is backward/transactional, `contract_to` is
  forward/expiry).
- **Frontend**: add a "Start contract period" date-range control to `ContractFilterModal.tsx`
  (per the sibling task's plan), alongside Contract Type and Status.
- This directly serves the user's actual workflow: filter **Contract Type + Status=ACTIVE + Start
  Period=[renewal batch's date range]** to correctly list the *new* contracts from a recent renewal
  batch, then print/report/export from there — instead of the misleading `Status=RENEWED` path that
  surfaces the superseded contract.

## Open questions

- [ ] The pain point was described as wanting to **print** a just-renewed contract, not just view a
      board — should this filter also be surfaced somewhere in the print/Contract-History flow (e.g.
      an easier way to jump to "the contract that started around date X" from the Actions dropdown
      or `ContractHistoryTab.tsx`), or is landing it on the new board/list (find it there, then use
      the existing per-row Print action) sufficient? Needs the user to confirm before implementation
      starts.
- [ ] Bucket shape for the date range (fixed tiers like `this_month`/`last_month`/`custom` vs. a free
      `from`/`to` date-range picker) — same open question already sitting on the sibling task for
      "expired period"; recommend deciding both together for consistency since they're the same kind
      of column.
- [ ] Confirm this should build alongside the sibling Employee Contract List Board task (same
      endpoint/filter modal) rather than as a standalone endpoint — assumed yes above, since building
      it twice would duplicate the whole board/query/RBAC/report/export scaffold that task already
      lays out.
