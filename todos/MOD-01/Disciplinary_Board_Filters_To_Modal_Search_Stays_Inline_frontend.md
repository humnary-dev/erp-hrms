# Disciplinary Board — Move Filters Into a Filter Modal, Keep Search Box Inline

**Source:** User, 2026-08-28: "move all of filter of disciplinary records to filter modal exception
search box" — i.e. move every filter control on the Disciplinary Board into a modal, **except** the
free-text search box, which stays inline in the toolbar. Task file only — no code changed yet.

**Status:** Done.

---

## Ask

`DisciplinaryBoard.tsx`'s toolbar currently crams 7 filter controls into one wrapping row next to
the search input. Move all of them into a "Filters" modal (opened via a button, same UX as the
Employee Registry's existing pattern), leaving only the search box + the "Filters" trigger button
(with an active-count badge) inline in the toolbar.

## Current state — confirmed by reading the code

**`frontend/src/components/workforce/disciplinary/DisciplinaryBoard.tsx`** — everything lives in
local `useState`, no store. The toolbar row (`:294-457`) currently renders, in order:
1. Search input (`:296-308`) — free text, placeholder "Search name, employee ID, reference,
   violation..." — **this is the one control that should stay inline**, per the ask.
2. Department `<select>` (`:310-325`), cascading to...
3. Line `<select>` (`:327-342`), disabled until a department is picked.
4. Position `<select>` (`:344-359`).
5. Record type `<select>` (`:361-375`) — `RECORD_TYPE_OPTIONS` (`:35-41`).
6. Severity `<select>` (`:377-391`) — `SEVERITY_OPTIONS` (`:43`).
7. Status `<select>` (`:393-407`) — `STATUS_OPTIONS` (`:45`).
8. Period bucket `<select>` (`:409-422`) — `ALL`/`this_month`/`last_month`/`last_15_days`/`custom`.
9. Conditional custom date-range pair (`:424-449`), shown only when period = `custom`.
10. A read-only date-range summary pill (`:451-456`) — derived display, not an input; can stay
    inline regardless of where the controls that drive it live, or move with the period control —
    implementation's call, cosmetic either way.

All of these feed a single `filterPayload` memo (`:147-159`) already, so no data-flow change is
needed — this is purely a UI relocation, moving the *controls* into a modal while they keep writing
to the exact same `useState` values already in the component.

**There's an existing sibling pattern for this — but it's tied to the wrong store, so copy the
shape, don't import the component.** `frontend/src/components/workforce/modals/
AdvancedFilterModal.tsx` is the Employee Registry's "Filters" modal, opened from
`RegistryToolbar.tsx` (`:112-131` for the trigger button + badge, `:64-73` for the active-count
calc, `:77-87` for reset-all). Its shape worth copying:
- Backdrop `fixed inset-0 z-50 ... bg-black/65 backdrop-blur-xs`, box `w-[95vw] sm:w-[500px]
  max-h-[90vh] flex flex-col overflow-hidden` — a **compact, content-sized modal**, not the 70/80
  standard from [[modal_size_convention]] (that standard is for add/edit forms and detail views;
  the existing filter-modal precedent already deviates for this same "small filter panel" case, so
  follow the precedent, not the general rule).
- Header: icon + "Advanced Filters" title + close X.
- Scrollable body: `flex-1 overflow-y-auto p-5 space-y-4`, one labeled block per filter.
- Footer: "Reset all" (left) vs. Cancel/Apply Filters (right), banded background.
- `useScrollLock(isOpen)` from `@/hooks/useScrollLock` while open.
- Trigger button in the toolbar shows an active-filter-count badge (`advancedFiltersCount` in
  `RegistryToolbar.tsx:65-73`) and gets an accent style when count > 0, matching a "Reset Filters
  (n)" button next to it.

**Why not reuse `AdvancedFilterModal` directly:** it reads/writes `useWorkforceStore` (the global
Employee Registry store), not this board's local `useState`. That's the same "wrong fit, hard-wired
to the global store" conclusion already reached for `DepartmentLineTreeview` in
[[Disciplinary_Board_Period_Department_Line_Position_Filters_Report_Export_backend_frontend]] and
in the Transfer Board's todo — a **new, board-scoped** modal component is the right shape, not a
prop-drilled reuse of the registry one.

The original micro-spec for `AdvancedFilterModal.tsx` itself —
`todos/MOD-01/micro/EL-FE-02_AdvancedFilterModal.md` (paired with
`EL-FE-01_Store_Advanced_Filters.md` for its store slice) — is a useful template for writing an
equivalent spec doc if this task gets split into micro-tasks during implementation.

**No other board has its own filter modal yet** (`grep -rl "FilterModal\|isFilterOpen"
frontend/src/components/workforce` outside the registry's own files returns nothing) — Termination,
Position & Compensation, Transfer, and Union Management boards all still use the same
inline-row-of-selects pattern this board currently has. This task only touches the Disciplinary
Board per the ask, but the resulting component should be written generically enough (or at least
consistently enough) that it's the template the other four boards get migrated to later, rather
than a one-off.

## Recommended solution shape

1. New `frontend/src/components/workforce/disciplinary/DisciplinaryFilterModal.tsx` (or under
   `modals/`) — props-driven (not store-driven): takes the current filter values + setters (or a
   single `filters`/`onChange` object) from `DisciplinaryBoard.tsx`, plus `isOpen`/`onClose`.
   Contains: department, line, position, record type, severity, status, period bucket + custom
   range. Structurally mirrors `AdvancedFilterModal.tsx` (header/scrollable body/footer, compact
   `w-[95vw] sm:w-[500px]` sizing, `useScrollLock`), swapping its store reads for props.
2. In `DisciplinaryBoard.tsx`, replace the toolbar row (`:294-457`) with: the search input (kept as
   today), a "Filters" trigger button with an active-count badge (count = number of non-default
   values among the 7 relocated filters, mirroring `RegistryToolbar.tsx:65-73`'s calc), and a
   "Reset Filters (n)" button when count > 0 (mirroring `:133-141`). Render
   `<DisciplinaryFilterModal isOpen={...} onClose={...} .../>` alongside.
3. Keep `filterPayload` (`:147-159`), `periodRange`/`dateRangeSummary` memoization, and the
   `boardQuery`/export/report wiring exactly as-is — none of that depends on where the controls
   physically render.
4. Decide, and note in the modal, what "Apply" does versus live-updating: `AdvancedFilterModal`'s
   "Apply Filters" button only closes the modal (filters already apply live as each control
   changes, since they're bound straight to the store) — match that behavior so Apply is just a
   close action, not a second commit step, keeping this consistent with the existing precedent and
   avoiding a stale-until-Apply surprise.

## Open questions

- [ ] Should the read-only date-range summary pill (`:451-456`) move into the modal (next to the
      period control) or stay inline in the toolbar next to the search box as a persistent "here's
      what's filtered" indicator? Leaning toward keeping it inline — it's informational, not a
      control, and matches the ask's "search box stays" spirit of keeping some at-a-glance context
      outside the modal. Confirm with the user during implementation if it's not obvious.
- [ ] Exact active-filter-count definition — does the period bucket count as "active" only when not
      `ALL`, and does a custom range with only one of from/to filled count? Mirror the simplest rule
      from `RegistryToolbar.tsx` (`!== "ALL"`) unless there's a reason to special-case it.
- [ ] Whether to build `DisciplinaryFilterModal` as a one-off now or as a small reusable
      `BoardFilterModal` shell (header/body/footer chrome) that the other four boards' future
      migrations could wrap — flagged since the "not a one-off" note above matters for how much
      abstraction is worth building on this first pass versus deferring to when a second board
      actually migrates.
