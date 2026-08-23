# Embedded In-App PDF Viewer

**Source:** User, 2026-08-23: reported that clicking "Print" in Employee > Contract History opens
the generated PDF directly in a new Chrome tab (the browser's own PDF viewer). Confirmed this is
the current, deliberate design (see "Current state" below), not a bug — user then asked for an
embedded in-app viewer instead, as a new task.

**Status:** Complete — implemented and verified in `PdfViewerModal.tsx`, `ContractHistoryTab.tsx`, `TemplateManagementPage.tsx`, and `DocumentVaultTab.tsx`.

---

## Ask

Replace "open the PDF in a new browser tab" with an embedded in-app PDF viewer (preview
modal/panel) for the app's PDF-producing flows.

## Current state — every `window.open`-to-PDF call site

Only two files do this today, three call sites total:

1. **`components/workforce/tabs/ContractHistoryTab.tsx`'s `handlePrint`** (line ~25) — Contract
   History's Print/Reprint buttons. Generates/merges the contract PDF server-side
   (`GET /employees/:id/contracts/:contractId/print`), then navigates an already-open blank tab to
   the presigned URL. **This is the flow the user actually hit.**
2. **`components/admin/TemplateManagementPage.tsx`'s `handleDownloadPdf`** (line ~170) — the
   Templates page's "Download PDF" icon (converted template PDF, `GET /templates/:id/pdf`). Same
   exact pattern.
3. `components/admin/TemplateManagementPage.tsx`'s `handleDownloadOriginal` (line ~187) — downloads
   the *original* `.doc`/`.docx`/`.odt` template file, not a PDF. **Out of scope** — browsers can't
   render Word/OpenDocument files inline the way they render PDFs; this one should stay a plain
   download/new-tab.

Both real-PDF call sites share the identical "open a blank tab synchronously on click, then
navigate it once the presigned URL comes back" trick — required because `window.open()` after an
`await` loses the click's user-gesture token and gets popup-blocked. Any embedded-viewer component
needs to fit into that same constraint (no popup-blocker issue for an in-page component, but the
presign round-trip is still async, so the viewer needs its own loading state).

**Not yet inventoried / likely future candidates, not included in this task's initial scope:**
`components/workforce/tabs/DocumentVaultTab.tsx` (employee document downloads — presigned URL
rendered as a plain `<a target="_blank">`) and the equivalent in `PlantDetailPage.tsx`. These cover
arbitrary uploaded file types (scans, images, PDFs), not exclusively PDFs, so they need their own
scoping pass once the viewer component exists and proves out on the two PDF-only flows above.

## Recommended approach (not yet built)

- Build **one shared component**, e.g. `components/ui/PdfViewerModal.tsx` — takes a presigned URL
  (or a fetcher function, to match the existing "open blank tab first" pattern) and renders the PDF
  inline via an `<iframe>`/`<embed>` (browsers' native PDF rendering, just kept inside the app's own
  modal chrome instead of a whole tab) rather than a heavier PDF.js integration, unless inline
  `<iframe>` rendering proves insufficient (e.g. no built-in toolbar control, inconsistent across
  browsers) once tried against a real generated contract PDF.
- Pilot in `ContractHistoryTab.tsx`'s `handlePrint` first (the flow the user actually flagged), then
  reuse the same component for `TemplateManagementPage.tsx`'s `handleDownloadPdf`.
- Decide the fallback: still offer "open in new tab" / download as an explicit action inside the
  modal (some users may want to actually print via the browser's native print dialog, which an
  `<iframe>`-embedded PDF still supports via Ctrl+P, but a "pop out" affordance is cheap insurance).

## Open questions

- [ ] `<iframe>`/`<embed>` inline rendering vs. a PDF.js-based viewer (more control — page nav, zoom
      controls that look consistent across browsers — but a real added dependency and more code)?
- [ ] Keep an explicit "open in new tab" / download button inside the modal, or make the embedded
      view the only path?
- [ ] Should `DocumentVaultTab.tsx` / `PlantDetailPage.tsx`'s document downloads be folded into the
      same viewer once it exists, given they're not PDF-only?
