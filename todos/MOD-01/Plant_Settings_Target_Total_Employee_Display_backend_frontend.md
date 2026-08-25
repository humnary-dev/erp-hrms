# Plant Settings — Display "Target Total Employee" for the Plant

**Source:** User, 2026-08-25: "create task to display target total employee in plants setting."
Follow-on to [[Employee_List_Headcount_Target_From_Plants_And_KPI_Card_Click_Filters_backend_frontend]]
(already shipped, MOD-01), whose Part 1 resolved the Employee List's tenant-wide headcount target as
"(a) sum department-level `authorized_headcount`" rather than adding a real plant-level field — this
task is that same fork, but now specifically about Plant Settings itself.

**Status:** Done — implemented per option (a) and independently verified 2026-08-25.

## Amendment, 2026-08-25 — verified

Implemented in `PlantDetailPage.tsx` (Operational Parameters grid, now 4 columns): reads
`useHeadcountQuery()`, filters to this plant's id, sums `authorized_headcount`/`actual_headcount`,
displays as "actual / target" + "X% Authorized Capacity" — mirroring the Employee List KPI card's
format exactly (resolving Open Question 2 as target-vs-actual). Zero-target case shown as "—" / "No
department targets set" rather than a divide-by-zero. Read-only, as option (a) implies.

Verified independently: `tsc --noEmit` clean; confirmed zero backend files touched (option (a)'s
whole point); cross-checked the math directly against a live `GET /org/headcount` call for a real
plant (target=152, actual=53 across 8 departments, actual matching the already-trusted
`PlantListItem.headcount`); loaded the live page (`200`, no runtime error).

---

## Ask

Show a "target total employee" figure for a plant on its Plant Settings page
(`frontend/src/components/core-shared/PlantDetailPage.tsx`).

## Current state — confirmed by reading the code

- **`plants` table has no headcount/capacity/target column at all**
  (`backend/manifest/sql/migrations/000001_extensions_core_shared.up.sql`): `code`, `name`,
  `address`, `timezone`, `is_active` only. Unchanged since the sibling task investigated this.
- **`PlantDetailPage.tsx` has no headcount display anywhere today** — grepped the whole 1126-line
  file for headcount/authorized/target/capacity, zero matches. The page has an "Operational
  Parameters & Timezone" section (`:695-753`, a 3-column grid: Plant Code / Timezone / Operational
  Status) that reads as the natural home for a 4th field, if one gets added.
- **`PATCH /plants/:id`** (`backend/api/v1/workforce/plant_registration.go:8-15`,
  `PlantUpdateReq`/`PlantUpdateRes`) is the endpoint that already saves this section's fields
  (`code`, `name`, `address`, `timezone`, `is_active`) — where a new settable field would go if
  wanted.
- **The data to derive a target already exists and is already fetched elsewhere**:
  `GET /org/headcount` (`HeadcountRow`, `org_structure.go:189-194`) returns, per department,
  `AuthorizedHeadcount` *and* `ActualHeadcount`, each tagged with `Plant` (a `RefBrief` with the
  plant's id) — so both "target" and "actual" totals for one specific plant are a client-side filter
  + sum away, with the frontend's existing `useHeadcountQuery()` hook
  (`frontend/src/hooks/useOrgStructure.ts:24-26`) already used for exactly this purpose by the (now
  shipped) Employee List KPI card.
- **`PlantListItem.Headcount`** (`org_structure.go:82`) is the plant's *actual current* employee
  count — already exists, already shown in the Core-Shared plants list, and is not a target, don't
  confuse the two.

## The same fork as before, now for this specific page

- **(a) Derive it — sum `authorized_headcount` across this plant's departments, same source the
  Employee List KPI card already uses.** Zero backend/schema work: filter `useHeadcountQuery()`'s
  rows to this plant's id, sum `authorized_headcount` (and optionally show `actual_headcount`'s sum
  alongside as "X / Y employed"). Consistent with the tenant-wide number already shipped elsewhere —
  same underlying figure, just scoped to one plant instead of summed across all of them. Read-only
  display; to *change* a plant's target under this reading, an admin edits the relevant departments'
  `authorized_headcount` (already editable today, per department) rather than one plant-level number.
- **(b) Add a real, independently-settable plant-level target** — new `plants.authorized_headcount`
  (or similar) column, added to `PlantUpdateReq`/`PlantUpdateRes` and the Operational Parameters
  section as an editable field. Matches "target total employee" read as a genuine top-down
  plant-level capacity figure (e.g. a factory's licensed/permitted headcount), which isn't
  necessarily the same number as the bottom-up sum of department targets — a plant could reasonably
  have a target of 2,000 while its departments' individually-configured targets only add up to 1,850
  (headroom for departments not yet fully staffed/planned) or the reverse. New migration + Go
  struct + frontend field + save wiring.

**Recommend (a) again**, for the same reason as the sibling task plus one more: it keeps the Employee
List KPI card and this new Plant Settings display **provably consistent** — they'd be reading the
exact same underlying numbers, just at different scopes (tenant-wide vs. one plant), rather than two
independently-maintained "target" figures that can silently drift apart (department sums update
whenever someone edits a department, but a separate plant-level number wouldn't unless someone
remembers to update both). If the two are meant to represent genuinely different concepts (bottom-up
department planning vs. top-down licensed capacity), that's a real, legitimate reason to want (b) —
but it should be a deliberate choice, not the default.

## Open questions

- [ ] **(a) vs (b) above** — confirm before building.
- [ ] If (a): show *only* the authorized target, or target-vs-actual (e.g. "142 / 180 employees,
      78.9%") to mirror the Employee List KPI card's own format?
- [ ] If (b): who can edit the new field — same role gate as the rest of "Operational Parameters"
      (presumably whichever role can already PATCH `/plants/:id`), or something stricter given it's
      a capacity/compliance-adjacent number?
