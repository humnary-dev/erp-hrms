# Plant Setting — Notification Section (Type × Timing × Multi-Role) + Notification-Item Deep Links

**Source:** User, 2026-08-28: "create task plant setting notification section (notification setting
(notification type, notification day before expired/immediately, to who (multiplese user role)).
Here sample, new recruitment, new termination are immediately nofify. Document expired need notify
45 days. Training Programme notify 3 days. Profile chagne approval need notify immediately.
Notification Item (notification type (number of employee)) when it click go list with filterd."
Task file only, per the standing task-creation convention — no code changed yet.

**Note:** The user has `todos/Document_Expiry_Notifications_Plant_Setting_Deep_Link_backend_frontend.md`
open in their IDE (unsaved/not yet in the repo) — its title strongly overlaps the "Document Expired,
45 days, click → filtered list" slice of this ask. Confirm whether that's a narrower draft of the
same request before starting, so the two don't get built twice or inconsistently (see Open Questions).

**Status:** Done (2-type scope: Employee Terminated + Document Expiring), mid-build via Cursor in
parallel — see [[agent_workflow_split]]. 6 more notification types (New Employee, Employee Change
sub-types, Probation/FDC/UDC Contract Expired) were requested as a follow-up and split into their
own file: `todos/Plant_Notification_Types_New_Employee_Change_Contract_Expiry_backend.md`.

---

## Ask

A **Plant Settings** section for notifications, configured per **notification type**, with three
axes per type:
1. **Timing** — either `IMMEDIATE` or `N days before` a due/expiry date.
2. **Recipients** — one or more user roles (multi-select), not a single role.
3. Sample rules given: New Recruitment → immediate; New Termination → immediate; Document Expired →
   45 days before; Training Programme → 3 days before; Profile Change Approval → immediate.

