# Employee Detail — Audit Trail Tab: Period & Action Filters

**Source:** User, 2026-08-28: "add fitler (period (this month default), action (field change
default selected)) audit tab in employee detail." Related but separate from the sibling todo
`Employee_Audit_Trail_Tab_Card_To_Table_frontend.md` (card list → table) — that one is a pure
presentation change to the same tab; this one adds query filters.

**Status:** Done

---

## Ask

Add two filters to the Employee Detail → Audit Trail tab:
- **Period** — date-range filter on when the entry happened, **defaulting to "this month"**.
- **Action** — filter on the audit action type, **defaulting to "field change" selected**.

## Current state — confirmed by reading the code

- **No filters exist today.** `AuditTrailTab.tsx` calls `useEmployeeAuditLogQuery(employee.id)` with
  no params and renders whatever comes back, newest first.
- **Backend endpoint has no filter params either** — `GET /employees/:id/audit-log`
  (`api/v1/workforce/audit.go:5-9`, `EmployeeAuditLogReq`) is just `ListQuery` (page/page_size) + the
  employee `id`. The service (`audit_service.go:53-90`, `EmployeeAuditLog`) queries
  `employee_audit_log` scoped only to `employee_id`, ordered by `changed_at desc`.
- **A near-identical, already-filterable endpoint exists as the blueprint**: the *global* audit log,
  `GET /audit-log` (`audit.go:31-38`, `GlobalAuditLogReq`), already has exactly
  `Action string`, `FromDate string`, `ToDate string` query params, and
  `GlobalAuditLog` (`audit_service.go:93-140`) already applies them —
  `Where("action", req.Action)`, `Where("changed_at >= ?", req.FromDate)`,
  `Where("changed_at <= ?", req.ToDate)`, each gated by `if req.X != ""`. Adding the same three
  fields to `EmployeeAuditLogReq` and copying that filter-application block into `EmployeeAuditLog`
  is close to a direct port, not new logic.
- **Period-bucket UI convention already exists**, used by Transfer/Disciplinary boards' filter
  modals: a `PeriodBucket` type (`"ALL" | "this_month" | "last_month" | "last_15_days" | "custom"`,
  e.g. `TransferFilterModal.tsx:9`, `DisciplinaryFilterModal.tsx:11`) rendered as a `<select>`, with
  a local `periodToRange()` function per board (e.g. `DisciplinaryBoard.tsx:49`,
  `incidentPeriodToRange`) that turns the bucket into concrete `from`/`to` date strings sent to the
  API — no shared cross-board util exists, each board hand-rolls its own, so this tab should do the
  same rather than introduce a new shared abstraction. **Every existing board defaults this bucket to
  `"ALL"`** (`DisciplinaryBoard.tsx:92`) — defaulting to `"this_month"` here is a deliberate
  deviation from that convention, called out explicitly in the ask, not an oversight to "fix" back to
  `ALL`.
- **"Field change" cleanly maps to the existing `UPDATE` action code, system-wide** — this isn't
  ambiguous once traced through `internal/audit/audit.go`: `DiffAndLog` (used for every sub-resource
  diff — employee core fields, position/job history, family info, union info, payment/bank settings)
  hardcodes `consts.AuditActionUpdate` (`audit.go:143`), and every other direct single-field
  `LogFieldChange` call for an actual field edit (`bankaccount.go:112`, `paymentsetting.go:74`,
  `position_compensation_payment.go:105`, `effectivedating.go:199`) also passes
  `consts.AuditActionUpdate`. So `action = "UPDATE"` is *the* action code for "a field changed,"
  cleanly distinct from whole-record actions (`CREATE`, `TERMINATE`, `REINSTATE`, `ARCHIVE`,
  `RESTORE`), one-off named actions (`EMP_CODE_REGENERATE`, `PII_ERASURE`, `DOC_UPLOAD`,
  `PHOTO_UPLOAD`, `BIOMETRIC_ENROLL`, `BIOMETRIC_CONSENT_UPLOAD`, `BANK_ACCOUNT_UNMASK`,
  `RETENTION_PURGE`), and — importantly, per the earlier discussion this session — the read/access
  events (`PII_ACCESS` written on *every* employee profile view, `DOCUMENT_ACCESS`,
  `DISCIPLINARY_ACCESS`, `DATA_EXPORT`) that would otherwise flood the tab with "employee profile
  viewed" noise on every page load. Defaulting the Action filter to `UPDATE` is exactly what filters
  that access-log noise out by default while still leaving it reachable via "All actions."
