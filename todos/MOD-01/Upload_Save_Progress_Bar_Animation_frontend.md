# Upload / Save Actions — Progress Bar Animation

**Source:** User, 2026-08-23: "create task every upload or save, please add progress bar animation.
task store in todos folder."

**Status:** Open — not started. Task/spec only; no implementation yet.

---

## Ask

Every upload or save action in the app should show a progress bar animation while the request is
in flight, instead of (or in addition to) today's feedback.

## Current state

There's no shared loading-state component. Every form/upload button implements its own
`disabled={mutation.isPending}` + inline `<Loader2 className="animate-spin" />` spinner by hand —
23 files currently do this (`grep -rl "animate-spin" src/components src/app`), e.g.
`components/admin/TemplateManagementPage.tsx:486,511,586` (the template upload/replace/list actions
built this session). No `components/ui/Button`, `Spinner`, or `Progress` component exists to
centralize this.

## Key design decision before implementing

Two genuinely different cases, and they need different bars:

1. **File uploads** (template upload/replace, employee document upload, disciplinary-record scan
   upload, photo upload, bulk-import) — a *real* determinate percentage is possible, but only if
   the request goes through `XMLHttpRequest`'s `upload.onprogress` event. The current API client
   (`src/lib/api/client.ts`'s `apiFetch`) is built on `fetch`, which has **no upload-progress event**
   — determinate progress bars for uploads require either switching those specific calls to XHR, or
   introducing a fetch-with-`ReadableStream`-body workaround (more complex, weaker browser support).
2. **Plain saves** (every `PATCH`/`POST` form submit — employee edits, contract forms, settings
   modals) — there's no real percentage to show; only an *indeterminate* "still working" bar/shimmer
   makes sense, same information `isPending` already carries today.

## Recommended approach (not yet built)

- Build **one shared component** (e.g. `components/ui/ProgressBar.tsx` or a `ProgressButton` that
  wraps a submit button) rather than touching 23+ call sites individually. Indeterminate mode covers
  every existing `mutation.isPending` spinner with a drop-in swap.
  Determinate mode is a separate, smaller follow-up scoped to the handful of real file-upload flows,
  and requires migrating just those `apiFetch` calls to `XMLHttpRequest` (or a small wrapper) to get
  real progress events.
- Rough sequencing: (1) ship the shared indeterminate component, swap in the highest-traffic flows
  (Template upload/replace — `components/admin/TemplateManagementPage.tsx` — is the freshest
  candidate to pilot it in, since it uses the same `isPending` pattern this task would replace) (2)
  once validated, sweep the remaining 20+ files (3) add real determinate progress for the genuine
  file-upload endpoints as a separate pass.

## Open questions

- [ ] Visual style: top-of-page bar (YouTube/GitHub-style), inline bar inside the button, or both?
- [ ] Should determinate file-upload progress be in scope for v1, or indeterminate-everywhere first?
- [ ] Full sweep of all 23 existing `animate-spin` call sites, or just new/high-traffic ones for now?
