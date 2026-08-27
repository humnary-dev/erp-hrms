# Esc Key: Don't Close Modal

**Source:** User, 2026-08-25: "create task Esc Key, don't close modal." Task file only — no code
changed yet.

**Status:** Reviewed 2026-08-25 — implementation verified correct for the 4 files it covers, but
**incomplete relative to its own "blanket" scope**: a 5th independent modal-style overlay still
closes on Escape (see Review finding below). Not moved to MOD-01 pending a decision on that gap.

---

## Ask

Pressing the `Escape` key while a modal is open should no longer close the modal.

## Decision

Blanket removal across all modals (decided by user, 2026-08-25): Escape never closes any modal.
Close button tooltips updated to drop the `(Esc)` hint so the UI doesn't advertise a dead shortcut.

## Implementation

Removed the Escape `keydown` listener (and its now-unused `useEffect` import) from all four
modals that had one:

- `frontend/src/components/ui/Modal.tsx` — shared component; affects the 9 importers. Also changed
  the header close-button `title` from `"Close (Esc)"` → `"Close"`.
- `frontend/src/components/ui/PdfViewerModal.tsx` — own handler; close-button `title`
  `"Close preview (Esc)"` → `"Close preview"`.
- `frontend/src/components/workforce/ExportEmployeesModal.tsx` — own handler.
- `frontend/src/components/admin/NewTemplateModal.tsx` — own handler; the `resetForm()` it called
  on Escape is still wired to the close button and Cancel button, so form reset on close is
  unchanged.

Backdrop-click-to-close (`closeOnBackdrop`, default `false`) is untouched. Verified:
`tsc --noEmit` clean; `eslint` clean on the four files (one pre-existing unrelated
`AlertCircle`-unused warning in `ExportEmployeesModal.tsx` left as-is).

## Investigation — confirmed by reading the code

- **The shared `Modal` component closes unconditionally on Escape.**
  `frontend/src/components/ui/Modal.tsx:46-55` — a `window` `keydown` listener fires whenever
  `isOpen` is true, calling `onClose()` on `e.key === "Escape"`, with no prop to opt out. The
  header's close button even advertises this via its `title="Close (Esc)"` at line 126.
- **No `closeOnEsc`-style prop exists today** — `ModalProps` (lines 8-23) only has
  `closeOnBackdrop` (default `false`) to gate the backdrop-click-to-close behavior; there is no
  equivalent switch for the Escape key.
- **Three other modals reimplement their own independent Escape handler** rather than going through
  the shared component, so a fix to `Modal.tsx` alone won't cover them:
  - `frontend/src/components/ui/PdfViewerModal.tsx:52`
  - `frontend/src/components/workforce/ExportEmployeesModal.tsx:40`
  - `frontend/src/components/admin/NewTemplateModal.tsx:187-191` (also resets form state on close)
- **Blast radius:** 9 files import the shared `Modal` component
  (`frontend/src/components/**`), so removing Escape-to-close globally affects every modal built on
  it — including add/edit forms, detail views, and confirmation-style modals alike.

## Review — verified 2026-08-25 (fresh pass, not by the implementer)

**The 4 claimed file changes are all accurate.** Read each file directly against every specific
claim in Implementation above:
- `Modal.tsx` — no Escape listener, no `useEffect` import at all, header close button
  `title="Close"` (not `"Close (Esc)"`), `closeOnBackdrop` untouched (still defaults `false`). ✓
- `PdfViewerModal.tsx` — no Escape listener, close button `title="Close preview"`. ✓
- `ExportEmployeesModal.tsx` — no Escape listener; close button uses `aria-label="Close modal"`
  (no stale tooltip). ✓
- `NewTemplateModal.tsx` — no Escape listener; `resetForm()` confirmed still wired to both the
  header close button (`onClick`) and the footer Cancel button. ✓
- `npx tsc --noEmit` clean. `npx eslint` on all 4 files → exactly the one pre-existing
  `AlertCircle`-unused warning in `ExportEmployeesModal.tsx` the doc already called out, nothing new.

**Gap found: the "blanket... Escape never closes any modal" scope isn't actually blanket.**
`grep -rn "Escape" src` turned up 3 more hits beyond the 4 files fixed:
- `SearchableSelect.tsx` and `GlobalSearch.tsx` — both close a dropdown/results **listbox** on
  Escape (standard combobox behavior), not a modal dialog. Correctly out of scope, not a gap.
- **`frontend/src/components/workforce/DuplicateQueueScreen.tsx:22-29`** — this one *is* a modal:
  same `fixed inset-0 z-50 ... bg-black/70 backdrop-blur-xs flex items-center justify-center`
  full-screen overlay shape as the three "own handler" modals that were fixed, gated by
  `isDuplicateQueueOpen`/`setDuplicateQueueOpen` (Zustand store) rather than the shared `Modal`
  component — which is presumably why the original "Blast radius" investigation (grep'ing for
  `Modal` importers) missed it. It still has its own
  `window.addEventListener("keydown", ...)` → `if (e.key === "Escape") setDuplicateQueueOpen(false)`,
  untouched. It also carries a per-row notes `<textarea>` (`notesById` state) — the same
  accidental-data-loss shape that motivated this task in the first place.

Not fixing this myself — it's a real code change (removing a `useEffect` + its Escape handler),
which is implementation, not review, and the task's own lifecycle keeps those separate. Flagging it
back rather than either silently closing the task as blanket-complete or unilaterally patching it.

## Open questions — need a decision before implementation

- **Scope: remove Escape-to-close everywhere, or just for specific modals?** A blanket removal is a
  bigger UX change than it sounds — Escape-to-close is a near-universal web convention, and the
  close button's own tooltip currently promises it. If the real concern is losing unsaved
  form-entry data to an accidental Escape press, the narrower fix is to keep Escape-to-close for
  read-only/detail modals (`size="standard"`, per [[modal_size_convention]]) but disable it for
  `size="fit"` add/edit forms, or to prompt for confirmation on Escape when the form is dirty rather
  than removing the behavior outright.
- **If scoped rather than blanket**, does that mean adding a `closeOnEsc?: boolean` prop
  (mirroring the existing `closeOnBackdrop` prop, default `true` to preserve current behavior,
  set `false` per call site) to the shared `Modal`, plus matching changes to the three modals that
  don't use the shared component?
- **Should the close button's `title="Close (Esc)"` tooltip be updated** wherever Escape-to-close is
  turned off, so the UI doesn't keep advertising a shortcut that no longer works?
