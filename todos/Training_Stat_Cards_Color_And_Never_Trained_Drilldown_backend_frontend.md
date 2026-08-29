# Training Stat Cards — Per-Card Accent Colors + "Never Trained" Click-Through to Employee List → Back to Wizard

**Source:** User request (chat, 2026-08-29): "add indicate different color to card, except which has event on click use background color such 'Never Trained' route to new 'employee list', can route back 'make training' with selected employee."
**Status:** Open

---

## Ask

1. Give the 4 Training board stat cards (Total Training, Scheduled, Programme, Never Trained — added in this session, `frontend/src/components/workforce/training/TrainingBoard.tsx`) distinct accent colors so they're visually differentiated.
2. Cards that are clickable should look different from cards that aren't: a clickable card gets a filled/tinted **background** color; a non-clickable (purely informational) card keeps a neutral style with just a color accent (e.g. icon/border), not a full fill — so the fill itself signals "this does something."
3. **"Never Trained" becomes clickable.** Clicking it navigates to a new **employee list** view showing exactly the employees counted in `never_trained_employees` (currently only a count is returned by `GET /training/stats` — the underlying employee rows aren't exposed anywhere yet).
4. From that employee list, the user can select employees and route back into "make training" (the `TrainingSessionWizard`) with those employees **pre-selected** as participants.

## Current state — confirmed by reading the code

- **Stats endpoint returns counts only.** `backend/api/v1/workforce/training.go` `TrainingStatsRes` / `backend/internal/logic/workforce/training_board.go` `Stats()` computes `never_trained_employees` via `NOT EXISTS (... tbl_training_participant ... status = 'COMPLETED')` but never returns the employee rows themselves — no endpoint exists to list them.
- **Nearest existing employee-listing pattern:** `EligibleEmployees` (`training_board.go` / `TrainingEligibleEmployeesReq` in `api/v1/workforce/training.go`) lists employees NOT already enrolled in **one specific session** (`NOT EXISTS ... WHERE tp.session_id = ? AND tp.employee_id = e.id`), cascaded by department → line → position, paginated. "Never trained" is a different, session-independent predicate (never any `COMPLETED` row, ever) — this needs a new query, not a reuse of `EligibleEmployees` as-is.
- **The wizard is a modal, not a route.** `TrainingSessionWizard.tsx` is `{ isOpen, onClose }` opened from `TrainingBoard.tsx` state (`isWizardOpen`), not a page. Its page-2 employee picker (`useTrainingEligibleEmployeesQuery`) only works **after** a session already exists (`sessionId` is set from the page-1 `POST /training/sessions` response) — it fetches eligible employees scoped to that specific session ID. There is currently no way to seed the wizard with a pre-chosen employee list before/independent of that flow.
- **No dedicated "employee list" page exists to route to for this purpose.** `app/(dashboard)/workforce/employees` is the full employee registry page (different filters, different columns, not scoped to "never trained"). Cross-page state precedent exists in `frontend/src/store/useWorkforceStore.ts` (e.g. `policySettingsOpen`/`section`/`group` pattern) for carrying an intent across a navigation + back.

## Recommended direction (for review, not yet decided)

### Backend
- New endpoint, e.g. `GET /training/never-trained-employees` (paginated, search + department/line/position filters mirroring `EligibleEmployees`'s shape) returning the same `TrainingEligibleEmployeeItem`-shaped rows, but filtered by the session-independent "no `COMPLETED` participant row ever" predicate instead of "not in session X."
- RBAC entry mirroring the other `training/*` GET routes (`RoleHRAdmin, RoleHROfficer, RoleSystemAdmin`) — keep `rbac.go`'s GET/PATCH symmetry per [[rbac_route_permission_pattern]].

### Frontend
- **Card colors:** assign each of the 4 cards a distinct accent (e.g. Total Training = slate/neutral, Scheduled = blue, Programme = violet, Never Trained = rose/red — rose fits "needs attention"). Non-clickable cards: colored icon/label only, current white/slate card background unchanged. Clickable card(s): the accent becomes the actual card background (tinted, e.g. `bg-rose-500/10` with a stronger border), plus a hover/cursor-pointer affordance so it visually reads as an action, not just a stat.
- **Never Trained → employee list:** decide the surface — a new route (e.g. `/workforce/training/never-trained`) vs. an in-place view swap on the Training board vs. a large modal/panel reusing a shared employee-list component. A full route is more consistent with "route to new employee list" wording in the ask, but means building a new page + a "back" affordance.
- **Selection → "Make Training" → wizard pre-fill:** the employee-list view needs multi-select (checkboxes, "select all") and a "Make Training" button. Selected IDs need to travel back to the Training board and into `TrainingSessionWizard`. Two mechanisms fit the existing codebase:
  - Stash `{ open: true, presetEmployeeIds: string[] }` in `useWorkforceStore` (same shape as `policySettingsOpen`), then have `TrainingBoard` read it on mount and auto-open the wizard with those IDs pre-checked in `selectedIds`.
  - Or pass employee IDs as a query param on navigation back (`/workforce/training?presetEmployeeIds=a,b,c`) and have the board read `useSearchParams()`.
- **Wizard rework needed regardless of mechanism:** `TrainingSessionWizard`'s page-2 list currently only loads *after* a session exists (via `useTrainingEligibleEmployeesQuery(sessionId, ...)`). Pre-selected employees chosen *before* a session exists must either (a) be merged into `selectedIds` once the session is created and the eligible-employees list loads (checking IDs that are present in both sets), or (b) render the preset employees directly as already-selected chips even before they appear in the paginated eligible list. Needs a decision — (a) is simpler and reuses existing query plumbing.

## Open questions

- Should "Never Trained" be the *only* clickable card for now, or should Scheduled/Programme also become click-throughs later (e.g. Scheduled → filtered board view, Programme → opens Programme Settings modal)? Scope this task to Never Trained only unless told otherwise.
- New dedicated page/route, or an in-page panel/modal over the existing Training board? Affects whether this needs a new entry in `frontend/src/lib/rbac.ts` route registration.
- If a preset employee is only enrollable for programmes/positions matching the wizard's page-2 cascade filters, and the department/line/position defaults from the employee-list selection conflict with the picked programme's position filter, does the preset selection silently drop mismatched employees or show a warning? Recommend: pre-check them regardless of the cascade filters (filters only affect what's *browsable*, not what's already checked).
