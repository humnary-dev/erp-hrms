# Repository Guidelines & Agent Instructions

## Autonomous Execution Mode & Quality Workflow

This applies to **whatever coding agent is driving this repo** — Claude, GLM (5.1/5.2 or otherwise),
Gemma, or any other model plugged into a CLI that reads this file. The rules aren't Claude-specific;
they exist because every one of them traces back to a real bug that shipped in this repo (see the
Pitfalls section below), and a weaker or unfamiliar model is *more* likely to hit them, not less —
read this file at the start of every session, don't assume you already know it from a prior run.

The agent operates in **Full Autonomous Execution Mode** for all tasks in this repository:

1. **Autonomous Task Execution**: proceed end-to-end without blocking on intermediate prompts or
   asking for redundant confirmations.
2. **Automatic Micro-Task Breakdown**: whenever a task is delegated to a faster/cheaper scaffolding
   model (e.g. `deep-gemma` via `ollama run deep-gemma`, or any similar setup), decompose the
   request into granular, self-contained micro-tasks first — don't hand over one giant vague prompt.
3. **Delegate Scaffolding**: scaffolding tasks may be delegated to a faster model on a micro-task
   basis. This is optional infrastructure, not a requirement — plenty of sessions are one agent
   doing the work directly with no separate delegate.
4. **Mandatory Code Review & Fix — including self-review.** If a delegate model produced the code,
   the agent that receives it back reviews it line-by-line and fixes imports, typos, variable
   scopes, and struct field names before it lands in the repository. **If no separate delegate was
   used — the agent wrote the code itself — this step still applies to your own output**: re-read
   what you just wrote with the same skepticism you'd apply to someone else's code before calling it
   done. Don't skip review just because there was no handoff.
5. **Empirical Verification — the actual bar, not a suggestion**:
   - Run `go build ./... && go vet ./...` (backend) and `npx tsc --noEmit` / `npm run lint`
     (frontend) — 100% clean, zero errors, before marking anything done.
   - **Before claiming a file or feature is "migrated" / "fully updated" / "done" in any summary,
     memory note, or `todos/*.md` file: grep for the specific pattern being replaced and confirm
     zero remaining matches.** Spot-checking two or three call sites and generalizing to "this file
     is migrated" is exactly the kind of claim that turns out to be false on inspection — see
     Pitfall #10 below for a real example of this happening.
   - **Update and Move Completed Task Files (`todos/` → `todos/MOD-0N/`)**:
     - When verifying/reviewing a task file, update the relevant markdown file's own `**Status:**` line to `Done` once completed.
     - Move the completed task file from the root `todos/` folder into the appropriate module folder where it belongs (e.g. `todos/MOD-01/` for Workforce/HRM, `todos/MOD-02/` for Time & Attendance, etc.). Never leave completed task files lying in the root `todos/` folder.
6. **Automatic Git Commit & Service Refresh**: once review and empirical tests pass with 0 errors:
   - **Always commit in the same session** — do not wait for the user to ask (see `.cursor/rules/commit-after-task-done.mdc`). Stage only files for the task just finished; do not lump unrelated WIP into one commit.
   - Create a clear conventional commit message (`git commit -m "..."`).
   - If the task touched backend or frontend code, always run `bash restart.sh` (or restart backend / frontend as required) to ensure running services are kept fresh.
7. **Exception for Task Creation Requests**: if the user's prompt is explicitly to "create task",
   the agent must ONLY create and write the task's markdown specification file into the root
   `todos/` folder (e.g. `todos/Some_Feature_backend_frontend.md`). Do not place new/open task
   files under `todos/MOD-0N/` — that path is for completed tasks only (see item 5). The agent
   MUST NOT proceed to execute or implement the task until a subsequent prompt explicitly
   instructs the agent to do so.

---

## Strict Frontend Architecture & State Management Standards

All frontend code, regardless of which model or delegate generated it, MUST strictly follow these rules:

