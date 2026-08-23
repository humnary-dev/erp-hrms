# Move Default Basic/Overtime Wage from Position to Grade

**Source:** User, 2026-08-23: "move 'default_basic_wage_monthly' and
'default_overtime_basic_wage_monthly' from position to grade."

**Status:** [x] Complete

---

## Ask

Move the "default basic wage" and "default overtime wage" fields off `tbl_position` and onto
`tbl_grade` instead — so an employee's wage defaults come from their assigned pay grade, not their
position.

## Two important corrections found while scoping this — read before implementing

1. **`default_overtime_basic_wage_monthly` doesn't exist anywhere today** — not on `tbl_position`,
   not on any table, not in any Go struct or TypeScript type (`grep -rn
   "default_overtime_basic_wage_monthly"` across the whole repo returns nothing). Only
   `default_basic_wage_monthly` is real, added to `tbl_position` by migration `000035`. So this
   task is actually: **move** `default_basic_wage_monthly` (position → grade), and **add new**
   `default_overtime_basic_wage_monthly` directly on grade — there's nothing to "move" for the
   second field. Worth double-checking with whoever asked whether they meant a field that already
   exists under a different name (nothing close matched either — `overtime_basic_wage_monthly`
   only exists as a per-employee *actual* value on `employees`, never as a *default* anywhere).
2. **There's a namesake, unrelated `default_basic_wage_monthly` column on `tbl_employment_contract`
   too** — added independently, used by `settings_policy.go`'s
   `auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly` tenant
   toggle and `profilevalidation.go`'s auto-promote-on-contract-change logic (a *contract type's*
   own wage floor, e.g. Probation vs. FDC vs. Permanent — nothing to do with Position or Grade).
   Same column name, completely different table and purpose. **Not in scope — do not touch.**

## Current state

- **`tbl_position`** (migration `000035_position_fields_extension`) has `default_basic_wage_monthly
  NUMERIC(12,2)`, plus `default_position_bonus` (migration `000036`) and `evaluation_score_standard`
  on the same table. No `default_overtime_basic_wage_monthly` column exists.
- **`tbl_grade`** (migration `000015_tbl_grade`, last touched by `000055` adding
  `display_order_no`) has only `id, name, other_name, point, tenant_id, display_order_no` — **no
  wage columns at all today.**
- **Position and Grade are independent master lists with no link between them** — `tbl_position`
  has no `grade_id` column; an employee (and `position_history`) carries `position_id` and
  `grade_id` as two separate, unrelated FKs. There is no existing "this position's grade" mapping
  to backfill wage defaults from when moving the column — see Open Questions.

### Backend consumers of `tbl_position.default_basic_wage_monthly` (the actual move target)
- `internal/logic/workforce/position_compensation_jobhistory.go` — Position's List/Create/Patch
  logic (`Fields(...)`, insert `data`, patch `data` all reference the column directly).
- `api/v1/workforce/position_compensation.go` — the `DefaultBasicWageMonthly` field on Position's
  list-item/create/patch request-response structs (several — grep found 6 hits in this file across
  Position-related types; distinguish these from the *separate* `EmploymentContractItemDTO`-shaped
  structs in the same file which carry the unrelated contract-type column from correction #2 above).

### Frontend consumers
- **`components/admin/MasterDataManagementModal.tsx`** — the shared master-data table/edit form
  (categories: positions / grades / skills). Position rows currently show and edit
  `default_basic_wage_monthly` as a real column + input (`default_basic_wage_monthly`,
  `default_position_bonus`, `evaluation_score_standard`); the Grade category's form has no wage
  inputs at all today. This needs the wage input(s) moved from the Position branch to the Grade
  branch of this shared component.
- **`components/workforce/tabs/CompensationHistoryTab.tsx`** — **the actual user-facing behavior
  to move.** `handlePositionSelect` (line ~108) currently auto-fills the new-wage-change form's
  basic wage from the *selected position's* `default_basic_wage_monthly` when an HR admin picks a
  Position in the "New Position/Wage Change" modal. The same modal already has an independent Grade
  picker (`selectedGradeId`) sitting right next to the Position picker, but **there is no
  `handleGradeSelect` today — Grade selection drives no auto-fill at all.** This task adds that
  handler (pulling basic + overtime wage defaults from the selected grade) and removes the wage
  auto-fill from `handlePositionSelect` (its `default_position_bonus` auto-fill stays — that field
  isn't part of this move).
- `lib/api/types.ts` / `lib/api/masterData.ts` — `default_basic_wage_monthly` appears on the
  Position-shaped DTOs here; needs the equivalent added to the Grade-shaped DTO instead.

## Recommended approach (not yet built)

1. **Migration**: `ALTER TABLE tbl_grade ADD COLUMN default_basic_wage_monthly NUMERIC(12,2),
   ADD COLUMN default_overtime_basic_wage_monthly NUMERIC(12,2)`, then
   `ALTER TABLE tbl_position DROP COLUMN default_basic_wage_monthly` in a later migration (or the
   same one) once data is migrated — see the backfill question below before writing the down side.
2. **Backend**: move the column references in `position_compensation_jobhistory.go`'s Position
   logic over to the equivalent Grade logic file (Grade's List/Create/Patch — same shape, this
   codebase already has one per master-data category), and update the Go structs in
   `position_compensation.go` (Position's `DefaultBasicWageMonthly` fields move off the
   Position-shaped structs, a new field lands on the Grade-shaped ones).
3. **Frontend**: move the wage input(s) in `MasterDataManagementModal.tsx` from the Position branch
   to the Grade branch; add `handleGradeSelect` in `CompensationHistoryTab.tsx` (mirrors
   `handlePositionSelect`'s current shape) sourcing basic + overtime wage from the selected grade,
   and drop the wage line out of `handlePositionSelect`.
4. Update `dev_seed.sql` and `testutil/fixtures.go`'s Position fixtures accordingly (both currently
   seed `default_basic_wage_monthly` on `tbl_position`, found in the initial grep).

## Open questions

- [ ] **Data backfill**: existing tenants' positions already have real `default_basic_wage_monthly`
      values seeded. Since Position and Grade have no link, there's no automatic way to carry an
      existing position's value onto "the right" grade. Options: (a) leave existing grades at
      `NULL`/`0` and require re-entry per grade, (b) some one-time manual/admin mapping step, (c)
      something else. Needs a decision before writing the migration's data-move step, if any.
- [ ] Confirm the intended new field name for overtime — `default_overtime_basic_wage_monthly` was
      given, but note `employees.overtime_basic_wage_monthly` is the *actual* value's real column
      name (no "basic" ambiguity issue) — worth confirming this is the wanted name vs., say,
      `default_overtime_wage_monthly`.
- [ ] Should `default_position_bonus` (currently also on `tbl_position`, adjacent to the wage
      column, also auto-filled by `handlePositionSelect`) move too, or is this task strictly scoped
      to just the two wage fields named in the ask?
