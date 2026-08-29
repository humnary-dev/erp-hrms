# Plant Notification Settings — 6 More Types (New Employee, Employee Change, Contract Expiry)

**Source:** User, 2026-08-28, as a follow-up to
`todos/MOD-01/Plant_Notification_Settings_Timing_Multi_Role_Deep_Link_backend_frontend.md`: "new
employee, employee change (date of joined, change position & comp, transfer), probation contract
expired, FDC contract expired, UDC contract expired, you create task for apply these as well."
Split into its own file (per user request) so it can be reviewed/handed off independently of the
original 2-type task, which is already mid-build via Cursor (see [[agent_workflow_split]]).

**Status:** Done

---

## Ask

Add 6 more plant-scoped notification types to the settings section defined in the original task,
all following the same type × timing × multi-role shape:

1. **New Employee** — immediate.
2. **Employee change — date of joined** — immediate.
3. **Employee change — position & comp change** — immediate.
4. **Employee change — transfer** — immediate.
5. **Probation contract expired** — days-before (number not specified).
6. **FDC contract expired** — days-before (number not specified).
7. **UDC contract expired** — days-before (number not specified).

(Numbered 1–7 for the 6 named types since "employee change" splits into 3 distinct sub-types by the
data available — see below.)

## Current state — confirmed by reading the code

All 6 have real data to attach to — unlike Recruitment/Training Programme/Profile Change Approval
in the original task (skipped there for lacking any backing module), none of these need to be
skipped.

- **New Employee** → already fires today, unconditionally: `EMPLOYEE_CREATED`
  (`employee_registry_service.go:311,326`, immediate `notify.Dispatch`). Adding the plant-scoped
  type is close to zero new plumbing — add `consts.PlantNotificationEmployeeCreated` and one
  `notify.DispatchPlant` call next to the existing dispatch, exactly matching how `Terminate()` was
  wired (`termination.go`: reads `employees.plant_id`, then calls `DispatchPlant` right before the
  existing tenant-wide `notify.Dispatch`).
- **Employee change → date of joined** → **no dedicated event exists for this specific field.**
  `join_date` edits fall under the generic `EMPLOYEE_UPDATED` event
  (`employee_registry_service.go:450,458`, and again at `:518,527` for "National ID backfilled" —
  same generic event, different title), which fires on *any* field edit, not specifically a
  join-date change. Making this independently configurable needs the update path to **diff old vs.
  new `join_date`** before dispatch and fire a new, more specific event only when it actually
  changed — the same carve-out already used for `EMPLOYEE_CODE_CHANGED` (`empcode_regen.go`) and
  `BANK_ACCOUNT_CHANGED` (`bankaccount.go`), both split out from generic `EMPLOYEE_UPDATED` for
  exactly this reason. Real, scoped backend change, small.
- **Employee change → position & comp** and **Employee change → transfer** → **currently the same
  single event**, `EMPLOYEE_POSITION_CHANGED`, dispatched unconditionally from the shared
  `ApplyPositionChange` primitive (`effectivedating.go:219`) regardless of *why* the position
  changed. The disambiguator already exists as data, just not surfaced to notification routing:
  `PositionChangeInput.ChangeReason` (`effectivedating.go:38,53`) is one of `PROMOTION`,
  `TRANSFER`, `RESTRUCTURE`, `PROBATION_CONFIRMED`, `WAGE_ADJUSTMENT` — recorded on every call
  (every call site — `transfer_board.go`, `position_compensation_positions.go`,
  `employee_registry_service.go`, etc. — already passes the right reason in). Splitting "Transfer"
  and "Position & Comp Change" into independently configurable types means branching the dispatch
  in `ApplyPositionChange` on `in.ChangeReason`: `TRANSFER` → its own plant notification type,
  everything else (promotion/wage/restructure/probation-confirmed) → a second "position & comp
  changed" type. Real, scoped backend change; no new schema needed to detect it — the field's
  already there, just not read by the dispatch call.
