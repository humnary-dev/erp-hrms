# Global Search — Route to Detail (or Edit if No Detail Page) on Enter, Clear Search After Navigating Back

**Source:** User, 2026-08-25: "improve global search process, global search found result user
press enter, route to result detail or edit if detail not found, it clear search after route
back." Task file only — no code changed yet.

**Status:** Done — two real bugs found during review and fixed 2026-08-25 (see amendment below).

---

## Ask

1. When the user presses Enter (or clicks) on a global search result, navigate to that record's
   dedicated **detail** page. If the entity has no detail page, navigate to its **edit**
   view/modal instead, pre-loaded with that specific record — never a generic, unfiltered list.
2. Clear the search input and close the results dropdown once selection/navigation happens, so
   navigating back to the page doesn't leave stale query text and a stale dropdown behind.

## Investigation — current behavior, confirmed by reading the code

- **`GlobalSearch.tsx:403-406`'s `handleSelectResult`** only calls `item.action()` (the route/modal
  trigger) then `setIsOpen(false)`. It never calls `setSearchQuery("")` — the query text is left in
  the input indefinitely, including after the user navigates back.
- **`searchQuery` lives in the global Zustand store** (`useWorkforceStore.ts:75`/`199`), not
  component-local state, and nothing anywhere in the app resets it on route change — grepped
  `Header.tsx` and the store, no pathname listener exists. So today's actual behavior is: search
  text + last dropdown results persist forever across navigation until the user manually clicks the
  "X" clear button.
- **Per-entity routing today, checked against what page actually exists at each destination:**
  - **Employee** (`GlobalSearch.tsx:194`, `/workforce/employees/${emp.id}`) — real detail page
    exists (`app/(dashboard)/workforce/employees/[id]/`). Already correct, no change needed.
  - **Plant** (`GlobalSearch.tsx:238`, `/core-shared/plants/${plant.id}`) — real detail page exists
    (`app/(dashboard)/core-shared/plants/[id]/page.tsx`). Already correct.
  - **Department & Production Line** (`GlobalSearch.tsx:216`/`261`,
    `/core-shared?entity=X&recordId=Y`) — neither has a standalone detail page; both correctly fall
    into "edit if detail not found" already, via `core-shared/page.tsx:622-648`'s second deep-link
    effect, which matches `entityParam === "lines"` or `"departments"`, finds the record in already-
    loaded `productionLines`/`departmentRows`, and opens that record's edit form modal directly.
    This is the working reference pattern.
  - **Contracts, Positions, Grades, Skills, Nationalities** (`GlobalSearch.tsx:283`/`301`/`319`/
    `337`/`359`, same `/core-shared?entity=X&recordId=Y` link shape) — **`recordId` is silently
    ignored for all five.** Only the first deep-link effect (`core-shared/page.tsx:432-455`) fires,
    which opens the generic catalog/list modal for that entity type with no filtering, no scroll-to,
    and no auto-selected row. The user lands on an unfiltered list and has to manually re-find the
    record they just searched for — this is the concrete "detail not found, and edit isn't wired
    either" gap the task is about.
  - **Policy Setting** (`GlobalSearch.tsx:381`, `setPolicySettingsOpen(...)`) — opens the specific
    settings section directly, not a route. Already correct, no change needed.

## What the fix likely involves

- Extend `core-shared/page.tsx:622-648`'s second effect (currently `lines`/`departments` only) to
  also handle `contracts`, `positions`, `grades`, `skills`, `nationalities` — same shape: look up
  the record by `recordId` in already-loaded data, then open that entity's existing edit
  form/modal pre-filled with it, and clear `activeModalEntity` so the generic list modal doesn't
  also show. Positions/Grades/Skills share the "master data" modal (`isMasterDataModalOpen`,
  `masterDataCategory`) rather than a dedicated form — needs a decision (see below) on how "open
  and pre-select/edit record X" should work inside that shared modal.
- In `GlobalSearch.tsx`'s `handleSelectResult`, call `setSearchQuery("")` alongside
  `setIsOpen(false)` so the input and dropdown reset immediately on selection.

## Amendment, 2026-08-25 — review found two real bugs, both fixed

**Clear-on-select (part 2) was correct as implemented**: `GlobalSearch.tsx:405` calls
`setSearchQuery("")` before `item.action()`. No issues.

