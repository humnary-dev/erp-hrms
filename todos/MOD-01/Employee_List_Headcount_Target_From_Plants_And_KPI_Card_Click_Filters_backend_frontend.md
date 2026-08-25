# Employee List — "Total Active Headcount" Target from Plant Settings + Clickable KPI Cards

**Source:** User, 2026-08-25: "fix Employee List 'Total Active Headcount' card total employee
target should take from plants setting and card trigger to filtered when it clicked
(Probationary, terminations, unresolved duplicate records)." Task file only — no code changed yet.

**Status:** Done — reviewed and verified 2026-08-25 (implemented since this doc was first written;
code found already in the working tree, uncommitted, when review started).

**Verification note:** Read the actual diff against every point below rather than trusting the file
— `git diff HEAD -- frontend/src/components/workforce/WorkforceView.tsx` (46 insertions / 12
deletions) confirms all of it:
- **Part 1** shipped as recommendation (a): `authorizedTotal` sums `authorized_headcount` from
  `useHeadcountQuery()` (`frontend/src/hooks/useOrgStructure.ts:24-26`, confirmed calling the
  existing `GET /org/headcount`), replacing the hardcoded `/2,000` in both the denominator and the
  "% Authorized Capacity" calc — zero backend changes, as expected.
- **Part 2**: all three cards (Probationary → `setStatusFilter("PROBATION")`, Terminations →
  `setStatusFilter("TERMINATED")`, Duplicate Records → `setDuplicateQueueOpen(true)`) now have
  `role="button"`, `tabIndex`, an `onKeyDown` Enter/Space handler, and hover/focus-ring styling —
  matches the doc's accessibility note, not just a bare `onClick`.
- **Open question 1** (fork a/b) resolved as (a), confirmed above.
- **Open question 2** (does clicking Total Active Headcount do anything) resolved: yes, now resets
  `setStatusFilter("ALL")` — the card also got the full button treatment.
- **Open question 3** (duplicate-queue RBAC mismatch) fixed: `canViewDuplicates = role ===
  "HR_ADMIN"` gates `onClick`/`tabIndex`/hover affordance on that card — a non-HR_ADMIN role sees
  the count but the card is inert, no dead-end 403 click.
- `npx tsc --noEmit` clean. Confirmed `useWorkforceStore`'s `statusFilter`/`setStatusFilter` and
  `isDuplicateQueueOpen`/`setDuplicateQueueOpen` wiring this relies on is unchanged and still
  correctly consumed by `WorkforceTable.tsx`/`RegistryToolbar.tsx`.
- **Not verified**: no browser available in this session to visually click through it — typecheck
  and code-reading only, not an actual click-through in the running app. Worth a manual click-test
  if anything looks off in practice.

---

## Ask

Two changes to the Workforce Master Registry (employee list) page's KPI cards header
(`frontend/src/components/workforce/WorkforceView.tsx:81-131`):

1. The **"Total Active Headcount"** card's denominator (currently a hardcoded `/ 2,000`) should
   come from an actual plant-related setting instead of a magic number.
2. Clicking the **Probationary**, **Terminations**, and **Unresolved Duplicate Records** cards
   should filter/navigate the employee list to show that exact subset.

## Part 1 — Headcount target: no plant-level setting exists yet, needs a decision

Grepped for any existing headcount/capacity/target field on plants — **there isn't one**:

- `plants` table (`backend/manifest/sql/migrations/000001_extensions_core_shared.up.sql:41-48`) has
  only `code`, `name`, `address`, `timezone`, `is_active` — no headcount/capacity/target column.
- `PlantListItem` (`backend/api/v1/workforce/org_structure.go:78-83`) only exposes `headcount`,
  which is the plant's *actual* current employee count, not an authorized target.
- `PlantDetailPage.tsx` (the plant settings page) has legal-registration fields, currency settings,
  transportation allowance settings, etc. — no headcount/capacity field anywhere.
- The hardcoded `2000` lives only in `WorkforceView.tsx:86,89` (denominator and the
  "% Authorized Capacity" calc) — it isn't derived from anything today.

