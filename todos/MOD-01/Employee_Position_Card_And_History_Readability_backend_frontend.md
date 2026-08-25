# Employee Position/Grade Card + Position History Readability

**Source:** User, 2026-08-23 (temp.md line 1): "employee position and camp, card show:
basic_wage_monthly, overtime_basic_wage_per_hour, position_bonus, skill_bonus, employee position
history more readable 'plant, department, production line, and position, basic_wage_monthly,
overtime_basic_wage_per_hour, position_bonus, skill_bonus."

**Status:** Superseded — see amendment below. Do not re-implement Card 1's wage/bonus line.

---

## Amendment, 2026-08-25 — Card 1 wage/bonus line reverted, ask #1 withdrawn

Ask #1 (Card 1 showing `Basic`/`OT`/`PB`/`SB`) was implemented in commit `4fda053` (2026-08-23,
"feat(frontend): show wage/bonus on the employee Position & Grade card") but this doc's Status
header was never updated to Done, so it kept reading as unfinished work. The user removed the
line from the UI locally multiple times; each removal was uncommitted, and the line kept
reappearing because anything that scanned open todos (agents, cl-gemma) saw this file still
marked "Open" and re-added it per the spec below.

User decision, 2026-08-25: **remove the line permanently** — `EmployeeDetailPage.tsx`'s Card 1
no longer shows `Basic`/`OT`/`PB`/`SB` (the `<div>` block and the now-unused `formatCurrency`
import were deleted). Ask #1 is withdrawn; do not re-add this line to Card 1 in a future pass,
even though it matches the original ask text below — the original ask has been superseded by this
decision.

Ask #2 (position history readability) and its `overtime_basic_wage_monthly` mapper gap (see
"Recommended approach" items 3–4 below) were never implemented and remain open, if still wanted —
confirm before picking those back up, since this doc's original scope is now partly stale.

---

## Ask

Two related changes to an individual employee's profile view:

1. The employee's **"Position & Grade" summary card** (the one shown in the profile header, above
   the tabs) should also show `basic_wage_monthly`, `overtime_basic_wage_per_hour`,
   `position_bonus`, and `skill_bonus`.
2. The **position history** list (the employee's past position/grade changes over time) should be
   made more readable, surfacing: plant, department, production line, and position, plus the same
   four wage/bonus fields.

## Important correction found while scoping this — read before implementing

**`overtime_basic_wage_per_hour` does not exist anywhere at the employee/position-history level.**
Every employee- and position-history-related struct/type uses `overtime_basic_wage_monthly`
(confirmed in `PositionHistoryItem.OvertimeBasicWageMonthly` —
`backend/api/v1/workforce/position_compensation.go:25`, json tag `overtime_basic_wage_monthly` —
and in `EmployeeDetail.OvertimeBasicWageMonthly` — `backend/api/v1/workforce/employees.go:60`).
`..._per_hour` naming only exists on `tbl_grade.default_overtime_wage_per_hour`
(migration `000079`, see `todos/MOD-01/Move_Wage_Defaults_Position_To_Grade_backend_frontend.md`)
— an unrelated *grade default* column from a different task, not a per-employee actual value.
This ask is almost certainly
referring to the existing `overtime_basic_wage_monthly` field, not asking for a new per-hour field.
**Confirm with whoever asked before implementing** — if they genuinely want a per-hour value
computed/stored for employees, that's new scope, not a wiring fix.

## Current state — confirmed by reading the code, not guessing

### 1. The "Position & Grade" card

- Lives in `frontend/src/components/workforce/EmployeeDetailPage.tsx:297-312`, "Card 1" of a 5-card
  "Structured Key Attributes Bar" shown above the profile tabs. Currently renders only
  `employee.position?.name` and `employee.grade` — no wage or bonus fields at all today.
- **`basic_wage_monthly` / `overtime_basic_wage_monthly` are already on the wire and already
  mapped** — present on `EmployeeDetailDTO` (`frontend/src/lib/api/types.ts:73-74`) and on the Go
  `EmployeeDetail` struct (`backend/api/v1/workforce/employees.go:59-60`), and already mapped by
  `mapEmployeeDetail` (`frontend/src/lib/api/mappers.ts:89`, plus `overtimeHourlyRate`/
  `overtimeBasicWageMonthly` at ~166-167). This part is a pure frontend JSX addition — no backend
  or mapper change needed for these two fields.
- **`position_bonus` / `skill_bonus` do not exist anywhere on the employee-detail path** — not on
  `EmployeeDetail` (Go), not on `EmployeeDetailDTO` (TS), not mapped by `mapEmployeeDetail`. These
  are genuinely new fields that need to be added at all three layers (Go struct → API response →
  TS DTO → mapper → card JSX) if they're meant to show the employee's *current* position/skill
  bonus (as opposed to reusing data already available elsewhere — see Open Questions).
- No "camp" field exists anywhere in the codebase (`grep -rni "camp|dormitory|housing"` across
  frontend+backend only matches unrelated "campus" facility-address copy). The ask's "camp" is
  likely loose phrasing for this same card, or the person meant something else — **needs
  clarification**, see Open Questions.

### 2. Position history

- Renders in `frontend/src/components/workforce/tabs/CompensationHistoryTab.tsx:345-394` as a
  timeline of cards (not a table). It already shows plant/department/line/position — line 371,
  `{pos.positionName} · {pos.plantName} · {pos.deptName} {pos.lineName && ...}`, a single unlabeled
  slash-joined string — and already shows `basicWageMonthly`/`positionBonus`/`skillBonus`
  (376-389, with position/skill bonus only rendered when > 0, tagged "+PB"/"+SB"). **None of these
  four are actually missing** — the ask's "more readable" is about *presentation* (unlabeled,
  compact, abbreviation-tagged), not missing data.
