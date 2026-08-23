# Plant Detail Page Redesign — Header + Tabs, View/Edit Mode — Frontend Task List

**Supersedes the layout (not the data/API) described in** [todos/Plant_Registration_frontend.md](Plant_Registration_frontend.md) **Phase 2.** That task shipped as [src/components/core-shared/PlantDetailPage.tsx](../frontend/src/components/core-shared/PlantDetailPage.tsx) — a single always-editable form with two stacked sections ("1. Operational Parameters", "2. Statutory Company Legal Registration Profile"). This task restructures that same data into the header-card + tabs pattern already established by [EmployeeDetailPage.tsx](../frontend/src/components/workforce/EmployeeDetailPage.tsx), plus adds a real view/edit mode toggle (today's form has no read-only state at all — it's editable the instant the page loads).

**Depends on:** the API layer from `Plant_Registration_frontend.md` Phase 1 (`fetchPlant`/`fetchPlantRegistration`/`updatePlantRegistration`/`uploadPlantLogo`, all already built in `src/lib/api/plants.ts`) — no new endpoints needed, this is a pure UI restructure.

## Target Layout

**Upper section — always visible, not part of any tab** (mirrors `EmployeeDetailPage.tsx`'s header: photo/avatar + name + quick facts, `EmployeePhotoAvatar` pattern):
- Logo — reuse the existing upload widget from the current `PlantDetailPage.tsx` (drag/click upload, `uploadPlantLogo`), but render the **actual uploaded logo** there instead of a static `Factory` icon placeholder — confirmed the current header (lines ~196-198) hardcodes the `Factory` lucide icon and never reads `regData.logo_url`/`logoPreview`, so the uploaded logo currently isn't shown anywhere in the header despite the upload succeeding.
- Company base information — **exactly the four fields the user originally asked about**: `legal_name` ("name"), `name_khmer` ("name1"), `name_chinese` ("name2"), `address` ("address"). This is the plant's legal identity, shown prominently, same visual weight as the employee header's name/emp_code/status line.

**Lower section — tabbed**, same tab-bar pattern as `EmployeeDetailPage.tsx` (`TABS` array, `activeTab` state, horizontal border-bottom tab strip):
- [ ] **Tab 1 — "Company Detail"**: the remaining statutory fields not already in the header — `address_khmer`, `tin`, `registration_no`, `enterprise_nature`, `owner_name`, `owner_sex`, `owner_nationality`, `general_manager_name`, `factory_manager_name`, `accountant_name`, `hr_manager_name`, `book_keeper_name`. This is today's "2. Statutory Company Legal Registration Profile" section minus the four fields promoted to the header.
- [ ] **Tab 2 — "Settings"**: the operational fields — `code`, `timezone` (IANA picker, unchanged from today), `is_active` toggle. This is today's "1. Operational Parameters" section, unchanged in content, just relocated into its own tab instead of sitting above the statutory section.

## View / Edit Mode

Today's form has no read-only state — every field is an editable input from first render, with a single always-present "Save Profile" button. Add:

- [ ] **Default: read-only detail view.** Header shows plain text (not inputs); both tabs render field values as static text/labels, not `<input>`s.
- [ ] **"Edit" action** (header, next to or replacing today's always-visible "Save Profile" button) switches the whole page — header fields and whichever tab is active — into the existing editable form state. Match `EmployeeDetailPage.tsx`'s `canEdit` RBAC gate (`hasPermission(role, ...)`) for who sees the Edit action at all.
- [ ] **On Save**: same `updatePlantRegistration` call already wired, but on success, **switch back to read-only view mode** instead of leaving the form editable (this is the "edit mode after save changes" behavior — save is a commit-and-return action, not a stay-in-edit-mode action). On failure, stay in edit mode with the existing error banner so nothing entered is lost.
- [ ] **Cancel** (only visible in edit mode) discards in-progress edits and returns to read-only view without saving — reset form state back to the last-loaded/last-saved values, not a page reload.
- [ ] Fix the `loading`-state bug's sibling concern while restructuring: confirm `logoPreview` is what the read-only header actually renders (not a second, separately-fetched value) — `fetchPlantLogoUrl` exists in `plants.ts` but the current component never calls it, only relying on the upload response / `rData.logo_url` from the registration fetch; decide during this pass whether the read-only header needs a presigned-URL fetch on load or can keep using the object key path already returned by `GET /plants/:id/registration`.

## Plants Table → Detail Page Link

- [ ] Confirm/complete `Plant_Registration_frontend.md` Phase 3's item — wire `core-shared/page.tsx`'s "Plants & Factory Units" list rows to link to `/core-shared/plants/:id` (this may already be done; verify against current `core-shared/page.tsx` before redoing it).
- [ ] Clicking a plant row from the list must land on the **read-only detail view** (not edit mode) — the redesigned default state above makes this automatic once the view/edit toggle exists, but call it out explicitly since today's page has no other state to land on.
- [ ] After a save (Save → read-only view per above), the URL/route stays on `/core-shared/plants/:id` — no redirect back to the list. A user should be able to keep making further edits (Edit → change → Save → view → Edit again) without re-navigating from the table each time.

## Explicitly Not Changing

- No new backend endpoints — `Plant_Registration_backend.md`'s existing `GET`/`PUT /plants/:id/registration`, logo upload/download all stay as-is.
- No change to which fields exist or their validation — this task is purely about where each field lives on the page and read-only-vs-editable state, not the data model.
