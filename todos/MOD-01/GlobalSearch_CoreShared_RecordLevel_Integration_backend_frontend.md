# Global Search — Record-Level Integration for Core-Shared Master Entities

**Source:** Conversation request (not `temp.md`), 2026-08-19. User asked whether search could live *only* in the Global Search Box (`frontend/src/components/layout/GlobalSearch.tsx`) and cover individual records inside every Core-Shared Master entity (e.g. finding a specific biometric device or department by name), not just the 12 category cards on `/core-shared`. Confirmed this is the deeper of two options and asked for it to be tracked here.

**Not started.** This doc is a scoping/planning pass only — no code written yet.

---

## What "record-level" means here, concretely

Today `GlobalSearch.tsx` already does two different things depending on the source:

- **Live, record-level:** Employees (`fetchEmployees` in the query, `employees.ts`) — typing a name/code hits the real API and returns individual employee rows.
- **Hardcoded, entity-level-only:** `DEPARTMENTS_CATALOG` (6 hand-typed rows), `PLANTS_CATALOG` (3 hand-typed rows), `MASTER_DATA_CATALOG` (8 hand-typed positions/skills/grades rows), `POLICY_SETTINGS_CATALOG` — all static arrays baked into the component, disconnected from the real database.

Meanwhile `/core-shared`'s own local search bar (`page.tsx`) only filters the **12 category cards** (`CORE_ENTITIES`) by name/code/tag — it never searches inside a card's records either.

"Record-level in Global Search" means: typing e.g. "Fingerprint" in the top search box should surface the actual biometric device row(s) from the real database (once one exists — see Backend Prerequisites), not just the "Biometric Hardware Devices" category card, and selecting it should deep-link straight into that entity's catalog list/modal.

---

## Open Design Questions — resolve before Macro Task 2

1. **Deep-link mechanism.** `GlobalSearch` and `/core-shared`'s `activeModalEntity` state are currently unconnected — the page's catalog modal is local `useState`, not read from a store or URL. To let a global search result open ("Departments & Sub-Units" catalog, scrolled/highlighted to one row) from anywhere in the app, pick one:
   - **(a) URL query params**, e.g. `router.push("/core-shared?entity=departments&recordId=xyz")`, read by a `useEffect` on `/core-shared` mount to set `activeModalEntity` (+ optionally scroll-to/highlight the row). Survives back/forward nav and bookmarking; no cross-cutting store change.
   - **(b) Shared store field**, extending `useWorkforceStore.ts` the same way `setDeptFilter`/`setPolicySettingsOpen` already work (`GlobalSearch.tsx:73`) — add e.g. `setCoreSharedFocus(entityId, recordId?)`, read it in `/core-shared`'s effect.
   - **Recommend (a)** — matches how `plants` search results already navigate (`router.push('/core-shared/plants/${plant.id}')`, `GlobalSearch.tsx:197`), and keeps the deep link shareable/bookmarkable, which a Zustand field wouldn't be.

2. **Ship against mock data now, or gate per-entity on real backend?** 7 of the 16 Core-Shared entities have **no backend at all** today (see Backend Prerequisites) — their "records" only exist as hardcoded arrays in `page.tsx`'s `INITIAL_MOCK_TABLE_DATA`. Searching those from the global box would return fake rows that don't reflect the actual database.
   - **Recommend gating**: only wire an entity into record-level Global Search once it has a real, paginated list endpoint. Ship incrementally per entity (matches the phased approach already agreed in conversation), starting with the ones that already have real APIs (see Macro Task 1).

3. **Row highlight/scroll-to on open.** If Macro Task 3+ opens a catalog modal directly from a search hit, does the user expect the specific matched row highlighted/scrolled into view inside the modal table, or is "open the right catalog" enough? Modals currently have no scroll-to-row or highlight affordance — confirm before building one from scratch.

---

## Backend Prerequisites

Grouped by what already exists. Nothing here is new for its own sake — each gap blocks a specific entity's inclusion in record-level search (Macro Task 2+).

### Already have a real, live-queryable endpoint (no backend work needed)
- `plants` — `fetchPlants()` (`frontend/src/lib/api/plants.ts`), used today in `page.tsx`'s `useEffect`.
- `departments` — `useDepartmentTreeQuery()` → `GET /org/departments`.
- `lines` (Production Lines & Bays) — `fetchProductionLines()` (`frontend/src/lib/api/lines.ts`).
- `contracts` (Employment Contracts) — `useEmploymentContractsQuery()`.
- `positions`, `grades`, `skills` — `fetchPositions()`/`fetchGrades()`/`fetchSkills()` (`frontend/src/lib/api/masterData.ts`), already used by `MasterDataManagementModal.tsx`.
- `nationalities` — **endpoint exists** (`fetchNationalities()`, `frontend/src/lib/api/employees.ts:141`, backing `useNationalitiesQuery()` used elsewhere for the PII tab dropdown) but `/core-shared`'s own `tableData.nationalities` is still the hardcoded 12-row mock (`page.tsx:351-364`) — this one's a **quick fix**, not new backend: swap the mock for the existing query, no migration needed.

