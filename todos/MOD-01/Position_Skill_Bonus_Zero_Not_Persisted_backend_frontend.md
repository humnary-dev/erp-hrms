# Position Bonus / Skill Bonus Show Zero — Values Never Actually Persisted

**Source:** User, 2026-08-24: "Yes, employee id = 'EMP-00014', I gave both bonus both, in Card
below basic_wage_monthly, both of them are zero, you create task store todos folder"

**Status:** [x] Partially addressed (2026-08-24).
- `ApplyPositionChange` (`effectivedating.go`) now fails loud (returns an error) instead of
  silently skipping when the `SKILL_BONUS`/`POSITION_BONUS` master row is missing from
  `tbl_payment_setting` — closes the "silent write failure" root cause.
- `seed_payment_settings.sql` added at repo root with the full pay-component catalog (from the
  migration's column comment) for the dev tenant — needs to actually be run against the DB, and
  ideally relocated into `manifest/sql/seed/` (or a proper migration) for consistency with
  `dev_seed.sql` rather than living as a loose root-level script.
- Still open: whether `tbl_payment_setting` should be auto-seeded per tenant at provisioning time,
  and whether staging/prod tenants could have the same gap (see Open Questions below).

---

## Ask

For employee EMP-00014, the user entered values for both Position Bonus and Skill Bonus, but the
summary card below `basic_wage_monthly` on the employee detail page shows both as `0`. Investigate
and fix.

## Current state — confirmed by querying the dev DB directly, not guessing

- **Employee**: `EMP-00014` = `id 00000000-0000-0000-0000-00000000100e` ("Phalla Tep").
- **`position_history` for this employee** (2 rows): the current row (`valid_from 2026-08-23`) has
  `basic_wage_monthly = 210.00`, `overtime_basic_wage_monthly = 0.00`. This table has no
  `position_bonus`/`skill_bonus` columns at all (established in prior investigation) — bonus values
  live entirely in `tbl_employee_payment_setting`, not on the history row.
- **`tbl_employee_payment_setting` for this employee: zero rows.** This confirms the bonus values
  the user entered were **never persisted at all** — not a display bug reading the wrong field.
- **Root cause, traced to `backend/internal/logic/workforce/effectivedating.go`,
  `ApplyPositionChange` (lines 136-187):** when `in.SkillBonus`/`in.PositionBonus` are non-nil, the
  code first looks up `tbl_payment_setting` by `code = 'SKILL_BONUS'`/`'POSITION_BONUS'`
  (lines 138-140, 164-166) to get a `payment_setting_id` before it can insert into
  `tbl_employee_payment_setting`. **Confirmed by direct query: `tbl_payment_setting` has zero rows
  total in this dev DB.** This is the master pay-component catalog table — its own column comment in
  `manifest/sql/migrations/000005_payment_settings.up.sql` lists the codes it's meant to hold
  (`BASIC_WAGE, OVERTIME_WAGE, ... POSITION_BONUS, SKILL_BONUS, PERFORMANCE_BONUS, ...`), but the
  migration only creates the table — it seeds no rows. `manifest/sql/seed/dev_seed.sql` has no
  `tbl_payment_setting` inserts either. No frontend admin page for managing this catalog was found
  under `frontend/src/app` in this pass.
- **The failure is silent, at every level.** Because the lookup finds nothing, the `!IsEmpty()`
  check is false and the entire insert block is skipped. Every error path in this section — the
  lookup's own `err`, and both `_, _ = ...Update()` / `_, _ = ...Insert()` calls — discards its error
  with no logging. The position-change request still returns success (the `employees`/
  `position_history` writes do go through), so neither the backend log nor the frontend has any
  signal that the bonus half of the save silently failed.
- **Downstream, the zero is "correct" given the empty table**: `loadActiveBonuses`
  (`position_compensation_positions.go:126-145`) — which both the employee-detail summary card and
  `CompensationHistoryTab.tsx` read from — joins `tbl_employee_payment_setting` to
  `tbl_payment_setting` for active `SKILL_BONUS`/`POSITION_BONUS` rows. With zero rows to find, `0`
  is the accurate answer to "what's in the database." The real bug is entirely upstream, in the
  silent write failure.

## Recommended approach (not yet built)

Two separate fixes, not one:

1. **Seed fix (unblocks this immediately)**: insert the missing `tbl_payment_setting` master rows —
   at minimum `SKILL_BONUS`/`POSITION_BONUS`, likely the full catalog from the migration's column
   comment — for the dev tenant, via `dev_seed.sql` or a proper migration.
2. **Code fix (root cause — prevents silent data loss for any tenant missing this catalog, not just
   dev)**: make `ApplyPositionChange` (lines 137-187) fail loud when a bonus lookup misses — return
   an error (or at minimum log it) instead of silently skipping the insert. A save that partially
   fails should not report success.
3. Decide whether `tbl_payment_setting` should be **auto-seeded per tenant at provisioning time** (so
   this class of gap becomes structurally impossible) or requires a one-time manual setup step via a
   Settings/Payroll Policy screen — confirm whether such a screen exists elsewhere in the app or is
   itself missing.

## Open questions

- [ ] Auto-seed `tbl_payment_setting` on tenant creation, or is there meant to be a settings UI to
      define these pay components per-tenant that hasn't been built (or wasn't found in this pass)?
- [ ] Exact catalog to seed — the 12 BENEFIT/LOSS + 3 TOTAL codes listed in the migration's column
      comment, or has the intended list evolved since that migration was written?
- [ ] Should a bonus-lookup miss fail the *entire* position-change save (all-or-nothing), or just
      log and continue saving the position/wage part while dropping the bonus (same behavior as
      today, but at least visible in logs)? Product decision on strictness.
- [ ] Is this gap dev-only, or could staging/prod tenants have the same empty `tbl_payment_setting`
      table? Worth auditing before assuming it's local-only.
