# RBAC Routes: Read Access Must Match Write Access

## Core Principle
`backend/internal/consts/rbac.go` maps `"METHOD:/path"` to an allow-list of roles. If a role can write a resource (`POST`/`PATCH`/`PUT`), it must also be able to read that same resource back (`GET`), unless there is a deliberate, documented write-only reason (e.g. `POST /employees/:id/terminate` — an action endpoint, not a resource fetch). Breaking this symmetry produces a specific, easy-to-miss bug: a role successfully saves an edit, then the very next fetch of the record it just edited is rejected by RBAC — which reads to the user like "not found" or "failed to load," not like a permissions error, because this backend's envelope middleware returns HTTP 200 with the failure encoded in the response body (`internal/apierr`), not a real 403/404 status.

This already happened once: `PATCH /api/v1/workforce/employees/:id` allowed `HR_OFFICER` but `GET /api/v1/workforce/employees/:id` did not — fixed 2026-08-17. Every other employee sub-resource in `rbac.go` (family, job-history, documents, unions) got this right; the top-level employee route was the sole outlier, and it matched the same asymmetry baked into `modules/MOD-01_HRM_Workforce.md`'s endpoint table. Don't let it happen again, especially in scaffolded routes.

## Rule
Applies equally to `deep-gemma` scaffolding, Antigravity hand-edits, Claude Code, and human-written code. When adding or editing any entry in `backend/internal/consts/rbac.go` (or the corresponding module spec doc under `modules/`):

1. For every role added to a write verb's (`POST`/`PATCH`/`PUT`) allow-list on a resource path, add that role to the matching `GET` allow-list for the same resource — unless the endpoint is a pure action/command (terminate, reinstate, resolve, verify, etc.) with no corresponding readable resource state, in which case leave a one-line comment explaining why it's write-only.
2. When a spec doc (`modules/*.md`) defines role tables for an endpoint pair, keep the GET and PATCH/POST rows consistent with each other and with `rbac.go` — don't let the doc and the code drift, and don't copy an asymmetric doc table into code without flagging it.
3. `HR_ADMIN` is the default dev-token role (`backend/hack/dev-token/main.go`) and appears in nearly every allow-list, so this class of bug is invisible when testing only as HR_ADMIN. Before marking any RBAC-touching task done, mint a dev token for the actual role(s) the change targets (`JWT_SECRET=dev_insecure_secret_change_me go run ./hack/dev-token -role <ROLE>`) and verify write-then-read as that role.

## Self-Check Before Marking RBAC Work Done
```bash
grep -nE '"(GET|POST|PATCH|PUT):/api/v1/workforce/employees(/:id)?"' backend/internal/consts/rbac.go
```
For each resource path touched, diff the GET role list against the POST/PATCH role list by eye — any role present on one side and missing on the other needs a deliberate justification, not silence.