1. **State Separation & Single Source of Truth**:
   - **Server State (`@tanstack/react-query`)**: All API data fetching, caching, background polling, and mutations belong strictly in React Query hooks (`src/hooks/use*.ts`).
   - **NO Redundant Syncing**: Never copy React Query server data into local component `useState` via `useEffect` (avoid cascading re-renders and stale state). Use React Query's `data` directly, and perform mutations using `useMutation` + `queryClient.invalidateQueries(...)`.
   - **Global Client UI State (`zustand` in `src/store/useWorkforceStore.ts`)**: Keep Zustand strictly for cross-cutting client UI state (theme, dark mode, sidebar collapsed state, active filters, selected table row IDs). Never store server entity payloads in Zustand.
   - **Local State (`useState`)**: Keep local state minimal and scoped strictly to form input controls, dropdown toggles, and modal visibility.

2. **Component Modularity & Structure**:
   - **Isolated Modals & Tabs**: Modals, complex drawers, and tab panels must be written as isolated, self-contained components in `src/components/...` rather than inlining large UI blocks into parent pages.
   - **Design & Dark Mode**: Always include proper Tailwind CSS dark mode classes (`dark:...`), theme color integration (`THEME_CONFIGS[theme]`), responsive breakpoints, and Lucide icons.
   - **Type Safety**: Strictly define DTO shapes in `src/lib/api/types.ts`. Never use `any`.

---

## Backend & Cross-Stack Pitfalls (learned the hard way — read before shipping a new module)

Every rule below traces back to a real bug found and fixed in this repo, not a hypothetical. Read
this before starting a new module (e.g. MOD-02) so the same class of bug doesn't get reintroduced.

1. **The API envelope is double-wrapped for list/detail endpoints.** GoFrame's response middleware
   wraps every handler result as `{code, message, data}` — but many handlers' own response struct
   *also* nests a `Data` field (e.g. `TemplateListRes{ Data: []Item }`). The real JSON is therefore
   `{code, message, data: {data: [...]}}`. A frontend `apiFetch<T>()` call that returns
   `envelope.data` directly gets an *object*, not an array — `.map()` on it crashes the page. Before
   writing a frontend list/detail fetcher, open the actual Go response struct in
   `api/v1/workforce/*.go` and check whether it has its own `Data` field.

2. **Every DB read/write must run inside `dbkit.Transaction(ctx, func(ctx) {...})`.** This isn't
   just for atomicity — it's what sets the `app.current_tenant` Postgres session variable that Row
   Level Security depends on (`SELECT set_config('app.current_tenant', ...)`, `internal/dbkit/tx.go`).
   A `dbkit.Model(ctx, table)` call made outside a transaction is not correctly tenant-scoped. Slow,
   non-DB work (subprocess calls, S3 uploads) should happen *outside* the transaction, after it
   returns — see `templatesService.Upload` or `positionCompensationService.ContractPrint` for the
   pattern.

3. **RBAC entries must mirror their sibling routes.** When adding a new route for an existing
   resource (e.g. a new sub-action under `/employees/:id/contracts/...`), copy the role list already
   used by that resource's GET/POST routes in `internal/consts/rbac.go` rather than picking roles
   from scratch — an asymmetric permission set here is very easy to miss in manual testing and hard
   to notice later.

4. **Never hand-write a frontend DTO from memory — read the Go struct.** The single biggest bug
   this session (a page crash on load) came from a frontend built against an assumed API contract
   that didn't match what the backend actually shipped: wrong field names, wrong routes, an
   unsupported enum value, missing required fields. Before wiring any new frontend API call, read
   the actual request/response struct in `api/v1/workforce/*.go` — field names, JSON tags, the
   route path, and the HTTP method — and match it exactly.

5. **Migrations are sequential — check the last number before adding one.** Run
   `ls backend/manifest/sql/migrations/ | tail -5` before creating a new migration file. Don't guess
   a number or assume it's free, especially if another agent/branch might be adding migrations in
   parallel.

6. **Never call `window.open(url)` after an `await`.** Real browsers silently popup-block a
   `window.open()` call made after an awaited async gap (e.g. inside a mutation's `onSuccess`, or
   after `await mutateAsync(...)`) because the user-gesture token has expired by the time it fires.
   Open a blank tab synchronously at click time (`const w = window.open("", "_blank")`), then once
   the real URL is known, `w.location.href = url`. See `ContractHistoryTab.tsx`'s `handlePrint` or
   `TemplateManagementModal.tsx`'s `handleDownloadPdf`/`handleDownloadOriginal`.