- **Probation / FDC / UDC contract expired** → **an even better existing precedent than Document
  Expiring had.** `tbl_employee_contract` (per-employee contract instances: `contract_to`,
  `status`) joins `tbl_employment_contract` (catalog, `code` column =
  `PROBATION`/`FDC`/`UDC`/`PERMANENT`/...). `ContractExpiringList`
  (`position_compensation_evaluations.go:28-`) **already implements almost exactly this "expiring
  within N days" query** (`tbl_employee_contract c JOIN tbl_employment_contract tc ON tc.id =
  c.employment_contract_id ... WHERE c.status = 'ACTIVE' AND c.contract_to <= targetDate`), feeding
  the existing Contract Evaluation Board (`ContractEvaluationBoard.tsx`) — also the ready-made
  deep-link target for "click → filtered list." There's even a precedent lead-time setting already
  in the schema, `profile_setting.contract_expiry_alert_days` (migration `000064`, tenant-wide,
  default 15) — but it's currently only used to filter that board's list, **never to dispatch a
  notification.** This is the *same mechanic* `notifyscheduler.runTenant` already implements for
  Document Expiring, just against a different source table, filtered by `tc.code`. **One structural
  note:** `runOnce`/`runTenant` today is hardcoded to scan only
  `consts.PlantNotificationDocumentExpiring` (`scheduler.go:66-68`) — adding Probation/FDC/UDC
  (3 more `DAYS_BEFORE` types) means generalizing that loop to iterate every `DAYS_BEFORE`-mode
  type in `plant_notification_timing` and dispatch to a per-type query function, rather than
  hardcoding a second, third, fourth near-duplicate of `runTenant`'s body.

## Recommended solution shape

1. **Extend `consts.PlantNotificationTypes`** (`internal/consts/plant_notifications.go`) with 6 new
   constants: `EMPLOYEE_CREATED`, `EMPLOYEE_JOIN_DATE_CHANGED`, `EMPLOYEE_TRANSFERRED`,
   `POSITION_COMPENSATION_CHANGED`, `PROBATION_CONTRACT_EXPIRING`, `FDC_CONTRACT_EXPIRING`,
   `UDC_CONTRACT_EXPIRING` — bringing the total to 9 alongside the existing
   `EMPLOYEE_TERMINATED`/`DOCUMENT_EXPIRING`.
2. **New Employee**: add the `notify.DispatchPlant` call next to `employee_registry_service.go`'s
   existing `EMPLOYEE_CREATED` dispatch, same pattern as `Terminate()`.
3. **Join-date change**: in the employee-update path, capture the pre-update `join_date`, compare
   after the write, and call `notify.DispatchPlant(ctx, plantID, consts.PlantNotificationEmployeeJoinDateChanged, ...)`
   only when it differs — don't fire on every generic update.
4. **Transfer vs. Position & Comp split**: in `ApplyPositionChange` (`effectivedating.go`), after
   the existing tenant-wide dispatch, branch on `in.ChangeReason`:
   `ChangeReasonTransfer` → `PlantNotificationEmployeeTransferred`; everything else →
   `PlantNotificationPositionCompensationChanged`.
5. **Contract expiry (Probation/FDC/UDC)**: generalize `notifyscheduler.runTenant` — replace the
   hardcoded single `Where("notification_type", consts.PlantNotificationDocumentExpiring)` scan
   with a loop over all `DAYS_BEFORE`-mode rows in `plant_notification_timing`, dispatching to a
   per-`notification_type` query function. Add 3 such functions (or one parameterized by contract
   type code) querying `tbl_employee_contract JOIN tbl_employment_contract` filtered by
   `tc.code IN ('PROBATION','FDC','UDC')` respectively, reusing `plant_notification_dedup` the same
   way Document Expiring does (`source_type = 'employee_contract'`).
6. **Deep-link target**: Probation/FDC/UDC Contract Expired → `ContractEvaluationBoard.tsx`,
   filtered to the matching contract type and the qualifying expiry window — mirrors Document
   Expired → Employee Document Board from the original task.
7. **Plant Settings UI / "Notification Item" summary**: no new UI shape needed beyond what the
   original task builds (`PlantNotificationRulesModal.tsx`, the summary-count view) — these 6 types
   just need to appear in the same type list once coded.
8. i18n labels (EN/KM/ZH per [[i18n_system]]) for the 6 new type names in whatever UI surfaces them.

## Open questions

- [ ] **Position & Comp vs. Transfer split**: is `TRANSFER` alone vs. "everything else" the right
      split, or should Promotion/Wage-Adjustment/Restructure/Probation-Confirmed eventually become
      independent notification types too? Scoping to just Transfer-vs-rest for now unless told
      otherwise.
- [ ] **Contract-expiry lead time**: one shared `days_before` across Probation/FDC/UDC, or does
      each contract type get its own configurable lead time (the ask gave no number for these
      three, unlike Document Expired's 45 days)? `plant_notification_timing` already supports a
      distinct row per `(plant_id, notification_type)`, so per-type lead times are free
      schema-wise — just needs a sensible default per type if one should be pre-filled.
- [ ] **Scheduler generalization** — confirm refactoring `notifyscheduler.runTenant` into a
      type→query-function dispatch table (vs. one near-duplicate `runXxx` method per type) is the
      right shape before a 4th `DAYS_BEFORE` type lands.
- [ ] **Sequencing with Cursor's in-flight build** — confirm whether this file should be handed to
      Cursor now (on top of its current 2-type work) or held until that work lands and is reviewed,
      to avoid the two efforts colliding on the same files (`plant_notifications.go`, `scheduler.go`).