**What *does* already exist and could serve this purpose without new schema:**
`departments.authorized_headcount` (`000001_extensions_core_shared.up.sql:63`, comment: "baseline
for 'Headcount vs. Authorized'") is a real, already-editable per-department target, exposed via
`GET /org/headcount` (`org_structure.go:186-211`, returns `authorized_headcount` +
`actual_headcount` per department, each tagged with its owning plant). This is already fetched on
the frontend today by `useHeadcountQuery()` (`frontend/src/hooks/useOrgStructure.ts:24`, consumed
by `DepartmentLineTreeview.tsx:288`) — summing `authorized_headcount` across every row returned by
that one existing query would give a tenant-wide authorized-headcount total with **zero backend
changes**, just a new derived value in `WorkforceView.tsx`.

**This creates a genuine fork the ask doesn't resolve, since it says "plants setting" specifically,
not "department setting":**

- **(a) Reuse existing department-level `authorized_headcount`, summed** — zero backend/schema
  work, pure frontend wiring (call `useHeadcountQuery()` in `WorkforceView.tsx`, `reduce` over
  `authorized_headcount`). Downside: this is technically a *department* setting, not a *plant*
  setting, even though departments live under a plant and are configured from the same Core-Shared
  area the ask may be loosely calling "plants setting."
- **(b) Add a new `authorized_headcount` (or similar) column directly on `plants`**, exposed via
  a new field in `PlantDetailPage.tsx`'s settings and `PlantListItem`/plant create-update requests,
  then sum that instead. Matches the ask's literal wording ("plants setting") but is new scope:
  migration + Go struct + API + settings UI, not a threshold/wiring fix.

**Recommend (a)** as the pragmatic default — it's already fully plumbed end-to-end and reuses a
value that's already the acknowledged "authorized headcount" baseline elsewhere in the app — but
this needs a yes/no before building, since it's not literally "plants," and if plant-level (not
department-level) capacity planning is actually wanted, (b) is real new scope.

## Part 2 — Clickable KPI cards: confirmed feasible with existing store state, no new plumbing needed

- **Probationary → filter to `PROBATION`:** `useWorkforceStore`'s `statusFilter`/`setStatusFilter`
  (`useWorkforceStore.ts:76`/`133`/`204`) already drives `WorkforceTable`'s query
  (`WorkforceTable.tsx:239`: `employee_status: statusFilter !== "ALL" ? statusFilter : undefined`)
  and is already shown/settable via a dropdown in `RegistryToolbar.tsx:95`. Clicking the card just
  needs to call `setStatusFilter("PROBATION")` — same mechanism the toolbar dropdown already uses.
- **Terminations → filter to `TERMINATED`:** identical mechanism, `setStatusFilter("TERMINATED")`.
  (Card and count already exist per `todos/MOD-01/Workforce_KPI_Suspended_Card_To_Terminations_Card_frontend.md`.)
- **Unresolved Duplicate Records → open the duplicate queue:** `isDuplicateQueueOpen`/
  `setDuplicateQueueOpen` (`useWorkforceStore.ts:123`/`146`/`241`) already controls
  `<DuplicateQueueScreen />`, already mounted unconditionally at the bottom of `WorkforceView.tsx:152`.
  Clicking the card just needs `setDuplicateQueueOpen(true)`.
- All three cards are plain `<div>`s today (`WorkforceView.tsx:97-117`/`119-130`) with no
  `onClick`, `role="button"`, `tabIndex`, `cursor-pointer`, or hover affordance — need all of that
  added for accessibility/discoverability, not just the click handler itself.

## Open questions

- [ ] **Part 1 — (a) vs (b) above**, confirm before implementing.
- [ ] **Does clicking "Total Active Headcount" itself do anything** (e.g. reset `statusFilter` to
      `"ALL"`)? The ask only lists the other three cards; leaving Total Active Headcount
      non-interactive is the literal reading, but worth confirming it's intentional rather than an
      oversight in the ask.
- [ ] **Unresolved Duplicate Records permission mismatch, found while reading the code, unrelated
      to whether to build the click but worth flagging:** `DuplicateQueueScreen`'s own comment says
      the underlying `GET /employees/duplicates` route is "HR_ADMIN-only per
      `backend/internal/consts/rbac.go`'s RoutePermissions," but the KPI card itself is visible to
      every non-EMPLOYEE role today (`WorkforceView.tsx`'s only role gate is
      `if (role === "EMPLOYEE")` at line 36, which hides the whole KPI row, not just this one card).
      A non-HR_ADMIN role that can already see the card and its count would, after this change, be
      able to click it and hit a 403 opening the queue. Not caused by this task, but this task makes
      the mismatch reachable by one click instead of requiring the user to already know the
      (currently unlinked) duplicate-queue exists — worth a role check on the click handler
      (`hasPermission`, already used elsewhere per `lib/rbac`) rather than shipping a dead-end click
      for those roles.
