# Isolated Local Test Environment (Separate From Dev)

**Source:** User, 2026-08-25: wants to manually test the app in an environment separate from the
one used for active development, so testing doesn't disturb dev data/state, and report problems
found there back as a prompt list for fixes.

**Status:** Not started. This doc records the recommended approach and the concrete file changes
before implementation begins.

---

## Ask

Give the user a second, fully isolated local stack — own database, own object storage/KMS, own
ports for backend/frontend — that can run **side by side** with the normal dev stack (both up at
once), so they can click through features and break things without touching dev data, then hand
back a list of problems to fix.

## Current state — confirmed by reading the code

- **Backend infra runs via Docker Compose** (`backend/docker-compose.yml`): `postgres`,
  `localstack` (KMS only), `minio` + `minio-init` (S3-compatible object storage, real persistence —
  see [[local_dev_localstack_s3_data_loss]]), `nats`, `redis`. Every port and resource name is
  already env-var-driven with dev defaults (`DB_HOST_PORT`, `LOCALSTACK_HOST_PORT`,
  `MINIO_HOST_PORT`/`MINIO_CONSOLE_HOST_PORT`, `NATS_HOST_PORT`, `REDIS_HOST_PORT`, `DB_NAME`,
  `S3_BUCKET`, `KMS_KEY_ALIAS`) — nothing hardcoded, which is what makes side-by-side isolation
  cheap.
- **The backend app itself does NOT run in Docker for local dev**, despite `docker-compose.yml`
  having an `app` service — `restart.sh` runs it natively (`go run main.go`, sourcing `backend/.env`)
  for fast reload. The test stack should follow the same convention rather than building/running the
  Docker `app` image, to keep the test-fix-test loop fast.
- **Frontend backend-URL wiring:** `frontend/src/proxy.ts` forwards `/api/v1/workforce/*` and
  `/api/v1/auth/*` server-to-server to `process.env.BACKEND_API_ORIGIN` (default
  `http://localhost:8000`) — the browser only ever talks to the Next.js server's own origin, so
  pointing a second frontend instance at a second backend port is just one env var.
  `NEXT_PUBLIC_SITE_ORIGIN` (used in `client.ts`/`health.ts`) needs the matching frontend origin too.
- **Auth in dev has no real login flow** — `frontend/src/lib/api/session.ts` reads per-role JWTs
  from `NEXT_PUBLIC_DEV_TOKEN_*` env vars, minted via `backend/hack/dev-token`. The test frontend
  needs its own set, minted against whatever `JWT_SECRET` the test backend uses.
- **One-time setup step (`hack/kms-bootstrap`)** must be rerun once against the test stack's own
  LocalStack instance to produce a `KMS_WRAPPED_DEK` for `.env.test` — same as the existing dev
  bootstrap step, just against a different container/alias.
- **`.gitignore`:** `frontend/.gitignore:34` already ignores all `.env*`, so a new
  `frontend/.env.test.local` is covered automatically. `backend/.gitignore:1` only ignores the exact
  `.env` file — a new `backend/.env.test` needs an explicit line added.

## Recommended approach

Docker Compose project-name isolation (`-p hrms-test`) for infra, native processes for the app —
mirrors the existing dev convention exactly, just parameterized to different ports/names so both
stacks can run at once without collision.

| Resource | Dev | Test |
|---|---|---|
| Postgres | `hrms_workforce` @ 5432 | `hrms_workforce_test` @ 5433 |
| LocalStack (KMS) | 4566 | 4567 |
| MinIO / console | 9000 / 9001 | 9002 / 9003 |
| NATS | 4222 | 4223 |
| Redis | 6379 | 6380 |
| Backend app | :8000 | :8001 |
| Frontend | :3000 | :3001 |
| S3 bucket | `hrms-dev-documents` | `hrms-test-documents` |
| KMS alias | `alias/hrms-dev` | `alias/hrms-test` |

**Trade-off accepted:** running both stacks simultaneously roughly doubles local resource usage
(two Postgres/LocalStack/MinIO/NATS/Redis sets). Acceptable for occasional manual test passes; not
meant to be left running permanently.

## Plan

### Macro Task 1 — Backend env + infra isolation
- [ ] Add `backend/.env.test`: copy of `.env.example` with the "Test" column values above, plus a
      comment pointing at this doc.
- [ ] Add `.env.test` to `backend/.gitignore`.
- [ ] Document the bring-up command:
      `docker compose -p hrms-test --env-file .env.test up -d postgres localstack minio minio-init nats redis`
      (infra only — no `app`/`outbox-relay`/`migrate` containers, matching the native-run convention).
- [ ] Run `hack/kms-bootstrap` once against the test LocalStack (`KMS_ENDPOINT=http://localhost:4567`)
      and paste the resulting `KMS_WRAPPED_DEK` into `.env.test`.
- [ ] Run `go run ./hack/migrate up` once against the test DB (`DB_PORT=5433 DB_NAME=hrms_workforce_test`).
- [ ] Run `go run ./hack/seed` once against the test DB for baseline fixtures.

### Macro Task 2 — Frontend env isolation
- [ ] Add `frontend/.env.test.local`: `BACKEND_API_ORIGIN=http://localhost:8001`,
      `NEXT_PUBLIC_SITE_ORIGIN=http://localhost:3001`, `NEXT_PUBLIC_API_MOCKING=disabled`, own
      `NEXT_PUBLIC_DEV_TENANT_ID`/`NEXT_PUBLIC_DEV_TOKEN_*` set.
- [ ] Mint test-role tokens via `JWT_SECRET=<test secret> go run ./hack/dev-token -role <ROLE>`
      (from `backend/`, against whatever `JWT_SECRET` `.env.test` uses) for each role and paste into
      `frontend/.env.test.local`.

### Macro Task 3 — One-command bring-up script
- [ ] Add `restart-test.sh` at repo root, mirroring `restart.sh`'s structure:
  - Kill ports 8001/3001 instead of 8000/3000.
  - Bring up the `hrms-test` Compose project (infra services only, see Macro Task 1) if not already
    running.
  - Start backend natively: `cd backend && source .env.test && go run main.go` (APP_PORT=8001).
  - Start frontend natively: `cd frontend && source .env.test.local && npm run dev -- -p 3001`.
  - Log to `logs/backend-test.log` / `logs/frontend-test.log` (separate from dev's logs so both
    can run at once without clobbering each other).

### Macro Task 4 — Reset/reseed convenience (nice-to-have)
- [ ] Add a `--clean` flag (or separate `reset-test.sh`) that drops+recreates the test DB, re-runs
      migrations, and re-seeds — so the user can snap back to a known-good state between test
      passes without hunting for the right `docker compose down -v` incantation.
- [ ] Note: MinIO's test bucket has real persistence (see [[local_dev_localstack_s3_data_loss]]),
      so a reset should explicitly empty `hrms-test-documents` too if a clean slate is wanted for
      uploaded documents/photos, not just the DB.

## Open questions

1. Reuse the same `JWT_SECRET` for test as dev (simpler, one token-minting habit) or a different one
   (closer to real environment separation, marginally safer if test tokens ever leaked)? No strong
   reason to differ locally — **recommend reusing dev's secret** unless the user wants stricter
   separation.
2. Should `restart-test.sh` also stop the dev stack, or truly run independently? Given the explicit
   ask for side-by-side, **recommend fully independent** (no cross-stopping).
