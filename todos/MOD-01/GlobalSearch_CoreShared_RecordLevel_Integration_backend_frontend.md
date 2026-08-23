# Global Search — Record-Level Integration for Core-Shared Master Entities

**Source:** Conversation request (not `temp.md`), 2026-08-19. User asked whether search could live *only* in the Global Search Box (`frontend/src/components/layout/GlobalSearch.tsx`) and cover individual records inside every Core-Shared Master entity (e.g. finding a specific biometric device or department by name), not just the 12 category cards on `/core-shared`. Confirmed this is the deeper of two options and asked for it to be tracked here.

**Status (2026-08-19):** Frontend Macro Tasks 1-3 shipped. All backend work is now shipped too (Macro Task 4+ below) — 3 quick endpoints (shifts, biometrics, users) plus 2 new schema/endpoint pairs (locations, department-shift mappings), all RBAC-wired and seeded. Remaining work is entirely frontend: wire `cost_centers`/`unions` (already had backends, just missed) and the 5 newly-shipped entities into `GlobalSearch.tsx` — see the "Follow-up, not yet done" and "Not done yet" notes below.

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
- **`cost_centers`** — **correction, 2026-08-19: this doc's original research was wrong.** `GET /org/cost-centers` (`CostCenterListReq`, `api/v1/workforce/org_structure.go:90-92`) already exists, backed by `orgStructureService.CostCenterList` (`org_structure_service.go:266`), RBAC-wired (`rbac.go:95`, `HRAdmin/SystemAdmin/PayrollManager/PlantManager/HROfficer`). Only missing a frontend `fetchCostCenters()` wrapper — no backend work needed, this belongs in Macro Task 2's basket, not Macro Task 4+.
- **`unions`** — **same correction.** `GET /unions` (`UnionListReq`, `position_compensation.go:297-299`) already exists, backed by `positionCompensationService.UnionList` (`position_compensation_unions.go:90`), RBAC-wired (`rbac.go:58`, `HRAdmin/HROfficer`). Same as above — frontend wrapper only.

  *(Original miss: the first research pass only grepped `frontend/lib/api/*.ts` + route paths matching the entity's own name; both of these live under `org_structure.go`/`position_compensation.go` files named after a different feature area, so a path-only grep missed them. Lesson: grep service-layer `func …List(` definitions too, not just route files by expected name.)*

### Confirmed no backend today — but not uniform; three different situations
- **Schema exists, only the list endpoint is missing** (cheapest bucket — same shape as the cost_centers/unions fix above, just needs the endpoint written first):
  - `shifts` (Master Shifts) — `tbl_shift` table exists (migration `000011_tbl_shift`, code column added in `000047`), used today only as a foreign-key ref resolver (`refs.go`) for other entities' `shift_id` — never listed on its own.
  - `biometrics` (Biometric Hardware Devices) — `tbl_biometric_device` table exists (migration `000046`), but the only existing endpoint (`BiometricEnrollmentReq`, `employees.go:361`) is an employee-enrollment action, not a device master list.
  - `users` (Users & Accounts) — `users` table exists (migration `000001`, `password_hash` added in `000028`) and login/lookup-by-email logic exists (`internal/logic/auth/auth.go`), but there's no paginated admin "list all users" endpoint — this one also needs an RBAC call on which role(s) may browse the full user directory (arguably more sensitive than the others here, since it exposes email/role for every account).
- **No table, genuinely new schema** (real design surface, not just an endpoint):
  - `dept_shifts` (Department Shift Mappings) — no table anywhere (confirmed via migration grep). Needs a schema decision: what does department→shift-group assignment actually look like (many-to-many? one active shift group per department?) before an endpoint can exist.
  - `location` (Locations & Facilities) — no table anywhere. `plants` already carries `address`/`address_khmer` (migration `000031`) — open question whether this "entity" should exist as its own table at all, or whether the card is redundant with Plants and should be dropped/merged instead of built.
- **Doesn't fit the record-list model at all** (needs reclassification, not a list endpoint):
  - `attendance_rules` (Attendance & OT Rules) — `attendance_setting` table exists, but it's **one row per tenant** (`Where("tenant_id", tenantID).One()`, `settings_policy.go:660`), not a collection of named, searchable rules. There's nothing to return multiple "records" of — same shape as Policy Settings, which this doc already excluded from record-level search for the identical reason (see Explicitly Not Changing). Recommend reclassifying this card the same way rather than inventing a fake list around a singleton settings row.

**Net correction to the original "8 separate scoping efforts" framing:** it's really 3 quick endpoint-only additions (shifts, biometrics, users) + 2 that need a real schema/scope decision first (dept_shifts, location) + 1 that arguably shouldn't be built as a list at all (attendance_rules) + 2 that turned out to need zero backend work (cost_centers, unions, corrected above).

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
- [ ] **Follow-up, not yet done:** `cost_centers`/`unions` were miscategorized as "no backend" when this task list was first written (see corrected Backend Prerequisites above) — their endpoints already existed the whole time, so they were never added to `GlobalSearch.tsx`. Same shape as the Departments/Plants items above: add `fetchCostCenters()`/`fetchUnions()` wrappers and two more live-query result categories.

### Macro Task 3 — Cleanup: retire `/core-shared`'s local search bar
**Depends on:** Macro Task 2 covering (at minimum) the entities that bar could already filter (the 12 category names/codes/tags).
- [x] Remove the "Search across all 12 master entities..." input and its `search`/`setSearch` state (`page.tsx`) once Global Search's coverage supersedes it, per the original ask ("integrate search to only place in Global Search Box").
- [x] Confirm domain-filter chips (`CORE_DOMAINS`) stay — those aren't search, they're a category filter, out of scope for removal.

### Macro Task 4+ — Remaining entities, grouped by what's actually needed (corrected 2026-08-19)
- **Quick endpoint additions — shipped 2026-08-19:**
  - [x] `shifts` — `GET /shifts` over `tbl_shift` (`ShiftListReq`, `org_structure.go`; `orgStructureService.ShiftList`). RBAC: HRAdmin/SystemAdmin/PlantManager/HROfficer.
  - [x] `biometrics` — `GET /biometric-devices` over `tbl_biometric_device` (`BiometricDeviceListReq`, `employees.go`; `employeeRegistryService.BiometricDeviceList`, co-located with the existing `BiometricEnroll`). RBAC: HRAdmin/SystemAdmin/HROfficer. **Also fixed a pre-existing gap found while building this:** `tbl_biometric_device` (migration 000046) was created after the bulk RLS sweep (000020) and never got tenant-isolation RLS — any query against it would have returned every tenant's devices. Retrofitted via migration `000069_biometric_device_rls`.
  - [x] `users` — `GET /users` over `users` (`UserListReq`, `org_structure.go`; `orgStructureService.UserList`, explicit column list so `password_hash` is never selected). RBAC decision made: **HRAdmin/SystemAdmin only** — narrower than the other Core-Shared lists, since this exposes every account's email/role/MFA/last-login.
- **Needed a design decision — resolved and shipped 2026-08-19:**
  - [x] `dept_shifts` → **`department_shift_assignments`**, a many-to-many join table (`department_id`, `shift_id`, `is_active`) since a department can run more than one shift (day + night) rather than one shift per department. Migration `000071_department_shift_assignments`. `GET /org/department-shifts` (`DepartmentShiftListReq`; `orgStructureService.DepartmentShiftList`) joins in department/shift names and computes `active_workers` per department+shift pair live from `employees`. RBAC: HRAdmin/SystemAdmin/PlantManager/HROfficer.
  - [x] `location` → **`tbl_location`**, kept as its own standalone table (decision: a location/campus can host multiple plants — e.g. "Phnom Penh SEZ" containing both PP1 and PP2 — so it's a distinct concept from `plants`, not a duplicate of it). No FK added from `plants` yet (that link is a separate, not-yet-asked-for follow-up if the two ever need to be connected in the UI). Migration `000070_tbl_location`. `GET /org/locations` (`LocationListReq`; `orgStructureService.LocationList`). RBAC: HRAdmin/SystemAdmin/PlantManager/HROfficer.
  - Both seeded in `dev_seed.sql` (1 location, 4 department-shift assignments against real seeded departments/shifts) so they're actually searchable end-to-end, not empty tables.
- **Reclassified, not built as a list (per the recommendation above):**
  - [ ] `attendance_rules` — left alone. Still a singleton per-tenant settings row; no code changed for it.

**All 5 endpoints verified live** (migrations applied, `go build`/`go vet`/`go test ./...` all clean, RBAC spot-checked with EMPLOYEE/PLANT_MANAGER dev-tokens returning `{"code":403,...}` while HR_ADMIN gets real data). **Not done yet** (separate from this pass): none of the 5 new endpoints have a `frontend/lib/api` wrapper or a `GlobalSearch.tsx` result category — that's the small frontend slice each still needs, same shape as Macro Task 2's items, now unblocked.

---

## Explicitly Not Changing
- Employee search — already live/record-level, untouched by this doc.
- Policy Settings search (`POLICY_SETTINGS_CATALOG`) — already entity-level by nature (settings sections, not database rows); no "record" to drill into.
- No new checkbox-tree, faceted filters, or ranking/relevance changes to Global Search's result ordering — this doc is purely about closing the mock-data gap and adding deep links, not redesigning the search UX.