Plus a **"Notification Item"** surface: notification type shown with a count (e.g. "Document
Expired (12)"), and clicking it navigates to that type's list, pre-filtered to the qualifying
records.

## Current state — confirmed by reading the code

**A Notification Center already exists and is close in shape, but doesn't cover the two new axes
this ask needs (plant scoping, days-before timing) and its 9 event types don't map 1:1 onto the
5 sample types given.**

- **Existing system** (`todos/MOD-01/Notification_Center_Role_Routing_backend_frontend.md`, done &
  verified): `notification_rule_setting` (migration `000065`) — `tenant_id, event_name, role,
  is_active`, i.e. **tenant-wide**, **role is single-valued per row** (multiple roles = multiple
  rows, which the UI already presents as a checkbox matrix — functionally multi-role today), and
  **no timing column at all** — `internal/notify.Dispatch` fires synchronously, in the same DB
  transaction as the business write (`outbox.Publish(ctx, consts.EventX, ...)` sites), for a closed
  set of **9 events** (`internal/consts/events.go`): `EMPLOYEE_CREATED`, `EMPLOYEE_UPDATED`,
  `EMPLOYEE_POSITION_CHANGED`, `EMPLOYEE_CODE_CHANGED`, `EMPLOYEE_TERMINATED`,
  `EMPLOYEE_REINSTATED`, `BANK_ACCOUNT_CHANGED`, `DISCIPLINARY_RECORD_CREATED`,
  `DISCIPLINARY_RECORD_RESOLVED`.
- **No plant scoping anywhere in the notification system** — the original design doc explicitly
  flagged this as an unresolved Open Item ("`users` has no `plant_id`... a role resolves to *every*
  tenant user holding it, regardless of plant"). This ask asking for a **Plant Setting** section is
  the first time plant-scoping this system has been requested — it's new work, not a tweak.
  `plant_child_tax_dependent_setting` (migration `000096`, from the Employee Family board task) is
  the closest precedent for a plant-scoped settings table, but it's one row per plant; this ask
  needs one row per **(plant, notification type)**, which is shaped more like
  `notification_rule_setting` than the single-value child-tax-age table.
  See [[modal_size_convention]]-adjacent precedent: `PlantDetailPage.tsx`'s existing "settings" tab
  (`PlantDetailPage.tsx:747` onward) already hosts plant-scoped cards like this — e.g. the
  Child-Tax-Dependent-Max-Age card at `PlantDetailPage.tsx:959-988` (`Plant-scoped` badge, inline
  edit) and tenant/plant-labeled Payroll/Payment Policy cards (`PlantDetailPage.tsx:908-956`) — a
  new Notification Settings card belongs alongside these.
- **No "days before" / scheduled-lookahead concept exists anywhere in the backend.** Every current
  notification is dispatched at the moment of a DB write (transactional, synchronous). There is
  **no cron/scheduled-job infrastructure in this backend at all** except the ticker-poll shape in
  `internal/outboxrelay/relay.go` (`Run()` → `time.NewTicker` → `drainAllTenants` loop) — the closest
  precedent to mirror for a new "check what's due in N days, once a day" scheduler, but it doesn't
  exist for this purpose yet.
- **Per sample notification type, what actually exists to hook into:**
  - **New Termination** → maps directly to the existing `EMPLOYEE_TERMINATED` event. Already
    immediate. ✅ straightforward — this one is just "make sure the plant-scoped rule for this type
    resolves to the right multi-role set," not new plumbing.
  - **Document Expired, 45 days** → `employee_documents.expiry_date` exists and is indexed
    (`employee_documents` migration `000007`, `idx_docs_expiry`), and an Employee Document Board
    with type/expiry filters already exists (`todos/MOD-01/Employee_Document_Board_Type_Expiry_
    Filters_Report_Export_backend_frontend.md` — done) — a real, well-suited deep-link target for
    the "click → filtered list" ask. But **nothing currently scans for "expiring in N days" and
    fires anything** — that scheduler has to be built from scratch.
  - **New Recruitment** → **no recruitment/candidate/applicant module exists anywhere in this
    codebase** (confirmed via search — zero matches). The only plausible existing proxy is
    `EMPLOYEE_CREATED` (a worker profile being created), which conflates "new hire recorded in HRMS"
    with "new recruitment," and is arguably a stretch of what "recruitment" usually means
    (candidate pipeline, before someone is an employee record at all).
  - **Training Programme, 3 days** → **no training/programme module exists anywhere in this
    codebase** (confirmed via search — zero matches). There is no due-date-bearing table to scan for
    this type at all today.
  - **Profile Change Approval** → **no approval workflow exists for profile changes.**
    `EMPLOYEE_UPDATED` fires immediately and unconditionally on any edit — there's no "pending
    approval" state, no approver step, nothing to notify "immediately" *about* in an approval sense
    (the closest thing today is just the existing `EMPLOYEE_UPDATED` notification, which already
    fires on every update, approved or not, because there's no gate).
  - **Net: 2 of 5 sample types (Termination, Document Expiry) have a real backing feature to attach
    to. 3 of 5 (Recruitment, Training, Profile Change Approval) name features that don't exist yet
    in this codebase** — this task can't fully implement all 5 samples without first building (or
    explicitly scoping out) those underlying modules.
- **"Notification Item" grouped/counted view doesn't exist.** `NotificationCenterDropdown.tsx` is a
  flat chronological read/unread list (`useNotificationsQuery`, `GET /notifications`) — no grouping
  by type, no per-type count, and its only click-through (`handleNotificationClick`,
  `NotificationCenterDropdown.tsx:112-120`) always navigates to a single employee's detail page via
  `aggregate_id` — never to a filtered *list* view. The "Document Expired (12) → click → filtered
  list" interaction is new UI, not a variation of what's there.

## Recommended solution shape

1. **Resolve the schema question first** (see Open Questions #1) — either extend
   `notification_rule_setting` with `plant_id` (nullable = tenant-wide, matching how
   `salary_tax_setting` vs. plant-scoped tables coexist today) plus `timing_mode`
   (`IMMEDIATE`/`DAYS_BEFORE`) and `days_before SMALLINT NULL`, or introduce a new, separate
   plant-scoped table for just this ask's types and leave the existing 9-event tenant-wide matrix
   untouched. Either way, multi-role stays "one row per (type, role)" like today, not a new
   roles-array column, to match the existing UI/data pattern.
2. **New scheduler** (`internal/notifyscheduler` or similar, new package) mirroring
   `internal/outboxrelay`'s ticker-poll shape: runs on an interval (daily is likely sufficient given
   day-granularity `days_before` values), and for each active `DAYS_BEFORE` rule, scans the relevant
   source table (`employee_documents.expiry_date` for Document Expired; TBD for Training once that
   module exists) for rows whose date lands exactly `days_before` days out, and calls the existing
   `notify.Dispatch`. Needs a de-dup guard (see Open Questions #3) so a document 45 days from expiry
   doesn't notify once and then also again at 44, 43, ... days out.
3. **Resolved, 2026-08-28 — user's direction:** "let user configuration by themselves. However
   there is none just skip it. We just define notification type and we code to specific." i.e.:
   - The **notification-type registry itself is generic and open-ended** — the settings UI/schema
     isn't hardcoded to exactly 5 types; new types can be added as new modules ship, and each
     tenant/plant only sees and configures the types that currently exist.
   - **Each type's actual detection/dispatch logic is still individually coded** — no generic
     "rule engine" that tries to interpret an arbitrary type dynamically. Every type is its own
     specific code path: a real transaction call site for immediate types, a specific scheduler
     query for days-before types.
   - **A type with no backing data source is skipped entirely for now**, not stubbed or
     approximated. Concretely for this task's 5 samples:
     - **New Termination** → code it now (already has `EMPLOYEE_TERMINATED`).
     - **Document Expired, 45 days** → code it now (already has `employee_documents.expiry_date`
       + the Document Board deep-link target).
     - **New Recruitment** → skip. No candidate/recruitment data exists to detect this from —
       `EMPLOYEE_CREATED` is a different transaction (a worker record, not a candidate), not an
       approximation to reach for per "however there is none just skip it."
     - **Training Programme, 3 days** → skip. No training/programme table exists to scan.
     - **Profile Change Approval** → skip. No approval workflow/pending-state exists;
       `EMPLOYEE_UPDATED` already fires unconditionally today and isn't an "approval" signal.
   - Recruitment, Training Programme, and Profile Change Approval come back into scope as their
     own future tasks once those modules exist — at that point they add one new specific code path
     each (a `consts.EventX` + dispatch call, or a new scheduler query), the same way Termination
     and Document Expiry do now. Nothing about the schema/UI from this task needs to change to
     admit them later.
4. **Plant Settings UI**: new card in `PlantDetailPage.tsx`'s settings tab (alongside the
   Child-Tax-Dependent-Max-Age and Payroll/Payment Policy cards), opening a modal similar to
   `NotificationRulesModal.tsx`'s event × role matrix, extended with a per-row timing control
   (immediate vs. days-before input) — reuse that matrix's search/reset/multi-role-checkbox
   interaction rather than designing a new one.
5. **"Notification Item" summary view**: new `GET /notifications/summary`-style endpoint returning
   per-type counts (scoped to the caller's role/plant per the existing routing rules), rendered as
   clickable cards/rows. Each type needs an explicit deep-link target and filter-param mapping:
   - Document Expired → Employee Document Board with the expiry filter pre-applied (this is the
     literal overlap with the user's own open `Document_Expiry_Notifications_Plant_Setting_Deep_
     Link` draft — resolve that overlap before building both).
   - New Termination → Termination Board, filtered to recent/pending terminations.
   - Recruitment / Training Programme / Profile Change Approval → not in this task's build (see
     Recommended-shape #3 — skipped for lack of a backing module); the summary view simply never
     shows a card for a type that isn't coded.
6. **RBAC**: settings CRUD restricted to `HR_ADMIN`/`SYSTEM_ADMIN` (matches the existing
   `notification-rules` GET/PUT split); the summary/count endpoint likely readable by whichever
   roles are configured as recipients for at least one type.
7. i18n labels (EN/KM/ZH per [[i18n_system]]) for the new settings card, timing controls, and
   notification-item summary cards.
8. Per [[tab_bar_overflow_convention]] — if the notification-item summary ends up as a horizontal
   strip of type cards that can overflow, use `OverflowTabBar`'s "More ▾" pattern, not scroll.

## Open questions

- [ ] **Extend `notification_rule_setting` in place, or add a new plant-scoped table?** The existing
      table is tenant-wide and already shipped/verified with 9 events; adding `plant_id` +
      timing columns changes its shape for every existing row/event too (would Termination's rule
      also become plant-scoped, or only the new types?). Needs a decision before migration design.
- [x] ~~Recruitment / Training Programme / Profile Change Approval have no backing module.~~
      **Resolved** — see Recommended-shape #3: skipped entirely for this task (no stand-ins, no
      approximation), registry stays generic so they can be added later without a redesign.
- [ ] **De-dup semantics for "N days before."** Exactly on day N (misses if the scheduler doesn't
      run that exact day, e.g. after downtime), or "≤ N days remaining" with a per-item
      `last_notified_at`/notified-flag to avoid re-notifying on every subsequent day?
- [ ] **Scheduler run frequency & timezone** — once daily is assumed above; confirm, and confirm
      which timezone "45 days before" is computed in (tenant's configured timezone if one exists,
      else server TZ).
- [ ] **Resolve overlap with `todos/Document_Expiry_Notifications_Plant_Setting_Deep_Link_backend_
      frontend.md`** (open in the user's IDE, not yet in the repo) — is that a narrower draft of
      this same ask that should be superseded by this file, or a separate, already-scoped piece to
      keep independent?
- [ ] **"Number of employee" in "Notification Item (notification type (number of employee))"** —
      confirm this means a live count of *currently qualifying* employees/records for that type
      (e.g. "12 documents expiring within the window right now"), not a count of past notification
      events sent.

**See also:** `todos/Plant_Notification_Types_New_Employee_Change_Contract_Expiry_backend.md` for
6 additional notification types requested as a follow-up (New Employee, Employee Change sub-types,
Probation/FDC/UDC Contract Expired) — kept as a separate file so it can be reviewed/handed off
independently of this file's already in-flight build.