- **`overtime_basic_wage_monthly` is the one genuinely missing field**, and it's missing purely
  because it's dropped in transit, not because it's absent from the API:
  - Present in the Go response: `PositionHistoryItem.OvertimeBasicWageMonthly`
    (`position_compensation.go:25`).
  - Present in the DTO: `PositionHistoryItemDTO.overtime_basic_wage_monthly`
    (`frontend/src/lib/api/types.ts:126`, need to confirm exact line if it shifts).
  - **Dropped by `mapPositionHistory`** (`frontend/src/lib/api/mappers.ts:209-229`) — every other
    field on the DTO is mapped through except this one.
  - **Absent from the target type** `PositionHistoryRecord` (`frontend/src/types/workforce.ts:18-36`)
    — no `overtimeBasicWageMonthly` field exists to map into.
  - Net effect: the value is fetched over the wire and then silently discarded before it ever
    reaches the component. No backend change needed here — purely a frontend mapper + type + JSX
    fix.

## Recommended approach (not yet built)

1. **Card 1 (Position & Grade), frontend-only for basic/overtime wage:** add
   `employee.basicWageMonthly` / `employee.overtimeBasicWageMonthly` (already mapped, confirm exact
   field names on the mapped `Employee`/`EmployeeDetail` TS shape used by `EmployeeDetailPage.tsx`)
   into the Card 1 JSX at `EmployeeDetailPage.tsx:297-312`.
2. **Card 1, position_bonus/skill_bonus — needs a source decision first** (see Open Questions):
   either (a) add these as new fields end-to-end on `EmployeeDetail` (Go struct → API →
   `EmployeeDetailDTO` → `mapEmployeeDetail` → card), mirroring how `PositionHistoryItem` already
   carries them, or (b) if the "current" position/skill bonus is already available via some other
   already-fetched data on the employee detail page (e.g. the first/most-recent position history
   row), just wire the card from that instead of touching the backend.
3. **Position history — overtime wage:** add `overtime_basic_wage_monthly` to `mapPositionHistory`
   (`mappers.ts:209-229`) and add the corresponding `overtimeBasicWageMonthly` field to
   `PositionHistoryRecord` (`types/workforce.ts:18-36`), then render it in
   `CompensationHistoryTab.tsx` alongside the existing `basicWageMonthly` display (~376-390).
4. **Position history — readability pass:** restructure the existing plant/department/line/position
   line (`CompensationHistoryTab.tsx:371`) and the wage/bonus line (375-390) with actual labels
   (e.g. "Plant:", "Dept:", "Line:") instead of a bare slash-joined string and bonus abbreviations,
   per the "more readable" ask. This is a pure presentation change — no data changes needed beyond
   #3 above.

## Open questions

- [ ] **"camp"** — confirm what this refers to. No such field/concept exists in the codebase today.
      Likely just loose phrasing for the Position & Grade card itself; needs a yes/no from whoever
      asked before assuming that.
- [ ] **`overtime_basic_wage_per_hour` vs `overtime_basic_wage_monthly`** — confirm the ask means
      the existing monthly field (see correction above), not a new per-hour value.
- [ ] **Source of `position_bonus`/`skill_bonus` for Card 1** — should this be the employee's
      *current active* bonus (which, per `position_compensation_positions.go:74-89`, is actually
      read from `tbl_employee_payment_setting` rows filtered by `SKILL_BONUS`/`POSITION_BONUS`
      codes — not from `EmployeeDetail` at all today), or does it need to be added fresh to
      `EmployeeDetail`? These may already exist as computed values elsewhere in the codebase (e.g.
      already used by `PositionList`'s `activeSkillBonus`/`activePositionBonus` logic) that Card 1
      could reuse instead of duplicating — worth checking before adding new backend fields.
- [ ] Should the position-history readability pass change the *layout* (e.g. move to an actual
      table with column headers) or just add labels within the existing timeline-card layout? The
      raw ask's phrasing ("plant, department, production line, and position, ...") reads like a
      column list, which may imply the requester pictures a table, not the current card-timeline
      shape.
