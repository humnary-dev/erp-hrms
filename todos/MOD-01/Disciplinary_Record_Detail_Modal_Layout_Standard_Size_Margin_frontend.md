# Disciplinary Record Detail Modal — Align Size, Margin, and Footer Layout with Standard Modal Pattern

**Source:** User, 2026-08-24: "task to modify layout of disciplinary record detail, size of modal
should follow our standard setting, margin follow our standard, which you study our other modal."

**Status:** Done — implemented and verified 2026-08-24. `DisciplinaryRecordDetailModal.tsx` now
uses `icon`/`subtitle` on `Modal`, actions moved into the `footer` prop with the standard button
classes (`themeConfig.bgButton` for primary, `bg-slate-200 dark:bg-slate-800` for Cancel), and the
body rewrapped at `p-5 space-y-4`. `tsc --noEmit` is clean.

Size resolved per user direction (2026-08-24): `size="fit"` is reserved for add/edit modals only;
this modal (detail view + evidence list, not a create/edit form) uses `size="standard"` (the 65vw ×
80vh fixed list/detail box) instead — this is now the app's first real usage of `"standard"`,
settling the open question below in that section. Items 2 and 3 under Open Questions (bundling
`TransferModal.tsx`/`EmployeePreviewModal.tsx`, and whether to also standardize icon/subtitle
elsewhere) are still open if wanted as follow-up.

---

## Ask

`DisciplinaryRecordDetailModal.tsx`'s size and internal spacing don't match how the rest of the
app builds modals. Study the established pattern from other modals in this codebase and bring this
one in line.

## Current state — confirmed by reading every real usage of the shared `Modal` component, not guessing

- **Only 7 files in the entire frontend use the shared `Modal` component**
  (`src/components/ui/Modal.tsx`) at all — most modals in this codebase are still hand-rolled
  (`TerminateModal.tsx`, `ReinstateModal.tsx`, `PiiErasureModal.tsx`, the inline "Issue
  Disciplinary Notice" modal in `DisciplinaryRecordsTab.tsx`, `CompensationHistoryTab.tsx`'s
  change modal, etc. all build their own `fixed inset-0` markup with no shared component). Of the
  7 that do use `Modal`, **4 are pre-existing, independent of this session's work** —
  `DepartmentFormModal.tsx`, `ContractFormModal.tsx`, `ProductionLineFormModal.tsx`,
  `CoreEntityFormModal.tsx` (all `src/components/admin/`) — and **all 4 agree on the exact same
  pattern**:
  - `size="fit"` — every single one. Nobody uses `"standard"`, `"large"`, or `"fullscreen"`
    anywhere in the app; those are unused options in `Modal.tsx`'s own switch statement with zero
    real precedent.
  - Body content wrapped in `<form className="p-5 space-y-4">` — **`p-5`** (1.25rem/20px) outer
    padding, **`space-y-4`** (1rem/16px) vertical rhythm between sections.
  - Actions (Cancel + primary submit) passed through the `footer` prop — rendered in `Modal`'s own
    banded, bordered footer (`border-t`, sticky below the scrollable body), never inline as part of
    the scrolling content.
  - `title` + `subtitle` + `icon` all passed as `Modal` props (its own header band renders them),
    not hand-built inside the body.
  - Consistent button classes: Cancel = `px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800
    text-slate-700 dark:text-slate-300 font-semibold text-xs`; primary = `px-4 py-1.5 rounded-lg
    font-semibold text-xs text-white ${themeConfig.bgButton} hover:opacity-90 disabled:opacity-50
    ... shadow-xs`, with a `Loader2`-spinner-when-pending + icon pattern.
- **`DisciplinaryRecordDetailModal.tsx` (the other 3 usages — this file plus this session's own
  `TransferModal.tsx`/`EmployeePreviewModal.tsx`) don't follow any of this:**
  - `size="large"` (85vw × 88vh) — this was a guess made while fixing an earlier `size="lg"` typo
    (an invalid value), not a deliberate match to any existing modal. There is no precedent for
    `"large"` anywhere else in the app; `"fit"` is the only size real form/detail modals use.
  - Body wrapped in `<div className="space-y-6 p-1">` — **`p-1`** is 4px, roughly a fifth of the
    established `p-5` standard. (Note: `TransferModal.tsx` and `EmployeePreviewModal.tsx` have the
    same `p-1` gap from the standard — same root cause, not fixed as part of this task unless
    asked, but worth knowing it's not disciplinary-modal-specific.)
  - Action buttons (Cancel / Approve Notice / Resolve & Close) are rendered inline at the bottom of
    the scrollable body (`<div className="pt-6 flex justify-end gap-3 border-t ...">` as the last
    child of the content, not passed via `footer`) — so on a long record (lots of scans, long
    description) the actions scroll out of view instead of staying pinned, which is the entire
    reason `Modal` offers a separate `footer` band.
  - Buttons use ad hoc one-off classes (`text-sm`, hardcoded `bg-amber-500`/`bg-emerald-600`)
    instead of the established `text-xs` + `themeConfig.bgButton` pattern.
  - Only `title` is passed to `Modal` — no `subtitle`/`icon`, unlike all 4 precedent modals.

## Recommended approach (not yet built)

1. Change `size="large"` → `size="fit"` on `DisciplinaryRecordDetailModal`'s `<Modal>` call,
   matching the only real precedent in the codebase. Flag if `"fit"`'s cap (`sm:max-w-2xl
   max-h-[90vh]`) feels cramped once tried against this modal's richer content (info grid +
   evidence grid + upload sub-form) — see Open Questions.
2. Move the Cancel / Approve Notice / Resolve & Close buttons out of the scrollable body and into
   the `footer` prop, restyled to match the established Cancel/primary button classes
   (`themeConfig.bgButton` for the primary actions, `bg-slate-200 dark:bg-slate-800` for Cancel).
3. Rewrap the body content at `p-5 space-y-4`\-ish spacing instead of `p-1`/`space-y-6`, matching
   the `DepartmentFormModal`/`ContractFormModal` convention.
4. Optionally add an `icon` + `subtitle` to the `Modal` header call, matching the other 4 usages
   (e.g. an icon reflecting record severity/type, subtitle summarizing the reference no.).

## Open questions

- [x] Resolved: `"fit"` is for add/edit modals only; this modal uses `size="standard"` (first real
      usage of that size in the app) since it's a detail/list view, not a create/edit form.
- [ ] Should this same size/margin/footer cleanup also be applied to `TransferModal.tsx` and
      `EmployeePreviewModal.tsx` (same `p-1` gap, same session) — bundled into this task, or a
      separate one? Not done here since only the disciplinary modal was asked about.
- [ ] Any objection to also standardizing button classes/icon+subtitle usage, or is the ask
      strictly scoped to size + margin (leave button styling as-is)?
