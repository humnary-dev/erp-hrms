# In-App Notification Center — Configurable Role Routing per Transaction

**Request:** a generic notification system — not tied to one feature — where any transaction/event
in the app (new employee registered, contract expiring, disciplinary record filed, etc.) can notify
the right role, and *which role gets notified for which transaction* is something HR/Admin can remark
on (edit) themselves, not something hardcoded per feature. New transaction types added by future
tasks should be able to plug into this without redesigning it.

**Concrete driving example:** HR Assistant (`HR_OFFICER`) registers a new employee → HR Manager
(`HR_ADMIN` — see Open Items, this system has no distinct "HR_MANAGER" role today) gets notified.

**Receiver is the HRMS web app**, not the mobile ESS app — see prior discussion in this thread: an
in-app notification center (bell icon + list, already a dead UI placeholder at
`frontend/src/components/layout/Header.tsx:172-175` — static `Bell` icon with a hardcoded unread dot,
no `onClick`, no data) rather than real browser/mobile push. Real push is a separate, larger piece
(Firebase/APNs, device tokens, permission prompts) that this doc does not cover — see Explicitly Not
Building Here.

**Status: Backend (§3) done, verified live. Frontend (§4) not started.**

---

## 1. How this plugs into what already exists

This backend already publishes a **closed set of 9 domain events** via a transactional outbox
(`internal/consts/events.go`, `internal/outbox`) — `EMPLOYEE_CREATED`, `EMPLOYEE_UPDATED`,
`EMPLOYEE_POSITION_CHANGED`, `EMPLOYEE_CODE_CHANGED`, `EMPLOYEE_TERMINATED`, `EMPLOYEE_REINSTATED`,
`BANK_ACCOUNT_CHANGED`, `DISCIPLINARY_RECORD_CREATED`, `DISCIPLINARY_RECORD_RESOLVED`. **That outbox
is for other backend modules/services to consume over NATS** (`internal/outboxrelay`) — it is not a
user-facing mechanism, and its event set is deliberately closed for downstream module contracts, so
this task does not touch it or its event list.

Rather than invent a second, parallel taxonomy of "transaction types," this system **reuses the same
event-name vocabulary** as the "transaction type" key for notification routing, and dispatches
in-app notifications **synchronously, in the same DB transaction**, right alongside the existing
`outbox.Publish(ctx, consts.EventEmployeeCreated, ...)` call — no NATS hop, no separate relay process,
since sender and receiver are the same app/database. This is the concrete answer to "next time when I
create task": a future task that introduces a genuinely new transaction (e.g. `LEAVE_REQUESTED`) adds
one new `consts.EventX` constant (already the existing convention for any new event) and one
`notify.Dispatch(ctx, consts.EventX, ...)` call at the point it happens — no schema change, no new
routing UI needed, since the routing table keys on event name generically.

## 2. Data model

```sql
-- Per-tenant, editable "which role(s) get notified for this transaction" — the "remark" surface.
CREATE TABLE notification_rule_setting (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID         NOT NULL REFERENCES tenants(id),
  event_name  VARCHAR(60)  NOT NULL,             -- one of consts.EventX, or a future one
  role        VARCHAR(30)  NOT NULL,             -- one of consts.AllRoles
  is_active   BOOLEAN      NOT NULL DEFAULT TRUE, -- lets HR turn a routing off without deleting history
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by  UUID         REFERENCES users(id),
  UNIQUE (tenant_id, event_name, role)
);

-- The actual per-recipient notifications (resolved from the rule above at dispatch time — adding a
-- new HR_ADMIN user later doesn't retroactively touch old notifications, only new ones).
CREATE TABLE tbl_notification (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  recipient_user_id UUID       NOT NULL REFERENCES users(id),
  event_name      VARCHAR(60)  NOT NULL,
  title           VARCHAR(160) NOT NULL,          -- e.g. "New employee registered"
  body            TEXT,                           -- e.g. "Sopheak Chan (EMP-00053) — Garment Sewing Floor 1"
  aggregate_id    UUID,                            -- almost always employees.id, for a "view" deep link
  actor_user_id   UUID         REFERENCES users(id), -- who did the thing (HR Assistant, here)
  read_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_notification_recipient ON tbl_notification(tenant_id, recipient_user_id, read_at, created_at DESC);
```

No `outbox_events` involvement — `tbl_notification` rows are inserted directly, in the same
transaction as the business write, via the dispatcher below.

## 3. Backend

- [x] **Migration**: `notification_rule_setting` + `tbl_notification` as above, plus seed sensible
  tenant defaults for the 9 existing events (e.g. `EMPLOYEE_CREATED` → `HR_ADMIN`,
  `DISCIPLINARY_RECORD_CREATED` → `HR_ADMIN`, `EMPLOYEE_TERMINATED` → `HR_ADMIN` + `PAYROLL_MANAGER`)
  — a starting point HR can then remark/edit, not a fixed rule.
- [x] **Dispatcher** (`internal/notify` or similar, new package — small, no external deps):
  `Dispatch(ctx, eventName string, title, body string, aggregateID string) error`. Loads
  `notification_rule_setting` rows for `(tenant_id, event_name)` where `is_active`, resolves each
  role to its currently-active `users` rows (`role = ? AND is_active = true` — tenant-wide, see Open
  Items on plant scoping), and bulk-inserts one `tbl_notification` row per resolved user. Must be
  called from inside an already-open transaction (same contract as `outbox.Publish`), so a partial
  failure can't create the employee without notifying, or vice versa.
