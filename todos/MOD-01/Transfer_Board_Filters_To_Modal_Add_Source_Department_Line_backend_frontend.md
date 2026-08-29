# Transfer Board — Filters Into a Modal (Match Disciplinary Pattern) + Add Source Dept/Line Filters

**Source:** User, 2026-08-28: "change filter of transfer to similar disciplinary filter and add
source department/production line." Task file only — no code changed yet. Two parts: (1) restyle
the Transfer Board's filter UI to match the just-shipped Disciplinary Board filter-modal pattern
(see [[Disciplinary_Board_Filters_To_Modal_Search_Stays_Inline_frontend]], now Done — search box
stays inline, everything else moves into a "Filters" modal), and (2) add new **source**
(department/production-line) filters, which don't exist on this board at all today — only
**target** department/line are filterable.

**Status:** Done.

---

## Ask

1. Rework `TransferBoard.tsx`'s toolbar to the same shape `DisciplinaryBoard.tsx` now has: search
   box stays inline next to a "Filters" trigger button (with active-count badge) + conditional
   "Reset Filters (n)" button; every other filter control moves into a new
   `TransferFilterModal.tsx`.
2. Add source department + source production-line filters (today the board can only filter by
   *target* department/line, even though "from" department/line data is already fetched and
   displayed per row — it's just not filterable).

## Current state — confirmed by reading the code

**Frontend — `frontend/src/components/workforce/transfers/TransferBoard.tsx`:** toolbar
(`:265-363`) is a single inline row, no modal, same shape Disciplinary had before its filter-modal
task: search input (`:267-279`, **stays inline per the ask**), target-department `<select>`
(`:281-296`), target-line `<select>` cascading off it (`:298-313`, disabled until a department is
picked), period bucket `<select>` (`:315-328`), conditional custom date-range pair (`:330-355`),
read-only date-range summary pill (`:357-362`). State is local `useState` (`:86-92`), no store —
same starting shape Disciplinary was in.

**No source (from) filters exist anywhere in the stack today — this is new, not just a UI move:**
- Row data already has `from_department`/`from_line` (`TransferBoard.tsx:407-412`, rendered in the
  "From" column) and the backend already computes them — `p.department_id AS from_department_id`,
  `p.line_id AS from_line_id` (`backend/internal/logic/workforce/transfer_board.go:41-42`), joined
  via `p`, the employee's immediately-prior `position_history` row (closed exactly one day before
  the transfer row's `valid_from`, per `ApplyPositionChange`'s effective-dating — see the comment
  at `transfer_board.go:26-31`). **But `applyTransferBoardFilters` (`transfer_board.go:48-77`) has
  no `WHERE` clause on `p.department_id`/`p.line_id`** — only `t.department_id`/`t.line_id` (the
  target side, `:56-61`) are filterable. Adding source filters is a straightforward addition to an
  already-joined column, not a new join.
- `transferBoardFilters` struct (`transfer_board.go:17-24`) needs two new fields (e.g.
  `FromDepartmentID`, `FromLineID`) plus their `WHERE p.department_id = ?` / `WHERE p.line_id = ?`
  branches.
- `TransferListReq`/`TransferExportReq`/`TransferReportReq`
  (`backend/api/v1/workforce/transfers.go:7-14, 40-50, 61-69`) each need matching new query/body
  fields, and all **three** call sites that build a `transferBoardFilters{}` literal from request
  fields need the new fields wired through: `TransferList` (`transfer_board.go:129-190`, the
  `filters := transferBoardFilters{...}` at `:142-148`), `TransferExport`
  (`backend/internal/logic/workforce/transfer_board_export.go:20-32`), and `TransferReport`
  (same file, further down — not yet read but follows the identical pattern as Export per the
  file's own framing comment at `transfer_board.go:13-16` that list/export/report must all read the
  same filter set).
- Export's column list (`transfer_board_export.go:67-74`) already has `from_department`/`from_line`
  columns — no export-side change needed beyond the filter itself.

**Frontend source-line cascade:** mirror the existing target-line cascade
(`TransferBoard.tsx:110-115`, a `useQuery` keyed on `targetDepartmentId` calling
`fetchProductionLines(undefined, targetDepartmentId)`) — a second independent `useQuery` keyed on
the new `sourceDepartmentId`, calling the same `fetchProductionLines` helper. Two independent
cascades (source dept → source lines, target dept → target lines), not shared state.

