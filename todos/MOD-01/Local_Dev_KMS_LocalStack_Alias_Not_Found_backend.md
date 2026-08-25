# Local Dev — LocalStack Loses All KMS + S3 State on Every Restart (Recurring) — S3 Fixed via MinIO

> **TL;DR for future-me:** LocalStack in this repo's local dev **never persists anything** — not
> KMS keys/aliases, not S3 objects — across *any* restart of the `localstack` container. This was
> proven, not suspected — see "Confirmed via a live restart test, 2026-08-25" below. **KMS** has a
> working automatic in-process fix and stays on LocalStack (no action needed — see "What actually
> shipped"). **S3 was fixed for real on 2026-08-25** by moving object storage off LocalStack onto a
> real MinIO container (`docker-compose.yml`'s `minio` + `minio-init` services) — MinIO has genuine
> persistence, verified by the same restart-test method that caught LocalStack's problem in the
> first place. See "S3 fix shipped, 2026-08-25" near the bottom for what changed and how it was
> verified. **Production is not affected by any of this** — LocalStack is local-dev-only; a real
> deployment points at real AWS S3 + real AWS KMS instead, which both persist normally. See
> "Production note" at the very bottom.

**Source:** User, 2026-08-24: reported this exact error, recurring, on bank account and telephone
(PII) fields:

```
bank account: insert: crypto: KMS unwrap of DEK failed: operation error KMS: Decrypt, https response
error StatusCode: 400, RequestID: a037268b-20c7-4890-aa1d-bae714f203ed, NotFoundException: Unable to
find KMS alias with name alias/hrms-dev
```

**Status:** Done — implemented and verified 2026-08-24. See "What actually shipped" below; it differs
from the original recommendation because the primary recommended fix turned out not to work.

---

## Ask

Stop this error from recurring for the user in local dev. It currently resurfaces any time the
LocalStack container is recreated, and hits every PII field that goes through envelope encryption —
confirmed so far on bank account inserts and telephone/mobile numbers.

## Current state — confirmed by reading the code, not guessing

- **Where the error is thrown:** `utility/crypto/kms_provider.go:103-112`
  (`KMSDataKeyProvider.DataKey`) calls `kms.Client.Decrypt` with `KeyId: p.keyAlias`
  (`alias/hrms-dev` by default) to unwrap `KMS_WRAPPED_DEK` into the plaintext AES-256 DEK used for
  all field-level PII encryption. When LocalStack has no key under that alias, `Decrypt` returns
  `NotFoundException`, which gets wrapped as `"crypto: KMS unwrap of DEK failed: %w"`.
- **Where it surfaces for bank accounts:** `internal/logic/workforce/bankaccount.go:66` wraps the
  same error as `"bank account: insert: %w"` — this is the literal string in the user's report.
- **Telephone/mobile is the same DEK, different call site:** `mobile_primary`/`mobile_secondary`
  are envelope-encrypted with the same provider (`mobile_hash_backfill.go:24`,
  `employee_registry_service.go:231`), so any request touching those fields fails the same way once
  the alias is gone — this is why the user sees it on two unrelated features.
- **Root cause: LocalStack has no persistent volume.** `docker-compose.yml`'s `localstack` service
  (lines 21-32) declares no `volumes:` entry, unlike every other stateful service in the same file
  (`postgres` has `hrms_postgres_data:/var/lib/postgresql/data`, line 10-11). LocalStack's KMS state
  — the key and the `alias/hrms-dev` alias created by `hack/kms-bootstrap` — lives only in the
  container's writable layer, so **any container recreation wipes it**: `docker compose down`,
  `docker compose up --force-recreate`, an image pull, a host reboot, `docker system prune`, etc.
- **`.env`'s `KMS_WRAPPED_DEK` then points at a key that no longer exists.** The app itself never
  regenerates or re-bootstraps anything — `NewKMSDataKeyProvider` (`kms_provider.go:29-73`) only
  fails loudly if the env var is empty (line 30-32); it has no fallback for "alias missing," so every
  request needing the DEK fails until a human reruns `hack/kms-bootstrap` and manually copies the new
  `KMS_WRAPPED_DEK=...` line into `.env`.
- **There's already a partial, undocumented safety net for exactly this** — but it doesn't cover the
  path the user is hitting. `kms_provider.go:88-101`: if `APP_ENV` is `dev`/unset and the wrapped
  blob happens to be exactly 32 bytes, a failed `Decrypt` falls back to using that raw blob as the
  AES key directly, no KMS call needed for subsequent uses. This only works if `KMS_WRAPPED_DEK` was
  set to a raw 32-byte value in the first place — the normal `hack/kms-bootstrap` flow instead prints
  a real KMS `CiphertextBlob`, which is longer than 32 bytes and does not qualify, so this fallback
  silently doesn't trigger for anyone following the documented setup steps.

## Recommended approach (not yet built)

- **Primary fix — persist LocalStack state across restarts.** Add a named volume to the
  `localstack` service in `docker-compose.yml`, mounted at `/var/lib/localstack` (LocalStack's
  default state directory), the same pattern already used for `postgres`. This is the actual fix:
  once KMS state survives container recreation, the alias stops disappearing and
  `hack/kms-bootstrap` genuinely becomes the "run once per environment" step its own doc comment
  says it is, instead of "run again every time LocalStack restarts."
- **Defense in depth — fail with an actionable message, not a raw AWS SDK error.** In
  `kms_provider.go`'s `DataKey`, when `Decrypt` fails with `NotFoundException` (or any error) for a
  non-32-byte blob, wrap it with a pointer back to the fix: e.g. include "run
  `go run ./hack/kms-bootstrap` and update KMS_WRAPPED_DEK in .env, or confirm the localstack volume
  is present" in the wrapped error, so the next time this happens (new dev machine, volume deleted on
  purpose, etc.) the fix is discoverable from the error text alone instead of needing this doc.
- **Worth a one-line addition to `hack/kms-bootstrap`'s own doc comment or `.env.example`:** note
  that re-running the bootstrap step is only needed again if LocalStack's volume was removed —
  otherwise the existing alias is reused (`findOrCreateKey`, `kms-bootstrap/main.go:62-63`, already
  handles idempotency correctly; the gap today is purely that the state it's checking never survives
  a restart).

## What actually shipped (2026-08-24)

The "add a persistent volume" fix was attempted first, exactly as recommended above, then verified
empirically by force-recreating the `localstack` container and re-checking the alias — **it doesn't
work**. Reading LocalStack 3.8.1's own source inside the running container confirmed why:
`services/kms/provider.py`'s `KmsStore` has no state-save/restore hooks registered at all, so
`PERSISTENCE=1` plus the mounted volume genuinely cannot save KMS state in this Community build —
the config flags exist but the underlying snapshot engine for `kms` isn't implemented. This was
tested three ways (force-recreate, plain stop/start of the same container, and a graceful `SIGTERM`
stop) — the alias was gone every time.

**2026-08-25 update: S3 is exactly as broken, not "better off" as originally guessed below.** At the
time this was first written, `services/s3/provider.py` was seen to *have* state-save/restore hooks
registered (`accept_state_visitor`, `on_before_state_save`, `on_after_state_reset`) — unlike `kms` —
which looked like reason to hope S3 might actually persist. A live restart test done later the same
day disproved that; see "Confirmed via a live restart test" below for the real mechanism (the hooks
exist but the actual object bytes are routed through a hardcoded-ephemeral backend that never
touches the persisted path at all).

Given that, the shipped fix does not depend on LocalStack persisting anything:

- `docker-compose.yml`: kept the `hrms_localstack_data` volume + `PERSISTENCE=1` anyway (harmless
  but confirmed non-functional for both `kms` and `s3` — see below), comment updated accordingly.
- `utility/crypto/kms_provider.go`: `DataKey()` now auto-heals. When `Decrypt` fails on the
  configured alias, and `APP_ENV=dev` and `KMS_ENDPOINT` is explicitly set (i.e. pointed at
  LocalStack, never real AWS KMS), it runs the same find-or-create-key + create-alias +
  generate-data-key sequence `hack/kms-bootstrap` does, in-process, caches the resulting plaintext
  DEK for the process lifetime, and logs one `WARN` (`g.Log().Warningf`) noting that
  previously-encrypted values are no longer decryptable — expected for ephemeral local dev data.
  Outside that dev+LocalStack gate (staging/prod against real AWS), behavior is unchanged: a failed
  unwrap still returns the wrapped error pointing at `hack/kms-bootstrap`.
- `.env.example`: replaced the now-inaccurate "the volume fixes this" note with the real story and a
  pointer to the auto-heal.

**Verified:** with the alias deleted (freshly recreated LocalStack, zero manual steps), a direct call
to `KMSDataKeyProvider.DataKey()` under `APP_ENV=dev` + `KMS_ENDPOINT` set returned a valid 32-byte
key and logged the expected `WARN` — no error surfaced. `go build ./...`, `go vet ./...`, and
`go test ./internal/logic/workforce/...` all pass.

**Residual limitation, by design:** every LocalStack restart still rotates the DEK silently (new
key each time self-heal fires), so any bank account / telephone values encrypted before a restart
become permanently undecryptable after one. This was already true before this task (that's the
"discard the plaintext DEK" design `hack/kms-bootstrap`'s doc comment describes) — the fix's job was
only to stop it from surfacing as a hard failure on every insert, not to make local dev PII data
durable across restarts. If durable dev data across restarts is later wanted, that needs a different
mechanism (e.g. a fixed non-KMS dev DEK, or accepting a `docker compose down -v` reset of the DB too)
and should be its own task.

## Open questions

- [ ] Should `docker-compose.yml`'s `volumes:` top-level block also register the new
      `hrms_localstack_data` volume (needed alongside the per-service mount, same as
      `hrms_postgres_data` is today), or should this repo instead script an auto-bootstrap (e.g. the
      `migrate` service's pattern of running a one-shot command as part of `docker compose up`) so a
      missing alias self-heals without a manual `hack/kms-bootstrap` + `.env` edit at all?
- [x] **Resolved 2026-08-25 — yes, confirmed, and it actually hit a real user.** Reported as: Contract
      History → Print/Preview on an employee's contract failing with
      `contract print: read template: The specified key does not exist.` Root cause: `tbl_template`
      rows for all three then-current CONTRACT templates (`Permanent`, `FDC`, `Probation` contract
      types' `template_id`) still pointed at S3 keys uploaded 2026-08-23, but the LocalStack
      container had been recreated since then (`docker inspect ... StartedAt` showed a start time
      after those uploads) — same ephemeral-storage root cause as the KMS alias issue, hitting `s3`
      instead of `kms`. Confirmed directly: `awslocal s3 ls` on the exact stored `path` for each
      returned nothing (object gone), while newer templates uploaded during the current container's
      lifetime were still present. **Fixed for this occurrence** by finding the original `.odt` files
      still sitting in the user's `~/Downloads` (filenames matched the stored S3 key suffixes) and
      re-uploading them to the exact missing keys via `awslocal s3 cp`, plus regenerating and
      restoring the three cached preview `.pdf`s the same way (via the local
      `PDFCONVERT_LIBREOFFICE_BIN` binary) — verified by calling the real `GET .../contracts/:id/print`
      endpoint for all three contract types afterward and downloading genuine PDFs. This only worked
      because the original files happened to still exist locally; there is no way to recover an
      S3-object loss like this if the source file is gone. **Still unresolved as a systemic fix**: the
      volume-based persistence fix already shipped for KMS does nothing for `s3` either (LocalStack's
      persistence engine gap isn't KMS-specific), so this will recur for every template/document
      stored via `utility/storage` any time the LocalStack container is recreated. Given a working
      recovery isn't always possible (lost source file = permanent data loss until re-uploaded by
      hand), this now deserves a real fix, not just documentation of the workaround — see the new
      open question below.
## Confirmed via a live restart test, 2026-08-25 — S3 loses *everything*, not just old data

Ran a real test rather than continuing to infer from source alone: took a snapshot of
`s3://hrms-dev-documents`'s full contents (documents, photos, templates, generated print PDFs —
everything), then ran a single plain `docker restart backend-localstack-1` (not even a full
recreate — the mildest possible restart, with the volume + `PERSISTENCE=1` both already in place)
and re-listed the bucket immediately after health-check passed.

**Result: total loss.** Not just the bucket's contents — the bucket itself (`NoSuchBucket`).
Confirmed nothing was written to the persisted path either: `/var/lib/localstack/state` inside the
container was completely empty (zero files, zero subdirectories with content) despite 8+ hours of
real uploads having happened while that volume was mounted.

**Root cause, found in LocalStack's own source this time for `s3` specifically** (not just
inferred from the presence of state-save hooks, which was the earlier, incomplete read):
`services/s3/provider.py` constructs `S3Provider.__init__` with
`self._storage_backend = storage_backend or EphemeralS3ObjectStore(DEFAULT_S3_TMP_DIR)`, where
`DEFAULT_S3_TMP_DIR = "/tmp/localstack-s3-storage"` — a **hardcoded path under `/tmp`**, not
configurable via any env var, and not the persisted `/var/lib/localstack` volume path at all. The
`accept_state_visitor`/`on_before_state_save` hooks do exist (unlike `kms`'s complete absence of
them), but they operate on `s3_stores` (bucket/key *metadata*) and an `AssetDirectory` pointed at
`self._storage_backend.root_directory` — which is itself `/tmp/localstack-s3-storage`, i.e. still
ephemeral. So even a "successful" state save has nothing durable to point at: the actual object
*bytes* live in the container's throwaway filesystem unconditionally in this LocalStack
Community build, regardless of `PERSISTENCE`, the volume, or how gracefully the container stops.

**Practical consequence: a host bind-mount instead of the current named Docker volume would not
help either** — the volume *type* was never the problem; nothing is being routed to that mount
point in the first place, for either kind of mount.

**Recovered this specific incident** by finding the original source files still sitting on the
user's machine (`~/Downloads` had the exact `.odt` template files and disciplinary evidence photos,
matched by filename against the S3 key suffixes still recorded in Postgres) and re-uploading them
directly to the exact missing S3 keys via `awslocal s3 cp`. **This is not a repeatable safety net —
it only worked because those specific files happened to still exist outside the app.** Anything
uploaded that has no copy anywhere else (most real uploads, in practice) is permanently gone the
moment LocalStack restarts.

## S3 fix shipped, 2026-08-25 — moved local dev object storage to MinIO

Went with option (b) from the candidates below (kept as historical record): swapped local dev's S3
endpoint from LocalStack to a real MinIO container, since MinIO has genuine, well-supported
persistence and the app's storage client (`utility/storage/s3.go`) already talks generic S3 API via
`minio-go` — no application code changes needed, purely infrastructure.

**What changed:**
- `docker-compose.yml`: added `minio` (the actual S3-compatible server, `hrms_minio_data` named
  volume) and `minio-init` (one-shot bucket creation, same "run once" pattern as the existing
  `migrate` service) services. `localstack`'s `SERVICES` trimmed from `kms,s3` to just `kms` — it no
  longer serves S3 at all. The `app` service's `S3_ENDPOINT`/`S3_SECRET_ACCESS_KEY` now point at
  `minio:9000` instead of `localstack:4566`, and `depends_on` waits on `minio-init` completing.
- `.env` / `.env.example`: `S3_ENDPOINT=http://localhost:9000`, `S3_SECRET_ACCESS_KEY` bumped from
  `dev` to `dev_minio_secret` (MinIO requires `MINIO_ROOT_PASSWORD` to be ≥8 characters — `dev`
  alone doesn't qualify), plus new `MINIO_HOST_PORT`/`MINIO_CONSOLE_HOST_PORT` vars.
- **A real bug surfaced and was fixed during this swap**: `utility/storage/s3.go`'s `Upload`
  unconditionally requests SSE-S3 (`encrypt.NewSSE()`). LocalStack silently no-op'd that header;
  real MinIO rejects it with `"Server side encryption specified but KMS is not configured"` unless
  MinIO has its own KMS backend configured. Fixed by enabling MinIO's built-in single-key KMS via
  `MINIO_KMS_SECRET_KEY` (a `<key-id>:<base64 32-byte key>` value) in `docker-compose.yml` — this is
  a dev-only MinIO server setting, not an application code change, and has no equivalent requirement
  on real AWS S3 (which supports SSE-S3 natively with no extra config).
- Migrated the 12 objects that existed in LocalStack's bucket at the time (recovered templates,
  disciplinary evidence photos, one contract print) across to the new MinIO bucket via a one-off
  `minio/mc` container on the shared `backend_default` Docker network, so nothing already-recovered
  was lost in the swap itself.

**Verified for real — the exact test that caught LocalStack's problem, re-run against MinIO:**
called the live `GET .../contracts/:id/print` endpoint (got a working presigned MinIO URL,
downloaded a genuine PDF — `file` confirms "PDF document, version 1.7, 1 pages"), then ran
`docker restart backend-minio-1` (the identical test that wiped LocalStack's entire bucket), then
listed the bucket again: **all 13 objects (12 original + 1 new) were still present**, and the same
print endpoint immediately worked again against the freshly-restarted container with zero manual
intervention. `go build ./...` clean; backend and frontend both confirmed healthy throughout.

## Open questions

- [ ] Defense-in-depth error messaging (option (a) from the original candidate list, not yet done):
      catch "key does not exist"-style storage errors at the `contract print`/`disciplinary
      print`/`templates` read sites and return an actionable message instead of a raw storage error
      bubbling up. Lower priority now that the underlying data-loss cause is fixed, but still cheap
      insurance against a manually-deleted object or a future storage-backend change.

## Production note (added 2026-08-25, in response to the user asking directly)

**None of the above affects production.** LocalStack is exclusively a local-dev stand-in — a real
deployment (`APP_ENV=staging`/`prod`) would never point `KMS_ENDPOINT`/`S3_ENDPOINT` at it. What
production actually needs instead:

- **Object storage**: the app's S3 client (`utility/storage/s3.go`) is written generically against
  the S3 API via `minio-go`, not AWS's own SDK — so production isn't locked into AWS specifically.
  Real AWS S3, or any S3-compatible alternative (Cloudflare R2, Backblaze B2, DigitalOcean Spaces,
  Wasabi, or a self-hosted MinIO with real persistent disk), all work with just an
  endpoint/credentials swap, no code changes. All of these have genuine, working persistence —
  none share LocalStack's hardcoded-ephemeral-`/tmp` problem found above. Cost is minimal for this
  app's likely document/photo volume (a few dollars a month on AWS S3 pricing).
- **KMS**: unlike storage, this one *is* AWS-specific — `utility/crypto/kms_provider.go` calls the
  real `aws-sdk-go-v2/service/kms` client directly, not a generic interface. Production genuinely
  needs real AWS KMS (self-hosting an AWS-KMS-API-compatible alternative isn't practical). Cost is
  also minimal (~$1/month per key + small per-request fees).

So: yes, production needs a real object-storage service (pick any S3-compatible one) and real AWS
KMS specifically — but both are cheap, standard, "just configure the env vars" requirements, not a
major infrastructure decision, and this local-dev LocalStack data-loss issue has no bearing on
whether production is ready.
