# Modal Standard Size (70% × 80%) + Background Scroll Lock

**Source:** User, 2026-08-23: "every modal windows size {width:70%, height:80%} except
question/warning modal to avoid flicker scroll backscreen restrict no matter data of content in
modal bigger, scroll only see activate modal."

**Status:** [x] Complete

---

## Ask

Every modal should be a fixed `width: 70%, height: 80%` of the viewport — regardless of how much
content it holds — with only the modal's own body scrolling internally. The page/backdrop behind
an open modal should never scroll. Small question/warning (confirm-style) dialogs are excluded and
keep their current compact, content-sized behavior.

## Current state — confirmed by actually reading the code, not guessing

**37 files** render a `fixed inset-0` modal overlay (`grep -rl "fixed inset-0" src/components`).
No shared modal wrapper component exists — every one hand-rolls its own backdrop + box. That's
produced at least four different, inconsistent sizing/scrolling conventions:

1. **No outer height cap, inner content div scrolls** — `CoreEntityFormModal.tsx`,
   `ContractFormModal.tsx`: the box itself has no height limit; a `max-h-[50vh]`/`max-h-[60vh]
   overflow-y-auto` div wraps just the form fields. Header/footer sit outside that div, so on a
   short viewport the *total* box (header + capped body + footer) can still exceed the viewport —
   and the backdrop (`fixed inset-0 ... flex items-center justify-center p-4`) has no
   `overflow-y-auto` of its own, so the overflow has nowhere to go.
2. **Fixed height, proper internal-only scroll** — `MasterDataManagementModal.tsx`
   (`h-[85vh]` + `flex flex-col` + inner `flex-1 overflow-y-auto`), `PdfViewerModal.tsx` (same
   shape). **This is the correct pattern** — the one to generalize.
3. **`max-h-[85vh]`/`max-h-[90vh]` on the whole box, whole box scrolls** —
   `AddEmployeeWizard.tsx`, `BulkImportWizard.tsx`: header and footer scroll away with the body
   instead of staying pinned, and the box still just sizes to content up to that cap rather than
   being a fixed 70/80 size.
4. **No height constraint at all, relies on being small** — `ConfirmDialog.tsx`,
   `DependencyBlockedModal.tsx`, and the same shape in `TerminateModal.tsx`/`ReinstateModal.tsx`/
   `PiiErasureModal.tsx` (all `max-w-md`, no height cap). **These are the "question/warning" style
   this task should exclude** — see Open Questions for the exact boundary.

**The "flicker scroll backscreen" itself has a single root cause, confirmed by grep:** nothing in
this codebase ever locks background scroll. `grep -rn "body.style.overflow" src` returns nothing —
no modal, anywhere, prevents the page behind the backdrop from scrolling. Combined with pattern #1
above (overflow with nowhere to go), this is exactly what produces the reported flicker: the mouse
wheel scrolls the real page underneath a backdrop that was never told to hold still.

## Recommended approach (not yet built)

- Build **one shared `components/ui/Modal.tsx`** wrapper — backdrop + a `w-[70vw] h-[80vh]` box,
  `flex flex-col` with header/body(`flex-1 overflow-y-auto`)/footer slots, generalizing pattern #2
  above (already proven correct in `MasterDataManagementModal.tsx`/`PdfViewerModal.tsx`). Every
  non-warning modal migrates its content into this wrapper instead of hand-rolling its own box.
- Add background scroll lock **once, in the shared component** — a small effect that sets
  `document.body.style.overflow = "hidden"` while the modal is mounted and restores it on unmount
  (careful with multiple modals ever being open at once, if that's possible anywhere — needs a
  ref-count, not a flat set/clear, if so).
- Given the scope (37 files), sequence this the same way as the last two frontend tasks this
  session: pilot the shared component on 2-3 modals first (e.g. `CoreEntityFormModal.tsx`, the
  worst offender for pattern #1), verify against real content, then sweep the rest.
- Leave `ConfirmDialog.tsx`, `DependencyBlockedModal.tsx`, and the Terminate/Reinstate/PiiErasure
  trio alone — they're already correctly small and content-sized.

## Open questions

- [ ] Exact "question/warning" boundary: the ask names that category by feel, not a file list.
      `ConfirmDialog`/`DependencyBlockedModal` are unambiguous. Do `TerminateModal`/
      `ReinstateModal`/`PiiErasureModal` (same small `max-w-md` shape, but a reason-code field, not
      just a yes/no prompt) count as "warning" too, or should they move to the new 70%/80% standard?
- [ ] `70%`/`80%` of the viewport (`vw`/`vh`) works on desktop; on a phone-width viewport 70vw is
      cramped for a form with several fields. Full-screen (or near-full) below some breakpoint, or
      keep 70/80 literally at every size?
- [ ] Scroll-lock ref-counting: can two modals ever be open at once in this app (e.g. a confirm
      dialog launched from inside a form modal)? If yes, a flat "set on open / clear on close" lock
      will unlock the background too early when the outer modal is still open.
