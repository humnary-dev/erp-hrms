# Local Dev — Replace LocalStack-Backed KMS Auto-Heal With a Static Dev DEK

**Source:** Follow-up from `todos/MOD-01/Local_Dev_KMS_LocalStack_Alias_Not_Found_backend.md`'s
"Recurrence, 2026-08-29" section — filed as its own task per that section's recommendation, not
folded into the existing (Done) todo since this is a deliberate design change, not a bug fix.

**Status:** Done — implemented 2026-08-29

## Problem

`utility/crypto/kms_provider.go`'s dev auto-heal (see the linked todo for full history) keeps the
app from hard-erroring when LocalStack's KMS state resets, but every reset silently mints a brand
new random DEK with no continuity from the last one — anything encrypted under the previous key
becomes permanently undecryptable. This was believed to only recur on deliberate LocalStack
container restarts; the 2026-08-29 recurrence showed the auto-heal warning firing **5 times in one
work session at a ~10min cadence**, with no container restart involved, corrupting `national_id`/
`mobile_primary` dev-DB-wide each time. In practice this makes any PII field entered in local dev
liable to silently go blank within roughly 10 minutes unless someone happens to re-run
`hack/kms-bootstrap` + update `.env` + restart in between.

## Decision (2026-08-29)

Option **(a)**: a single fixed 32-byte dev key shared across all dev machines, checked into
`.env.example` as `KMS_WRAPPED_DEK=aHJtcy1sb2NhbC1kZXYtc3RhdGljLWRlay1rZXktMDE=` (base64 of
`hrms-local-dev-static-dek-key-01`). Acceptable for local dev; mutual decryptability if DBs were
copied is unlikely and not a concern here.

## What shipped

- `utility/crypto/kms_provider.go`: `APP_ENV=dev` (or unset) uses `KMS_WRAPPED_DEK` as a base64 raw
  32-byte AES key directly — no KMS client, no LocalStack, no auto-heal. Staging/prod unchanged (real
  KMS `Decrypt` only).
- `utility/crypto.DevStaticDEKBase64`: shared constant for `.env.example`, docker-compose default,
  and testutil.
- `hack/kms-bootstrap`: default prints the static dev key; `--via-kms` retains the old KMS-wrapped
  flow for staging/prod.
- `.env.example`, `docker-compose.yml`: default static key; app no longer `depends_on: localstack`.
- `internal/testutil/testutil.go`: uses static DEK instead of per-run LocalStack KMS bootstrap.
- Removed `bootstrapDevDataKey` and all auto-heal paths (grep-confirmed zero remaining matches).

**Migration for existing dev `.env` files:** replace `KMS_WRAPPED_DEK` with the value from
`.env.example`. PII encrypted under a prior KMS/auto-healed key epoch is not recoverable — re-enter
via Edit or re-run `hack/fix-plaintext-pii` after updating `.env`.

## Explicitly not doing here

- Not touching the real AWS KMS path used outside `APP_ENV=dev` — production is unaffected either
  way (see the linked todo's "Production note").
- Not attempting to make LocalStack's KMS itself persistent — already proven impossible in this
  LocalStack Community build (see the linked todo's investigation).
