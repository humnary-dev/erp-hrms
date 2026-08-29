# Review Trainee Attendance and Complete Training

**Source:** User, 2026-08-29: "create task review trainee attendance and complete training."

**Status:** Done

## Ask

After a training session has taken place, let HR review who actually attended and mark each
enrolled trainee's outcome (attended/completed vs. absent), then mark the session itself as
completed.

## Current state — confirmed by reading the code

- **Schema already supports this** (`backend/manifest/sql/migrations/000099_training_management.up.sql`):
  - `tbl_training_session.status` (line 22-23): `'SCHEDULED' | 'COMPLETED' | 'CANCELLED'`.
  - `tbl_training_participant.status` (line 34-35): `'ENROLLED' | 'COMPLETED' | 'ABSENT' | 'CANCELLED'`.
  Both status columns exist and are constrained today, but **nothing in the API ever writes to
  either after creation** — no endpoint currently updates a participant's status or a session's
  status.
- **No mutation endpoints exist for either**, confirmed by the full training route list
  (`backend/api/v1/workforce/training.go`): only
  `GET/POST /training/programmes[/:id]` + `PATCH/DELETE` (programmes only),
  `GET /training/sessions`, `POST /training/sessions`,
  `GET /training/sessions/:id/eligible-employees`, `POST /training/sessions/:id/participants`
  (bulk-add only, no per-participant update). Attendance review needs new endpoints entirely.
- **No frontend surface** for this either — `TrainingBoard.tsx` renders sessions read-only
  (line 282-347, `participant_count` shown as a plain number, no drill-in to the participant list
  at all after creation). There's currently no way to even *see* a session's trainee list again
  after finishing the create wizard, let alone edit attendance on it.
- **Overlaps with [[Training_Session_Edit_Delete_backend_frontend]]**: that task's
  `PATCH /training/sessions/:id` is scoped to `session_date`/`location`/`trainer`/`description`
  only, explicitly *not* `status` — this task should own the `status` transition to `COMPLETED`
  (likely via its own endpoint/action rather than the generic edit PATCH, since "complete" is a
  workflow action with a precondition — e.g. should probably require attendance to have been
  reviewed first — not a free-form field edit). Coordinate so `status` isn't writable from two
  different, inconsistent code paths.

## Scope

### Backend
- [ ] `PATCH /training/sessions/:id/participants/:employeeId` (or a bulk variant,
      `PATCH /training/sessions/:id/participants` with an array of `{employee_id, status}`) to set
      each participant's status to `COMPLETED` or `ABSENT` (or back to `ENROLLED`). Follow the
      `TrainingParticipantsAddReq` shape (`training.go:136-140`) for the bulk form if that's chosen.
- [ ] `POST /training/sessions/:id/complete` (a dedicated workflow action, not a raw field PATCH) —
      transitions `tbl_training_session.status` to `COMPLETED`. Decide precondition: require every
      participant to have a non-`ENROLLED` status first (forces attendance to be reviewed before
      completing), or allow completing with stragglers still `ENROLLED` (auto-mark them `ABSENT`
      on complete, or leave as-is)? **Recommend**: block completion while any participant is still
      `ENROLLED`, with a clear error listing how many are unreviewed — cheapest way to guarantee the
      attendance data this task exists to collect is actually collected.
- [ ] RBAC: add both new routes to `backend/internal/consts/rbac.go`, same role set as the other
      training routes — keep symmetric with existing entries.

### Frontend
- [ ] A session detail view (currently doesn't exist — sessions have no drill-in at all): probably
      a modal opened from a new `TrainingBoard.tsx` row action (coordinate with
      [[Training_Schedule_And_Trainee_List_Print_backend_frontend]] and
      [[Training_Session_Edit_Delete_backend_frontend]], which also want a per-row actions column —
      implement one actions column serving edit/delete/print/"review attendance" together rather
      than three separate diffs each adding their own).
- [ ] Inside the detail view: participant list with a per-row status control (attended/absent
      toggle or dropdown), bulk "mark all attended" convenience action, and a "Complete training"
      button that calls the new complete endpoint — disabled/explained while participants remain
      unreviewed, per whichever precondition rule is decided above.
- [ ] `frontend/src/hooks/useTraining.ts` / `frontend/src/lib/api/training.ts`: add the mutation
      hooks + API client functions, invalidating both the session list and the eligible-employees /
      participant queries on success.

## Open questions

1. Per-participant PATCH vs. bulk PATCH for attendance? **Recommend bulk** (one save action for the
   whole reviewed list, matching how enrollment itself is bulk) — fewer round-trips for a session
   with dozens of trainees.
2. Should completing a session block on unreviewed (`ENROLLED`) participants, or auto-resolve them?
   **Recommend block**, see reasoning above.
3. Does `ABSENT` status on a participant need a reason/note field, or is a bare status enough for
   now? Schema currently has no notes column on `tbl_training_participant` — flag as a possible
   follow-on migration if HR wants to record why someone was absent.
