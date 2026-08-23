# Plant Detail & Edit (Core Info + Statutory Registration) — Frontend Task List

**Source of truth:** [db-blueprint/01-core-shared.md](../db-blueprint/01-core-shared.md) §PLANTS + §PLANT_REGISTRATION. **Depends on:** [todos/Plant_Registration_backend.md](Plant_Registration_backend.md) — none of the registration endpoints exist yet.
**Goal:** one combined "Plant Detail & Edit" screen showing both the existing operational plant fields (`code`/`name`/`address`/`timezone`/`is_active`) and the new statutory registration profile (legal names in 3 scripts, logo, TIN, registration no., owner/manager names) — not two separate screens a user has to hunt between.

Nothing plant-specific exists today beyond a static wireframe mock: [src/app/(dashboard)/core-shared/page.tsx](../frontend/src/app/(dashboard)/core-shared/page.tsx) has a hardcoded `plants` array (`{id, code, name, timezone, headcount}`) rendered as a read-only list — no detail route, no edit form, no real API call (the only live plant fetch anywhere is `GET /org/plants` used purely as a dropdown filter source in `RegistryToolbar.tsx`/`AddEmployeeWizard.tsx`).

## Phase 0 — Backend Gap to Flag Before Starting

- [ ] **No single-plant `GET`/`PATCH` endpoint exists for the base `plants` fields either** — only `GET /org/plants` (list, headcount-annotated, `org_structure.go`) exists. `Plant_Registration_backend.md` only scopes `GET`/`PUT /plants/:id/registration` (the *new* fields). Editing `code`/`name`/`address`/`timezone`/`is_active` needs its own endpoint that isn't scoped anywhere yet — **add `GET /plants/:id` + `PATCH /plants/:id` to `Plant_Registration_backend.md`'s scope (or a new small task) before this frontend page can actually save the "operational" half of the form.** Building the UI for both halves now is still fine — the registration half can go live independently — but don't mark the combined save flow done until that gap closes.

## Phase 1 — API Client Layer (`src/lib/api/`)

- [ ] **`plants.ts`** (new) — `fetchPlant(id)`, `fetchPlantRegistration(id)`, `updatePlantRegistration(id, data)`, `uploadPlantLogo(id, file)`, `fetchPlantLogoUrl(id)`. Same shape as `employees.ts`'s per-resource function style, not a generic CRUD wrapper.
- [ ] **`types.ts`** — `PlantDTO` (backend snake_case: `code`, `name`, `address`, `timezone`, `is_active`) and `PlantRegistrationDTO` (`legal_name`, `name_khmer`, `name_chinese`, `address`, `address_khmer`, `logo`, `tin`, `registration_no`, `enterprise_nature`, `owner_name`, `owner_nationality` as `RefBrief`, `owner_sex`, `general_manager_name`, `factory_manager_name`, `accountant_name`, `hr_manager_name`, `book_keeper_name`) — mirror `Plant_Registration_backend.md`'s column list exactly, don't invent field names.
- [ ] **`mappers.ts`** — snake_case DTOs → a single combined `PlantProfile` view-model the detail page consumes, same "map at the boundary" pattern `employees.ts`/`mappers.ts` already uses.
- [ ] **`queryKeys.ts`** — add `plant(id)` / `plantRegistration(id)` keys.
- [ ] **Mock layer** (`src/mocks/handlers.ts`, `db.ts`) — add mocked `GET /plants/:id`, `GET/PUT /plants/:id/registration`, logo upload/download handlers, seeded with at least one fully-filled plant so the combined form has something real to render before the backend exists — matches how `mockData.ts` already seeds employees.

## Phase 2 — Plant Detail & Edit Page

- [ ] **Route: `src/app/(dashboard)/core-shared/plants/[id]/page.tsx`** (new) — Server Component prefetching both `fetchPlant`/`fetchPlantRegistration` via `dehydrate(queryClient)`, same SSR/hydration pattern `workforce/page.tsx` established (Phase 0 of the MOD-01 frontend doc).
- [ ] **`src/components/core-shared/PlantDetailPage.tsx`** (new) — two-section single form (not a modal — this project's own Phase 9 precedent already moved employee detail from drawer/modal to a full page for exactly this "more fields than a drawer comfortably holds" reason):
  - **Operational** section: `code`, `name`, `address`, `timezone` (IANA tz picker/dropdown, not free text — shift-boundary math depends on this being valid per the blueprint's own note), `is_active` toggle.
  - **Statutory Registration** section: `legal_name`, `name_khmer`, `name_chinese` (3 name fields, clearly labeled by script, not just "Name 1"/"Name 2"), `address`, `address_khmer`, `tin`, `registration_no`, `enterprise_nature`, `owner_name`, `owner_nationality` (dropdown — reuse whatever nationality source `PersonalPiiTab.tsx` already uses for `employees.nationality_id`, don't build a second one), `owner_sex`, and the 5 manager/officer name fields (`general_manager_name`, `factory_manager_name`, `accountant_name`, `hr_manager_name`, `book_keeper_name`) as plain text inputs.
  - **Logo**: reuse `EmployeePhotoAvatar.tsx`/`useEmployeePhoto.ts`'s upload-preview-replace pattern (drag-drop or click, image-type + size validation client-side before hitting the 5MB-cap backend check), pointed at the plant logo endpoints instead.
  - Empty-state handling: if `GET /plants/:id/registration` comes back "not configured yet" (per the backend task's note that a missing row isn't an error), render the Statutory Registration section as an empty form ready to fill in, not an error state.
- [ ] **Save flow** — one "Save" action, two requests under the hood (`PATCH /plants/:id` for operational fields once Phase 0's gap is closed, `PUT /plants/:id/registration` for the rest) with combined validation/error surfacing — a partial-failure UI (one succeeds, one 422s) needs a real error state, not a silent lose.

## Phase 3 — Entry Point

- [ ] **Wire `core-shared/page.tsx`'s "Plants & Factory Units" list** to real data (`GET /org/plants`) instead of the current hardcoded array, and make each row link to `/core-shared/plants/:id` instead of being inert.

## Phase 4 — RBAC Gating

Following this repo's existing dev-role-selector convention (`Header.tsx`'s role dropdown, `MOD-01_HRM_Workforce_frontend.md` Phase 6):
- [ ] `HR_ADMIN`/`SYSTEM_ADMIN` — full read/write on any plant.
- [ ] `PLANT_MANAGER` — read/write, but only reachable/editable for their own plant (`reqctx.PlantID` equivalent client-side scoping — same pattern already noted as "blocked, not yet built" for Org Structure screens in the MOD-01 frontend doc's Phase 6 §"Scoped-read views" item; this page is that blocked item, now unblocked).
- [ ] All other roles — read-only, or hide the Edit action entirely (match whichever convention `EmployeeDetailPage.tsx` uses for non-privileged roles today).

## Explicitly Not Building Here

- Any statutory-report export consuming this data (GDT/MLVT filings) — out of scope, same note as the backend task list.
- A separate "Plants" list/management screen beyond linking from the existing Org Structure wireframe — restyling `core-shared/page.tsx` itself is out of scope unless it's the minimal link-wiring in Phase 3.
