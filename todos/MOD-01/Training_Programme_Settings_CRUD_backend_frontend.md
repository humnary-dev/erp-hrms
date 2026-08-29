# Training Programme — Settings CRUD

**Source:** User request (chat, 2026-08-29): "create task to create programme in settings."
**Status:** Done

---

## Ask

Training Management (`todos/MOD-01/Training_Management_Filter_And_Add_Workflow_backend_frontend.md`, done) shipped `tbl_training_programme` and `GET /training/programmes` as a **read-only** reference list, explicitly scoped out CRUD ("Programme admin: Reference list only... no CRUD screen in this task"), and seeded rows via `dev_seed.sql` only. This task adds the missing admin screen so programmes can be created/edited/deactivated from Settings instead of via SQL seed.

## Current state — confirmed by reading the code

- **Table:** `tbl_training_programme` (migration `backend/manifest/sql/migrations/000099_training_management.up.sql`) — `id`, `tenant_id`, `name`, `category` (nullable), `is_active`, RLS tenant-isolation policy. No `updated_at`/audit columns.
- **Backend:** only `GET /training/programmes` exists (`backend/api/v1/workforce/training.go:7-20`, `backend/internal/controller/workforce/training.go:16-18`, service in `backend/internal/logic/workforce/training_service.go`) — lists active programmes for the board filter and wizard page-1 select. No create/update/delete endpoints.
- **Frontend:** `frontend/src/lib/api/training.ts` + `useTraining.ts` only read the list (used by `TrainingFilterModal.tsx` and `TrainingSessionWizard.tsx`). No settings component for programmes exists anywhere under `frontend/src/components/workforce/settings/` or `frontend/src/components/workforce/training/`.
- **CRUD-in-settings precedent to copy:** Annual Leave Entitlement Tiers, inside `frontend/src/components/workforce/settings/PolicySettingsModal.tsx` (lines ~17-20, ~145-148) — an in-modal list with add/edit/delete rows, backed by:
  - `GET /settings/annual-leave-entitlement-tiers` (list)
  - `POST /settings/annual-leave-entitlement-tiers` (create)
  - `PATCH /settings/annual-leave-entitlement-tiers/:id` (update)
  - `DELETE /settings/annual-leave-entitlement-tiers/:id` (delete)
  — defined in `backend/api/v1/settings/settings.go:53-85`, with matching React Query hooks `useAnnualLeaveEntitleTiersQuery` / `useCreateAnnualLeaveEntitleTier` / `useUpdateAnnualLeaveEntitleTier` / `useDeleteAnnualLeaveEntitleTier` in `frontend/src/hooks/useSettings.ts`.
- **Settings-modal launch precedent:** these per-domain settings modals are opened from a gear/settings affordance on the relevant board page, not a global settings nav — e.g. `EmploymentContractStageSettingModal` is opened from `ContractEvaluationBoard.tsx`. `TrainingBoard.tsx` currently has no settings entry point at all.

## Recommended solution

### Backend
- Extend `backend/api/v1/workforce/training.go` (or a new `training_programme.go` in the same package) with, modeled on the entitlement-tier req/res shapes:
  - `POST /training/programmes` — create (`name` required, `category` optional).
  - `PATCH /training/programmes/:id` — update name/category/`is_active`.
  - `DELETE /training/programmes/:id` — soft-delete: set `is_active = false` rather than a hard row delete, since `tbl_training_session.programme_id` FKs to it and past sessions must keep referencing a real programme row; block or soft-delete-only if any session references it (decide in Open questions).
  - Wire controller methods in `backend/internal/controller/workforce/training.go` and service logic in `backend/internal/logic/workforce/training_service.go`, following the tenant-scoped RLS pattern already used by `ProgrammeList`.
  - `GET /training/programmes` already exists but only returns active rows — confirm whether the new settings screen needs an "include inactive" variant (e.g. `?includeInactive=true`) so deactivated programmes are still visible/reactivatable in the admin list.
- No new migration needed — `tbl_training_programme` already has `name`, `category`, `is_active`.

### Frontend
- Add `TrainingProgrammeSettingsModal.tsx` under `frontend/src/components/workforce/training/` (or `.../settings/`), modeled directly on the entitlement-tiers list-CRUD block in `PolicySettingsModal.tsx`: table of programmes with inline add row, edit-in-place, delete/deactivate action.
- Add corresponding API functions to `frontend/src/lib/api/training.ts` (`createTrainingProgramme`, `updateTrainingProgramme`, `deleteTrainingProgramme`) and React Query hooks in `useTraining.ts` (mirroring `useSettings.ts`'s tier hooks), plus query-key entries in `frontend/src/lib/api/queryKeys.ts`.
- Add a settings/gear entry point on `TrainingBoard.tsx` that opens the new modal — currently no such affordance exists on this board.
- On mutation success, invalidate both the programme-settings list query and the existing `GET /training/programmes` query (used by `TrainingFilterModal.tsx` and `TrainingSessionWizard.tsx`) so the filter/wizard selects reflect new/edited/deactivated programmes immediately.

## Open questions

- **Delete semantics:** hard delete (only if unused by any session) vs. soft delete (`is_active=false`, always allowed) — recommend soft delete only, since `programme_id` is a required FK on `tbl_training_session` and history must not break.
- **Inactive visibility:** should the wizard's page-1 programme select and the board filter only ever show active programmes (current `GET /training/programmes` behavior), while the new settings screen alone shows active + inactive? Assumed yes unless told otherwise.
- **RBAC:** reuse the existing `TRAINING-MANAGEMENT` module permissions for this settings screen, or gate it separately? Assumed same module, no new RBAC entry, since it's an admin sub-feature of the same board.