**Part 1 (route to detail/edit) had two bugs, both in territory this doc's own Open Questions
flagged but never actually resolved:**

1. **Nationalities never worked, for a reason bigger than this doc anticipated.** The frontend
   fetch (`GlobalSearch.tsx`'s `useNationalitiesQuery()`, and `core-shared/page.tsx`'s
   `tableData.nationalities`, which was 100% hardcoded mock data with fake ids like `"nat_1"`
   before this fix) was only half the problem. The real root cause: `GET
   /api/v1/workforce/nationalities` had **zero entry in `backend/internal/consts/rbac.go`'s
   `RoutePermissions` map at all**, so the route-permission middleware (`middleware/auth.go:86`,
   "route has no configured access policy") denied it for **every role, unconditionally** — caught
   live in `logs/backend.log` after restarting with the fix. This means Nationality search results
   never populated for *anyone* in Global Search to begin with, regardless of any frontend fix —
   the recordId-routing bug this doc set out to fix was moot in practice because there was never a
   nationality result to click.
   - **Fixed**: added `fetchNationalities()`-backed real data to `core-shared/page.tsx`'s
     `tableData.nationalities` (mirroring the existing `fetchPlants()` pattern), and added
     `"GET:/api/v1/workforce/nationalities": {RoleHRAdmin, RoleSystemAdmin, RoleHROfficer}` to
     `rbac.go`, matching the existing `positions`/`skills`/`grades` master-data-lookup convention
     exactly (same three roles, same pattern).
   - **Verified for real**: restarted both servers via `./restart.sh`, confirmed `/healthz` OK.
     Used `hack/dev-token` to mint real role tokens and called the live endpoint directly: HR_ADMIN
     now gets `code:0` with real UUID-keyed nationality rows; SUPERVISOR correctly still gets
     `code:403` (role not permitted) — the new permission is scoped, not a blanket opt-in. Existing
     `TestRBACDenial` suite still passes.
2. **New regression for RBAC-gated entities (confirmed for Departments, `departments:edit` is
   `HR_ADMIN`/`SYSTEM_ADMIN`-only per `lib/rbac.ts:173`).** The original fix added `if (!recordId)
   setActiveModalEntity(matched)` in the first deep-link effect (`core-shared/page.tsx`, to avoid
   popping the generic list before the second effect opens the specific record). But the second
   effect's department branch requires `canEditDepartment` to fire at all — so for every role
   *without* `departments:edit` (HR_OFFICER, SUPERVISOR, PAYROLL_MANAGER, PLANT_MANAGER,
   HSE_OFFICER, FINANCE_DIRECTOR, CEO), clicking a Department search result opened **nothing at
   all**, which is worse than the pre-fix behavior (generic unfiltered list). This is exactly the
   scenario the original Open Questions asked about ("what should happen for RBAC-gated entities
   without edit permission?") and it had been silently left broken rather than decided.
   - **Fixed**: the first effect now also opens the generic list when `entityParam === "departments"
     && !canEditDepartment`, so a non-permitted role gets the same fallback (unfiltered list) it got
     before this whole task, instead of a dead click. Permitted roles still get the previous fix's
     direct-to-edit-form behavior unchanged.

**Verification for both fixes**: `go build`, `go vet`, `tsc --noEmit` all clean; both dev servers
restarted with `./restart.sh` and confirmed healthy post-restart per
[[feedback_todos_stay_in_root_until_reviewed]]'s closing step.

## Open questions

- [ ] For **Positions/Grades/Skills**, which currently share one generic "master data" catalog
      modal rather than a per-record edit form — does "edit if detail not found" mean opening that
      modal with the record's row pre-selected/highlighted, or opening a dedicated per-row edit
      form (would need to check whether one already exists inside that modal)? Needs a decision
      before implementation.
- [ ] For entities where edit is RBAC-gated (e.g. `canEditDepartment` at
      `core-shared/page.tsx:637`) — if the current user lacks edit permission for that entity, what
      should the search result do instead: fall back to the read-only list with the record
      highlighted, or something else? Undecided.
- [ ] Confirm clearing the search query should happen immediately on select (so the destination
      page's search bar is already empty), not deferred to "on back navigation" — clearing
      immediately is simpler and covers the "stale after going back" complaint as a side effect,
      but confirm that matches what was meant by "clear search after route back."
