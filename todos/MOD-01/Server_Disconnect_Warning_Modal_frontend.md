# Server Disconnect — Warning Modal + Auto-Return

**Source:** User, 2026-08-24: "create task for frontend, disconnect server state, Warning Modal
prompt and return to app when server ready. task store todos folder only."

**Status:** [x] DONE — Fully implemented and verified (2026-08-24).
- Created `frontend/src/store/useConnectionStore.ts` for tracking connectivity, failure metrics, and heartbeat timestamps.
- Created `frontend/src/lib/api/health.ts` for standalone probe hitting root `/healthz` with `AbortController` timeout.
- Added `/healthz` to `frontend/src/proxy.ts` matcher to proxy `/healthz` directly without CORS issues.
- Updated `frontend/src/lib/api/client.ts` with request timeout (`timeoutMs`) and try/catch network failure & 502-504 gateway error hooks that trigger `useConnectionStore.setDisconnected(true)`.
- Created `frontend/src/components/ui/ServerDisconnectModal.tsx` displaying a non-dismissable warning overlay with animated pulse radar, live retry attempt counter, elapsed disconnection timer, and manual "Retry Now" button.
- Created `frontend/src/components/providers/ServerDisconnectProvider.tsx` running periodic heartbeats (8s connected, 3s disconnected), browser `online`/`offline`/visibility event triggers, and automatic `queryClient.invalidateQueries()` auto-refresh upon reconnection.
- Mounted `ServerDisconnectProvider` in `frontend/src/app/providers.tsx`.

---

## Ask

When the frontend loses connection to the backend server — the backend process is unreachable
(connection refused, timeout, DNS failure), as opposed to a normal HTTP/app-level error response —
show a warning modal telling the user the server is disconnected. When the server becomes reachable
again, dismiss the modal automatically and return the user to the app, with no manual reload/action
required. This must hold even if the disconnect happens while the user is idle (not actively
submitting requests) — a live session going down mid-use should surface the modal within one
heartbeat interval, not only on the user's next action.

## Current state — confirmed by reading the code, not guessing

- **API client** (`frontend/src/lib/api/client.ts`) uses raw `fetch()` (call at line 109), not
  axios. There is **no try/catch around the `fetch()` call itself** in `apiFetch` (lines 91-140) —
  a network-level failure throws a `TypeError` that currently propagates unhandled up through every
  caller. Existing error handling only covers HTTP/app-level errors: a custom `ApiError` class
  (lines 16-28) thrown on non-2xx/envelope `code !== 0`, plus a 401 → refresh-token → retry-once
  cycle (lines 69-89, 117-125). Nothing here distinguishes or surfaces "server unreachable."
- **React Query** (`@tanstack/react-query`) is configured in `frontend/src/lib/queryClient.ts`:
  `staleTime: 60_000`, `refetchOnWindowFocus: false`, and a custom `retry` (lines 23-26) that
  returns `false` only for `ApiError` with `code === 401`; every other failure — including a network
  `TypeError` — falls into the generic `failureCount < 3` branch and gets React Query's default
  retry/backoff. No global `onError` hook exists to catch this centrally.
- **No health-check call exists in the frontend at all** (`navigator.onLine`, `offline`,
  `disconnect`, `reconnect`, `isOnline`, `ECONNREFUSED`, `NetworkError` — zero matches anywhere in
  `frontend/src`). This is a greenfield concern.
