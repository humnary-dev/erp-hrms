# Employee Detail — Audit Trail Tab for Senior Roles (see what a "profile change" notification meant)

**Source:** User, 2026-08-28: "create task employee detail with senior user role can see last audit
because I get notification of profile change but I do not know what changes." Task file only, per
the standing task-creation convention — no code changed yet.

**Status:** Done

---

## Ask

On the Employee Detail page, a senior user role should be able to see that employee's audit
trail — driven by a concrete pain point: HR gets an "Employee profile updated" notification but has
no way to tell *what* actually changed without digging elsewhere.

## Current state — confirmed by reading the code

**Everything needed already exists except the one screen that would actually show it.** This is a
frontend-only gap — no new backend endpoint, table, or RBAC rule is needed.

- **Audit infra is mature and already verified** (`todos/MOD-01/Employee_Field_Change_Audit_Trail_
  Verification_backend.md`, done): `employee_audit_log` table, `audit.DiffAndLog` called from every
  employee-mutating path, `GET /employees/:id/audit-log` (`backend/api/v1/workforce/audit.go`)
  returning `field_name`/`old_value`/`new_value`/`changed_by`/`changed_at` per entry, RBAC already
  restricted to `HRAdmin, SystemAdmin` (`internal/consts/rbac.go:162`) — i.e. **already
  "senior-role-only" on the backend.**
- **The frontend data path is already fully built — and never used.**
  `useEmployeeAuditLogQuery(employeeId)` (`frontend/src/hooks/useEmployeeSubResources.ts:176`) calls
  `fetchEmployeeAuditLog` (`frontend/src/lib/api/employees.ts:457`), fully typed
  (`AuditLogItemDTO`/`mapAuditLogEntry`), paginated. **Zero components import or render it anywhere
  in the app** (confirmed via search) — it's dead code today, despite the earlier verification
  todo's frontend note claiming "per-employee audit tab already read... and display" (that claim
  was incorrect/stale — no such tab exists).
- **`EmployeeDetailPage.tsx` has no audit tab at all.** Its `TABS` array
  (`EmployeeDetailPage.tsx:41-51`) is: Personal & PII, Contract History, Position & Comp, Bank
  Accounts, Org Chart, Disciplinary Records, Family Members, Document Vault, Experience History,
  Union Membership — no Audit/History entry.
- **The only audit viewer that exists in the UI today is the wrong shape for this ask.**
  `AuditLogDrawer.tsx`, rendered from `WorkforceView.tsx` (the employee *list* page, not the detail
  page) via `useGlobalAuditLogQuery` → `GET /audit-log`: it's the **global**, unscoped log across
  every employee, and it's gated to **`SYSTEM_ADMIN` only** (`frontend/src/lib/rbac.ts:158`,
  `canViewGlobalAuditLog`) — an `HR_ADMIN` (who the backend endpoint *does* allow) can't even open
  it, and there's no path to it from an employee's own detail page regardless of role.
- **The notification that triggered this ask carries almost no detail by design today.**
  `employee_registry_service.go`'s Patch handler already computes a full `changedFields` list
  (field/old/new) and puts it on the outbox event payload — but the in-app notification body is
  just `fmt.Sprintf("%d field(s) changed", len(changedFields))` (a bare count), and
  `NotificationCenterDropdown.tsx`'s `handleNotificationClick` routes to
  `/workforce/employees/:id` with no tab or query param — landing on the default tab, not anything
  audit-related (which doesn't exist as a destination yet anyway).
- **Related, smaller finding along the way (not blocking, worth knowing):**
  `EmployeeFamilyBoard.tsx`'s row link (`/workforce/${id}?tab=family`) is currently a **dead
  deep-link** — `EmployeeDetailPage.tsx` never reads a `tab` query param on mount, so that link
  always lands on the default tab regardless of the `?tab=` value. If this task adds real
  query-param-driven tab selection (needed for "jump straight to Audit from a notification"), it
  would incidentally fix Family's link too — worth doing as one plumbing change, not two.

## Recommended solution shape

1. **New "Audit Trail" tab** on `EmployeeDetailPage.tsx`, consuming the already-built
   `useEmployeeAuditLogQuery(employeeId)` — no backend work required. New component, e.g.
   `tabs/AuditTrailTab.tsx`. Reuse `AuditLogDrawer.tsx`'s row rendering as the visual/logic
   reference (action labels, PII field redaction set, old/new diff styling) rather than
   redesigning that from scratch — it already solves PII redaction correctly.
2. **Gate the tab to senior roles client-side, matching the backend exactly.** Add a
   `canViewEmployeeAuditLog(role)` helper to `frontend/src/lib/rbac.ts` (mirrors
   `canViewGlobalAuditLog`'s existing pattern, but `HR_ADMIN, SYSTEM_ADMIN` instead of
   `SYSTEM_ADMIN`-only) and filter it out of `TABS` entirely for other roles — not just render it
   disabled. Since `TABS` becomes role-filtered, this also becomes the 11th tab candidate; per
   [[tab_bar_overflow_convention]] this is exactly the kind of variable-length tab list the "More ▾"
   default was chosen for.
3. **Surface "last" prominently, not just full history.** The ask says "see last audit" — the tab
   should still show full paginated history (data supports it), but consider pinning/highlighting
   the single most recent entry at the top, since the immediate need triggered by a notification is
   "what just changed," not browsing.
4. **Deep-link from the notification.** Extend `NotificationCenterDropdown.tsx`'s
   `handleNotificationClick` to append `?tab=audit` when `event_name === "EMPLOYEE_UPDATED"`
   (and the plant-scoped equivalents from the Plant Notification Settings work, if applicable), and
   add the actual `tab` query-param read to `EmployeeDetailPage.tsx` (`useSearchParams`, set
   `activeTab` from it on mount) — this is genuinely new plumbing, since no tab currently supports
   being deep-linked into. This is the piece that actually closes the user's loop: click the
   notification → land directly on what changed, not a generic profile page.
5. i18n labels (EN/KM/ZH per [[i18n_system]]) for the new tab label and any new copy.

## Open questions

- [ ] **"Last audit" — single most-recent entry pinned, full history, or both?** Recommended shape
      above assumes both (full list, most recent pinned/highlighted) — confirm that's the intent
      rather than a minimal "just the last one" popover.
- [ ] **Enrich the notification body itself?** `changedFields` is already computed at the dispatch
      site and currently discarded down to a bare count — listing field names in the notification
      body (e.g. "full_name, mobile_primary changed") would reduce the need to even open the audit
      tab for small changes. Bigger blast radius (changes existing, already-shipped notification
      text) — confirm whether this is in scope here or a separate follow-up.
- [ ] **Confirm "senior user role" = `HR_ADMIN` + `SYSTEM_ADMIN`** (matching the backend RBAC
      exactly), not a narrower set (e.g. `SYSTEM_ADMIN` only, like the global drawer) or a wider one
      (e.g. also `PLANT_MANAGER`).
- [ ] **Fix `EmployeeFamilyBoard.tsx`'s dead `?tab=family` link as part of this task's query-param
      plumbing**, since the fix is nearly free once `EmployeeDetailPage.tsx` reads `tab` at all — or
      keep it out of scope and file it separately?