- [x] **Wire the 9 existing event sites**: everywhere `outbox.Publish(ctx, consts.EventX, ...)` is
  currently called, add the matching `notify.Dispatch(ctx, consts.EventX, ...)` call right next to
  it. Start with `EMPLOYEE_CREATED` (the driving example) and `DISCIPLINARY_RECORD_CREATED`;
  the rest follow the same pattern.
- [x] **API**:
  - `GET /api/v1/workforce/notifications?unread_only=&page=` — the logged-in user's own
    notifications (`recipient_user_id = current user`, no role check beyond "logged in" — you only
    ever see your own).
  - `POST /api/v1/workforce/notifications/:id/read` — mark one read.
  - `POST /api/v1/workforce/notifications/mark-all-read`
  - `GET /api/v1/workforce/settings/notification-rules` — list routing rules for the settings UI
    (`HRAdmin`, `SystemAdmin`).
  - `PUT /api/v1/workforce/settings/notification-rules` — replace the rule set (`HRAdmin`,
    `SystemAdmin` only — this is who gets told about what, treat it like any other policy setting).
  - RBAC entries for all of the above in `internal/consts/rbac.go`, following this module's
    GET-broader-than-PUT convention.
- [x] **Delivery to an open tab**: polling (`GET /notifications?unread_only=true` every N seconds,
  simplest, no new infra) to start; note SSE/WebSocket as a possible upgrade if polling proves too
  chatty at scale (see Open Items — don't build both).
- [x] **Backend tests**: rule resolution (role → users, inactive users excluded, `is_active=false`
  rules excluded), dispatcher called inside vs. outside a transaction, RBAC on both endpoint pairs.

## 4. Frontend

- [x] **Wire the existing bell** (`Header.tsx:172-175`): `onClick` opens a dropdown/panel; the
  hardcoded dot becomes a real unread-count badge from `GET /notifications?unread_only=true`.
- [x] **Notification panel**: recent notifications list, title/body/relative-time, click → mark read
  + navigate to `aggregate_id` (e.g. the employee's detail page) if applicable, "mark all read".
- [x] **Notification Rules settings screen**: a table of `event_name × role` checkboxes (event names
  shown with a human label, not the raw constant — "New Employee Registered", not
  `EMPLOYEE_CREATED`) that HR_ADMIN/SYSTEM_ADMIN can edit — this is the literal "let me remark to
  notification on any transaction to which role received" ask. Likely its own modal, following the
  existing `PolicySettingsModal.tsx`/`ProfileSettingsModal.tsx` pattern rather than overloading either.
- [x] **Polling hook**: a `useNotifications()` React Query hook with a refetch interval, mirroring
  existing hook patterns (`useContractEvaluations.ts` etc.).
- [x] **Frontend validation**: `npx tsc --noEmit && npm run lint`.

## 5. Open Items (flag, don't resolve here)

- [ ] **No `HR_MANAGER` role exists.** The closed role set (`internal/consts/roles.go`) is
  `HR_ADMIN, HR_OFFICER, PAYROLL_MANAGER, SUPERVISOR, PLANT_MANAGER, EMPLOYEE, SYSTEM_ADMIN` — the
  "HR Manager" in the driving example maps to `HR_ADMIN` (the senior HR tier) and "HR Assistant" to
  `HR_OFFICER`. Confirm this mapping is what's actually meant before shipping; a real distinct
  `HR_MANAGER` role would be a bigger change (new role everywhere: DB CHECK constraint, RBAC, seed
  users) out of scope here. Side note: `users.role`'s DB `CHECK` constraint
  (migration `000001`) actually allows a *wider* set than the Go `consts.AllRoles` closed list
  (`HSE_OFFICER`, `FINANCE_DIRECTOR`, `CEO` exist in the DB constraint but not in Go) — pre-existing
  inconsistency, unrelated to this task, not resolved here.
- [ ] **No plant-level scoping.** `users` has no `plant_id` — a role resolves to *every* tenant user
  holding it, regardless of plant. For a single-plant tenant this doesn't matter; for a multi-plant
  tenant (the dev seed has 2 plants) it means a `PLANT_MANAGER`-routed notification for Plant 2 would
  also reach whoever holds `PLANT_MANAGER` at Plant 1. Adding real scoping needs a `users.plant_id` (or
  a join table for users with multiple plants) — a real, separate schema change, not assumed here.
- [ ] **Polling interval / SSE upgrade** — not decided. Start with polling; only build a
  WebSocket/SSE channel later if polling load actually becomes a problem, per this doc's own bias
  toward the simplest thing that works.
- [ ] **Retention** — `tbl_notification` has no cleanup job. Fine at HRMS scale (thousands of rows/
  year) but flag before it's assumed to auto-expire.

## 6. Explicitly Not Building Here

- Real browser Web Push (service worker + VAPID) or mobile push (FCM/APNs) — separate, larger task
  already discussed in this thread; this in-app system is the right first step regardless of whether
  that's built later.
- Any change to the existing 9-event outbox/NATS system or its consumers.
- A distinct `HR_MANAGER` role, or any other role-model change (see Open Items).
- Per-plant notification scoping (see Open Items).
- Email/SMS delivery channels.