### No backend exists at all today (confirmed via repo-wide grep — no `lib/api` file, no matching route)
- `cost_centers` (Cost Centers & Accounting)
- `unions` (Labor Unions)
- `biometrics` (Biometric Hardware Devices)
- `shifts` (Master Shifts)
- `attendance_rules` (Attendance & OT Rules)
- `dept_shifts` (Department Shift Mappings)
- `location` (Locations & Facilities)
- `users` (Users & Accounts) — confirmed no `ListUsers`/`GET /users`-shaped endpoint anywhere in `backend/api/v1`; only auth/login exists, not an admin user directory.

For each of these, record-level search requires (at minimum): a DB table if one doesn't already exist under a different name, a paginated `GET` list endpoint with a `search`/`q` param (mirroring `fetchEmployees({ search, page_size })`'s shape), and RBAC wiring (see `[[rbac_route_permission_pattern]]` memory — GET/PATCH role lists must stay symmetric per resource). **This is 8 separate backend scoping efforts, not one** — recommend splitting each into its own doc when picked up, same as `Labor_license` was split out in the Employee List filters doc, rather than growing this doc into a mega-task.

---

## Frontend — Macro Task Breakdown

Ordered by dependency. Each is independently shippable.

### Macro Task 1 — Deep-link plumbing (Open Question 1)
- [x] Resolve Open Question 1 (recommend URL query params).
- [x] `/core-shared/page.tsx`: read `?entity=` (and optionally `?recordId=`) on mount, set `activeModalEntity` accordingly (special-casing `positions`/`grades`/`skills` into `MasterDataManagementModal` same as the existing card-click handler does today, `page.tsx`).
- [x] No new search results yet — this task only makes the *existing* generic `"/core-shared"` push (used by `MASTER_DATA_CATALOG` results, `GlobalSearch.tsx:217`) land on the right modal instead of just the hub page.

### Macro Task 2 — Wire the 6 already-live entities into GlobalSearch as record-level results
**Depends on:** Macro Task 1.
- [x] Departments: replace `DEPARTMENTS_CATALOG` (hardcoded 6 rows, `GlobalSearch.tsx:33-40`) with a live query against the same department-tree source `/core-shared` already uses (`useDepartmentTreeQuery`), matching by name/code, capped/debounced the same way employees are (`GlobalSearch.tsx:84-101`).
- [x] Plants: replace `PLANTS_CATALOG` (hardcoded, `GlobalSearch.tsx:42-46`) with a live `fetchPlants()` query.
- [x] Contracts: **new category**, no existing `CONTRACTS_CATALOG` today — add one backed by the same data `useEmploymentContractsQuery()` provides.
- [x] Positions/Grades/Skills: replace `MASTER_DATA_CATALOG`'s hardcoded 8 rows (`GlobalSearch.tsx:48-57`) with live `fetchPositions`/`fetchGrades`/`fetchSkills` queries.
- [x] Nationalities: swap in `useNationalitiesQuery()` (already exists, just unused here) as a **new** search category — not covered by any existing `*_CATALOG` today.
- [x] Each result's `action()` uses Macro Task 1's deep link (`router.push('/core-shared?entity=<id>&recordId=<row.id>')`) instead of today's blanket `router.push("/core-shared")`.
- [x] Decide whether to keep querying each entity on every keystroke (6+ parallel queries alongside the employee one) or only fire once the debounced query is ≥ some length — watch for the request fan-out this adds versus today's single employee query.

### Macro Task 3 — Cleanup: retire `/core-shared`'s local search bar
**Depends on:** Macro Task 2 covering (at minimum) the entities that bar could already filter (the 12 category names/codes/tags).
- [x] Remove the "Search across all 12 master entities..." input and its `search`/`setSearch` state (`page.tsx`) once Global Search's coverage supersedes it, per the original ask ("integrate search to only place in Global Search Box").
- [x] Confirm domain-filter chips (`CORE_DOMAINS`) stay — those aren't search, they're a category filter, out of scope for removal.

### Macro Task 4+ — One per no-backend entity (cost_centers, unions, biometrics, shifts, attendance_rules, dept_shifts, location, users)
**Depends on:** each entity's own backend doc (see Backend Prerequisites) landing first.
- [ ] Not broken out task-by-task here on purpose — each needs its own scoping doc once its backend is picked up (schema design, endpoint shape, RBAC), then a small frontend slice identical in shape to Macro Task 2's per-entity items.

---

## Explicitly Not Changing
- Employee search — already live/record-level, untouched by this doc.
- Policy Settings search (`POLICY_SETTINGS_CATALOG`) — already entity-level by nature (settings sections, not database rows); no "record" to drill into.
- No new checkbox-tree, faceted filters, or ranking/relevance changes to Global Search's result ordering — this doc is purely about closing the mock-data gap and adding deep links, not redesigning the search UX.