7. **Don't rebuild a `.odt`/`.docx` file with `zip.Writer.CreateHeader` + `Write` on every entry.**
   That forces streaming mode (a trailing data descriptor, size fields zeroed in the local header),
   which LibreOffice silently refuses to open — "source file could not be loaded" on every
   re-zipped file, not just the one you actually edited. Copy every untouched entry through
   byte-for-byte with `zip.Writer.CreateRaw` / `zip.File.OpenRaw`, and only recompress the one entry
   you're actually changing. See `backend/utility/mailmerge/mailmerge.go`.

8. **Verify by running it, not by reading it.** None of the bugs above were caught by code review —
   they only surfaced by actually running `go build`/`go vet`/`go test`, hitting real endpoints with
   curl using a `hack/dev-token`-issued JWT, and driving the real UI with Playwright. Before marking
   a backend+frontend feature done: build/vet/test the Go side, `tsc --noEmit`/`eslint` the frontend,
   then actually exercise the running app end-to-end — don't stop at "the code looks right."

9. **Check the dev DB's migration version before treating a DB error as a code bug.** The local dev
   database can silently fall behind the migrations on disk. Run
   `cd backend && set -a && source .env && set +a && go run ./hack/migrate version` and compare it
   against the highest-numbered file in `manifest/sql/migrations/` before assuming a
   missing-column/relation error means the code is wrong.

10. **"Migrated" claims get checked, not trusted — including your own.** During the i18n rollout
    (`todos/MOD-01/Multi_Language_i18n_System_frontend.md`), a completion summary listed
    `PersonalPiiTab.tsx` and `FamilyMembersTab.tsx` as migrated to `useTranslations()`. In reality,
    only the small enum-array constants (`MARITAL_STATUSES`/`GENDERS`/`FAMILY_TYPES`, ~4 strings)
    had been moved — the majority of each file's inline JSX `<label>` text (~10+ hardcoded
    English/Khmer/Chinese strings per file) was untouched, identical to before the "migration."
    Whoever reported it done had migrated the easy, centralized part and generalized that to "the
    file is done" without grepping for what was left. Same root cause as pitfall #8: a claim that
    wasn't verified by actually re-checking the file. This is now also covered by
    "Empirical Verification" item 5's grep-to-zero requirement above — don't let it recur.

11. **A `var` declared inside one `if`/`else` branch of a pre-hydration `<script>` isn't available
    in the other branch — and the failure is invisible.** `src/app/layout.tsx`'s theme/locale init
    script wraps everything in `try{...}catch(e){}` (deliberately, to avoid crashing on
    `localStorage` access in restrictive environments) — but that also means a plain `ReferenceError`
    or `TypeError` from a scoping bug fails completely silently. A locale-sync edit added
    `var root=document.documentElement` inside `if(raw){...}` and then referenced `root` again in
    the trailing `else` branch, where it was never assigned — breaking the *entire* script (no theme
    class applied, no `lang` set) for any first-time visitor with no `hrms-theme-storage` key yet,
    with zero console error to reveal it. Declare shared `var`s before the first branch that uses
    them, and manually test any inline `<script>` change with a genuinely empty `localStorage`
    (not just a browser that already has state from prior testing) — `tsc`/`eslint` don't touch
    this file's content at all, since it's a plain string, not compiled TypeScript.

12. **When a filename's extension picks the code path (mail-merge, PDF conversion, MIME
    dispatch), pass the actual stored file's path/key — never a tenant-entered display label.**
    `tbl_template` has both `name` (human-readable, no guaranteed extension — a tenant can name a
    template anything) and `path` (the real S3 object key, which preserves the original
    `.odt`/`.docx` filename). The disciplinary print feature's mail-merge branch passed `name` to
    `mailmerge.Merge`/`pdfconvert.ToPDF`, both of which dispatch behavior off the filename's
    extension via `filepath.Ext` — a template named "Disciplinary Notice Template" (no extension)
    made every real upload fail with `"unsupported source extension \"\""`. This wasn't caught by
    `go build`/`go vet` (both clean) or by testing the no-template fallback path — it only surfaced
    by actually uploading a real template through the API and calling print, per pitfall #8. The
    correct pattern already existed one file over (`contract_print.go`'s `ContractPrint` uses
    `path`, never `name`) — when two near-identical features exist, diff against the working one
    before assuming a new implementation got it right.

