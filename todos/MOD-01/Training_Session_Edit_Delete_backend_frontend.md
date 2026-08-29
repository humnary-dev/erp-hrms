# Training Session — Edit and Delete

**Source:** User, 2026-08-29: "create task can edit/delete training" — the training board has no way
to edit a scheduled session's details or remove one, after the recent duplicate-session bug
(`todos/MOD-01/` — see the wizard's Next/Back guard fix) made this gap concrete: once a session is
created there is currently no way to correct it or remove a bad one except by hand in the DB.

**Status:** Done

## Current state — confirmed by reading the code

- **Training programmes already have full CRUD**: `backend/api/v1/workforce/training.go:7-60` —
  `GET/POST/PATCH/DELETE /training/programmes[/:id]`, wired in
  `TrainingProgrammeSettingsModal.tsx`. This is the pattern to mirror for sessions.
- **Training sessions only have GET (list) and POST (create)** —
  `backend/api/v1/workforce/training.go:64-105`. No `PATCH /training/sessions/:id`, no
  `DELETE /training/sessions/:id`. `TrainingSessionListItem` (`training.go:73-83`) already carries
  every field a session-edit form would need: `session_date`, `programme` (ref), `location`,
  `trainer`, `description`, `status`.
- **`tbl_training_session`** (`backend/manifest/sql/migrations/000099_training_management.up.sql:14-25`):
  `status` is constrained to `'SCHEDULED' | 'COMPLETED' | 'CANCELLED'`. Deleting a session should
  decide between a hard `DELETE` (cascades to `tbl_training_participant` via
  `ON DELETE CASCADE`, migration line 32) vs. a soft delete via `status = 'CANCELLED'` — recommend
  soft-delete (set `CANCELLED`) to preserve attendance history, matching how programme "delete" is
  actually a deactivate (`TrainingProgrammeDeleteReq` summary: "Deactivate a training programme",
  `training.go:54`). A hard delete should likely be reserved for a session with zero participants
  (e.g. exactly the orphaned-row scenario just cleaned up manually).
- **No UI at all for row actions** on the training board:
  `frontend/src/components/workforce/training/TrainingBoard.tsx:282-347` renders session rows as a
  plain read-only `<table>` — no actions column, no edit/delete buttons, no per-row click-through to
  a detail view.
- **RBAC**: `backend/internal/consts/rbac.go:27-34` lists every existing training route per role
  (`RoleHRAdmin`, `RoleHROfficer`, `RoleSystemAdmin` for all of them). New `PATCH`/`DELETE` session
  routes must be added here with the same role set, symmetric with the existing `GET`/`POST` rows —
  see the project's own RBAC-symmetry convention (asymmetric role lists between an object's routes
  is a known recurring bug class in this repo).

## Scope

### Backend
- [ ] Add `PATCH /training/sessions/:id` (`TrainingSessionUpdateReq`/`Res`) — editable fields:
      `session_date`, `location`, `trainer`, `description`. Follow `TrainingProgrammeUpdateReq`'s
      pointer-field pattern (`training.go:39-45`) so partial updates work. Programme should likely
      NOT be editable after creation (participants were selected against it) — confirm with product
      intent before allowing `programme_id` changes.
  - [ ] Decide: does changing `session_date` need to re-validate eligibility of already-enrolled
        participants? (Out of scope unless product wants it — flag as an open question.)
- [ ] Add `DELETE /training/sessions/:id` (`TrainingSessionDeleteReq`/`Res`) — soft-delete
      (`status = 'CANCELLED'`) by default; consider whether a session with 0 participants should
      hard-delete instead.
- [ ] Add both new routes to `backend/internal/consts/rbac.go`, same role set as the existing four
      training routes (`RoleHRAdmin`, `RoleHROfficer`, `RoleSystemAdmin`) — keep symmetric.
- [ ] Service logic in `backend/internal/logic/workforce/training_service.go` alongside the existing
      `SessionCreate` (~line 127-175).

### Frontend
- [ ] Add an actions column to `TrainingBoard.tsx`'s session table (~line 282-347) — edit and
      delete/cancel icon buttons per row, following whatever action-menu pattern the contract list
      board or evaluation-card board already uses for row actions (reuse, don't invent a new one).
- [ ] Edit action opens a form (either reuse `TrainingSessionWizard.tsx` step 1 fields in an
      edit-only mode, or a lighter dedicated edit modal — reuse is prefered per this project's
      no-duplicate-UI convention) pre-filled from the row, calling the new PATCH endpoint.
- [ ] Delete action needs a confirm step (this is a destructive/hard-to-reverse action from the
      user's point of view even if the backend soft-deletes) — reuse whatever confirm-dialog pattern
      other boards already use.
- [ ] `frontend/src/hooks/useTraining.ts` and `frontend/src/lib/api/training.ts`: add
      `useUpdateTrainingSessionMutation` / `useDeleteTrainingSessionMutation` + their API client
      functions, invalidating the board's list query on success.

## Open questions

1. Should `programme_id` be editable, or locked once a session is created (since eligible-employee
   filtering in step 2 was computed against the original programme)? **Recommend locked.**
2. Hard delete vs. soft delete (`CANCELLED`)? **Recommend soft-delete always**, for an audit trail —
   even a 0-participant session may be worth keeping as a record of what was scheduled and cancelled.
3. Should cancelling a session also cascade-update its participants' `status` to `CANCELLED`, or
   leave their individual `ENROLLED`/`COMPLETED`/`ABSENT` status untouched? **Recommend cascading**
   only participants still `ENROLLED` (leave any already `COMPLETED`/`ABSENT` alone).
