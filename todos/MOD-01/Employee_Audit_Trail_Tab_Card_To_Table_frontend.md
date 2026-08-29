# Employee Detail — Audit Trail Tab: Card List → Table

**Source:** User, 2026-08-28: "change employee detail audit tab to table. More card look very
messy." Task file only, per the standing task-creation convention — no code changed yet.

**Status:** Done

---

## Ask

The Audit Trail tab on the Employee Detail page currently renders each audit entry as a stacked
card. With more entries the card list reads as messy/noisy. Replace it with a table, consistent
with how every other board in the app (Disciplinary, Transfer, Termination, Position &
Compensation, Employee Union, Employee Documents) already presents list data.

## Current state — confirmed by reading the code

- `frontend/src/components/workforce/tabs/AuditTrailTab.tsx` (139 lines) renders
  `useEmployeeAuditLogQuery(employee.id)` results via `AuditEntryCard` (lines 31–90) — one bordered
  card per log entry, stacked with `space-y-3` (line 114).
- Each card currently shows, in a monospace/compact style:
  - Timestamp + IP address (top row)
  - "Latest change" badge (`Sparkles` icon) on the first/most-recent entry only
  - Action badge (from `ACTION_KEYS`: CREATE, UPDATE, EMP_CODE_REGENERATE,
    DISCIPLINARY_RECORD_CREATE/UPDATE, DISCIPLINARY_SCAN_UPLOAD, TERMINATE, REINSTATE, PII_ERASURE)
    + changed field name
  - Old value → new value diff block (red `-old` / blue `+new` lines), with PII fields
    (`PII_FIELDS`: national_id, mobile_primary/secondary, emergency_contact_mobile, address_line1/2)
    shown as `[REDACTED]` + an amber `ShieldAlert` warning
  - Actor ("changed by")
- No pagination, filtering, or sorting currently exists on this tab — it just renders whatever
  `useEmployeeAuditLogQuery` returns, in the order the API gives it (index 0 = latest).
- **Table convention already established six times over** (see e.g.
  `DisciplinaryBoard.tsx:383-449`): plain `<table>` in a `rounded-lg border overflow-x-auto`
  wrapper, `<thead>` with `bg-slate-50 dark:bg-slate-950/80 uppercase text-[10px]` header row,
  `<tbody>` rows with `divide-y` + hover highlight, loading/empty states as a single `colSpan` row.
  No shared reusable `<Table>` component exists — each board hand-rolls its own markup following
  this same pattern, so this tab should follow suit rather than invent a new convention or add an
  abstraction.

## Recommended solution shape

Convert `AuditTrailTab.tsx` from the card-list layout to a table, following the established
board-table convention:

1. **Columns** — map the card's fields to columns, roughly:
   `Timestamp | Action | Field | Change (old → new) | Actor | IP`
   - Keep the diff old→new rendering, just condensed to fit a table cell (e.g. stacked two lines or
     `old → new` inline with strike/color still distinguishing removed vs added) — this is the
     highest-value part of the current card and shouldn't be lost.
   - Keep PII redaction (`PII_FIELDS` check) and the amber warning indicator, likely as a small icon
     in the Change cell rather than a full row-width banner.
2. **Latest-entry highlight** — the current blue-tinted "Latest change" card treatment should become
   a row-level highlight (e.g. tinted row background or a small badge in the first column) rather
   than disappearing — it's a meaningful signal, not just decoration.
3. **Loading / error / empty states** — reuse the existing `isLoading`/`isError`/`logs.length === 0`
   branches (lines 115–124), just re-rendered as single `colSpan` table rows per the board
   convention instead of centered blocks outside a table.
4. **Header block stays** — the icon + title + subtitle header (lines 104–112) is unrelated to the
   messiness complaint and should be kept as-is above the table.
5. No backend changes — `useEmployeeAuditLogQuery` / `AuditLogRecord` shape is unaffected; this is a
   pure presentation change in one file.

## Open questions

- [ ] Exact column set / order — the recommendation above is a reasonable default, but worth
      confirming before implementation (e.g. should IP address get its own column or move to a
      hover title/tooltip to save width, since it's low-signal for most users?).
- [ ] Should long old/new values truncate with a `title` tooltip (like `DisciplinaryBoard`'s
      `violation_summary` column) rather than wrapping, to keep row height consistent?
- [ ] Any value in adding pagination/row limit now that entries are denser per row, or leave that
      out of scope for this pass since the current version has none either?