**Disciplinary's filter-modal pattern to copy (now built, in
`frontend/src/components/workforce/disciplinary/`):**
- `DisciplinaryFilterModal.tsx` — **props-driven**, not store-driven: `{ isOpen, onClose, filters,
  onChange, onReset, ...lookup data }`. A single `filters` object + a `Partial<...>`-patch
  `onChange` callback, not one setter per field passed down. Modal chrome: backdrop `fixed inset-0
  z-50 ... bg-black/65 backdrop-blur-xs`, box `w-[95vw] sm:w-[500px] max-h-[90vh] flex flex-col
  overflow-hidden`, header (icon + "Filters" title + X), scrollable body `flex-1 overflow-y-auto
  p-5 space-y-4` with one labeled `<select>`/date-range block per filter, footer with "Reset all"
  (left) vs. Cancel/"Apply Filters" (right — Apply just closes the modal, filters already apply
  live per keystroke since they're bound straight to the parent's state). Uses
  `useScrollLock(isOpen)`.
- `DisciplinaryBoard.tsx` owns all filter `useState` + a `handleFilterChange(patch)` dispatcher
  (`:182-193`) that fans a patch out to the right setters and resets `page` to 1, plus
  `handleResetFilters` (`:195-206`) and an `activeFiltersCount` memo (`:173-180`, one point per
  non-default field). Toolbar renders just the search input, the "Filters" button with badge
  (`:337-355`), the conditional "Reset Filters (n)" button (`:357-366`), and the read-only date
  pill (`:368-373`) — everything else moved into `<DisciplinaryFilterModal ... />` mounted once
  near the bottom of the JSX (`:562-583`).

## Recommended solution shape

### Backend
1. Add `FromDepartmentID`, `FromLineID` to `transferBoardFilters`
   (`backend/internal/logic/workforce/transfer_board.go:17-24`) and corresponding `WHERE
   p.department_id = ?` / `WHERE p.line_id = ?` branches in `applyTransferBoardFilters`
   (`:56-61`-adjacent), same shape as the existing target-side branches.
2. Add matching `from_department_id`/`from_line_id` query fields to `TransferListReq`
   (`transfers.go:7-14`) and body fields to `TransferExportReq`/`TransferReportReq`
   (`:40-50`, `:61-69`).
3. Wire the new fields into the three `transferBoardFilters{}` literals: `TransferList`
   (`transfer_board.go:142-148`), `TransferExport` (`transfer_board_export.go:25-32`), and
   `TransferReport` (same file — confirm its literal during implementation, not yet read here).

### Frontend
1. New `frontend/src/components/workforce/transfers/TransferFilterModal.tsx`, structurally cloned
   from `DisciplinaryFilterModal.tsx`: props `{ isOpen, onClose, filters, onChange, onReset,
   flatDepts, sourceLines, sourceLinesLoading, targetLines, targetLinesLoading }`. Fields: source
   department, source line (cascading), target department, target line (cascading), period bucket
   + custom range.
2. In `TransferBoard.tsx`: add `sourceDepartmentId`/`sourceLineId` state + their `useQuery` line
   cascade (mirroring `:110-115`), a `handleFilterChange`/`handleResetFilters`/`activeFiltersCount`
   trio mirroring Disciplinary's, replace the inline toolbar row with search input + Filters
   button + badge + conditional reset button + date pill, and mount
   `<TransferFilterModal ... />`.
3. Extend `filterPayload` (`TransferBoard.tsx:122-130`) with `from_department_id`/`from_line_id`
   alongside the existing `target_department_id`/`target_line_id`, and thread the same two new
   params through `useExportTransfersMutation`/`useReportTransfersMutation`'s call sites
   (`frontend/src/hooks/useTransfers.ts` — not yet read, confirm its request-building shape during
   implementation, but it should mirror however `target_department_id`/`target_line_id` are already
   passed through today).

## Open questions

- [ ] Field naming: `from_department_id`/`from_line_id` (matches the existing `FromDepartment`/
      `FromLine` response fields) vs. `source_department_id`/`source_line_id` (matches the user's
      wording, "source department/production line"). Recommend `from_*` for consistency with the
      already-shipped response field names on the same endpoint — flag if the user has a preference.
- [ ] Should source-line filtering require a source department to be picked first (same
      cascade-gating UX as target line today), or should it be independently selectable? Recommend
      mirroring the existing target-side cascade-gating for consistency.
- [ ] `TransferBoard.tsx`'s date-range summary pill and its Export/Report modals were intentionally
      left as-is above (out of scope) — confirm that's correct, since the ask only named "filter"
      changes, not the Export/Report dialogs' own UI.