- **Backend does have a health endpoint**: `GET /healthz` (`backend/api/v1/system/system.go`,
  logic in `backend/internal/logic/system/system.go:23-24`), mounted **root-level, ungrouped** —
  not under `/api/v1` — in `backend/internal/cmd/cmd.go:36-42` (comment there: "Kubernetes probes
  hit this directly"). Its handler currently **always returns `{Status:"ok"}`** — the response shape
  has `db_connected`/`migration_version`/`migration_dirty` fields, but the DB check is a TODO, not
  wired up yet.
- **Modal component library** already has the right visual language to reuse:
  `components/ui/Modal.tsx` (base, with `size`, `closeOnBackdrop`, Escape-to-close, scroll lock),
  `components/ui/ConfirmDialog.tsx` (amber/rose `AlertCircle` header pattern), and
  `components/ui/DependencyBlockedModal.tsx` (amber `AlertTriangle` header, single-button
  "Understood" footer). All three share `fixed inset-0 z-50 bg-black/65 backdrop-blur-xs` + card +
  `useScrollLock`. No existing "connection lost" style modal.
- **Global state** is Zustand-only (`store/useWorkforceStore.ts`, with `persist` middleware for
  theme/UI filters). No store currently tracks connectivity — a `serverReachable`-style flag would
  be new, following that same pattern.
- **Root providers** (`app/providers.tsx`, wrapped by `app/layout.tsx`) currently mount, in order:
  `QueryClientProvider` → `ConfirmDialogProvider` → `DependencyBlockedProvider` → `ThemeSync` →
  `children`. No toaster mounted here yet. A new global disconnect-modal provider would slot in
  alongside `ConfirmDialogProvider`/`DependencyBlockedProvider`.

## Recommended approach (not yet built)

- **Detection must be proactive, not just reactive** — confirmed as a real gap, not a hypothetical:
  as things stand, if the server drops while the user is idle (no in-flight request to fail), the
  app has no way to notice until the user's next action happens to hit the API. Two things are
  therefore **required**, not optional, for "suddenly disconnects mid-use" to actually work:
  1. **Always-on heartbeat** — poll `GET /healthz` on a fixed interval (e.g. every 5-10s) for the
     entire duration the app is open, not just after a failure is first observed. This is what
     catches an idle session going down.
  2. **Request timeout on the fetch itself** — `client.ts:109`'s `fetch()` call has **no**
     `AbortController`/timeout today, confirmed by reading the code. If the server stops responding
     without actively refusing the connection (hung process, packets silently dropped), `fetch()`
     can hang indefinitely and never throw — so add an explicit timeout (e.g. 5-10s via
     `AbortController`) to both the heartbeat poll and `apiFetch` itself, and treat an abort the same
     as a network-error catch.
  - Additionally: wrap the `fetch()` call in `apiFetch` (client.ts ~109) in a try/catch that
    distinguishes a network-level `TypeError`/abort from an HTTP/app error; on catch, flip a global
    "disconnected" flag immediately (don't wait for the next heartbeat tick) so an active user's own
    failed request surfaces the modal as fast as possible, with the heartbeat as the backstop that
    also covers idle sessions. Recovery (clearing the flag) is always via a successful heartbeat
    tick. `navigator.onLine` alone is not sufficient for either direction — it only reflects the
    browser's network interface, not whether the backend process itself is actually reachable.
- **State**: add a small Zustand store (or a field on an existing one) for `serverReachable`/
  `isDisconnected`, following the `useWorkforceStore.ts` pattern.
- **Modal**: reuse `Modal.tsx`/`ConfirmDialog`'s visual language (amber/rose `AlertTriangle`), but
  make it **non-dismissable** — no close button, no backdrop-click-to-close — since this is a hard
  block on using the app while the server is down, not a confirmable warning. It should close itself
  automatically the instant the health-check poll succeeds; the user shouldn't need to click
  anything to "return to app."
- **Dependency to flag, not silently work around**: `/healthz`'s DB-connectivity check is a TODO in
  the backend today (`system.go:23-24` always returns ok). If the intent is to also catch "backend
  process up but DB down," that backend logic needs finishing first — otherwise this modal will only
  ever detect "backend process unreachable," not "backend degraded."
- **Routing note**: because `/healthz` is mounted root-level, not under `/api/v1`
  (`cmd.go:36-42`), the frontend poll must hit that raw path directly (e.g.
  `${API_ORIGIN}/healthz`), not go through `apiFetch`'s versioned base URL.

## Open questions

- [ ] On reconnect, should in-flight/failed React Query queries auto-refetch (e.g.
      `queryClient.invalidateQueries()`), or is closing the modal enough and the user retries
      actions manually? Affects what "return to app" actually does beyond hiding the modal.
- [ ] Exact heartbeat interval and timeout duration (proposed 5-10s each above) — tune once built,
      balancing "detects fast" against "not hammering `/healthz` unnecessarily."
- [ ] The `apiFetch` catch and the heartbeat poll are two independent signals that can both flip the
      same flag — need to make sure they don't fight (e.g. heartbeat clears the flag right as a
      stale in-flight request's catch handler tries to set it again). Simplest guard is probably a
      request-timestamp check (ignore a catch/set if a newer heartbeat tick already ran), but confirm
      during implementation.
- [ ] Is finishing the backend `/healthz` DB-check TODO in scope for this task, or is "backend
      process reachable" sufficient for v1, with DB-down handled separately?
- [ ] Exact modal copy/tone — anything existing in the app to match, or write fresh copy (e.g.
      "Connection to server lost. Reconnecting…")?