- **i18n action labels are incomplete for a full Action dropdown.** `AuditTrailTab.tsx`'s
  `ACTION_KEYS` / `messages/en.json`'s `auditTrail.actions` currently only cover 9 of the 21 action
  constants in `internal/consts/audit.go`: missing `ARCHIVE`, `RESTORE`, `BIOMETRIC_ENROLL`,
  `DOC_UPLOAD`, `BANK_ACCOUNT_UNMASK`, `PII_ACCESS`, `DOCUMENT_ACCESS`, `DISCIPLINARY_ACCESS`,
  `BIOMETRIC_CONSENT_UPLOAD`, `DATA_EXPORT`, `RETENTION_PURGE`, `PHOTO_UPLOAD`. Today those fall
  back to `formatLabel(log.action)` (raw string, title-cased) for display, which is harmless for a
  badge but not acceptable as unlabeled options in an Action filter `<select>` — those 12 need
  EN/KM/ZH labels added (`[[i18n_system]]`) if the dropdown is going to list every action rather than
  just a curated subset.

## Recommended solution shape

1. **Backend**: add `Action`, `FromDate`, `ToDate` fields to `EmployeeAuditLogReq`
   (`api/v1/workforce/audit.go:5-9`), and port `GlobalAuditLog`'s filter-application block
   (`audit_service.go:105-115`) into `EmployeeAuditLog` (`audit_service.go:53-90`) ahead of the
   existing `Where("employee_id", req.ID)`.
2. **Frontend data layer**: extend `useEmployeeAuditLogQuery` (`hooks/useEmployeeSubResources.ts`)
   to accept `{ action?, fromDate?, toDate? }` and include them in the query key/params.
3. **Frontend UI** — two `<select>`s above the tab's list/table (inline, not a modal — this tab has
   no other filters and isn't a multi-filter board; a modal would be overkill for two fields, but
   worth confirming against how much horizontal room the table redesign leaves):
   - **Period**: `PeriodBucket` select cloned from the Transfer/Disciplinary convention, **local
     default state `"this_month"`** (not `"ALL"` like other boards), resolved via a local
     `auditPeriodToRange()` into `fromDate`/`toDate`.
   - **Action**: `<select>` of all `consts.Audit*` action values (needs the 12 missing i18n labels
     from above), **default selected value `"UPDATE"`**, with an "All actions" option to clear it.
4. Loading/empty states should account for "filters produced zero rows" reading distinctly from "this
   employee has no audit history at all" (e.g. an empty-state message that mentions the active
   filters), matching how other filtered boards handle the empty case.

## Open questions

- [x] Inline selects vs. a small filter modal — **inline selects** (confirmed).
- [x] Full Action dropdown (all 21 codes) vs. curated shorter list — **full list with i18n
      backfill** (confirmed).
- [x] Period upper bound — pass bucket/custom range through as date-only strings (same as other
      boards); backend treats YYYY-MM-DD `to_date` as inclusive end-of-day (`23:59:59`) so today's
      timestamped rows are not dropped by a midnight comparison.

## Done notes

- Backend: `EmployeeAuditLogReq` + `EmployeeAuditLog` filters; integration test
  `TestEmployeeAuditLogFilters`.
- Frontend: inline Period/Action filters on `AuditTrailTab`, defaults `this_month` / `UPDATE`,
  full 21-action i18n (EN/KM/ZH), filter-aware empty copy.
- Verified: `go build`/`go vet`, `TestEmployeeAuditLogFilters`, `tsc --noEmit`, live curl against
  `/employees/:id/audit-log?action=&from_date=&to_date=`. No browser automation tools available in
  this session — UI path not clicked end-to-end here.
