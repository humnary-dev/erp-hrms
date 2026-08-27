# Mock Employee Photo — Dev Seed Data

**Source:** User, 2026-08-27: "create task to mock employee photo."

**Status:** Done

---

## Ask

Give seeded dev employees fake profile photos, so features that render `employee.photoUrl` (e.g.
the avatar-in-list task) have real data to render against instead of every row falling back to the
no-photo placeholder.

## Implementation

- New standalone command: `backend/hack/seed-photos/main.go`
  - Run after `go run ./hack/seed` with MinIO up:
    `cd backend && set -a && source .env && set +a && go run ./hack/seed-photos`
  - Refuses `APP_ENV` of staging/prod/production (same guard as `hack/seed`).
- Generates 64×64 solid-color PNGs in-memory (`image`/`image/png` stdlib only); color is
  deterministic from employee id (FNV hash → RGB).
- Uploads via `storage.Upload` using the same object-key convention as `UploadPhoto`:
  `tenants/{tenant_id}/employees/{employee_id}/photo/{uuid}-mock.png`.
- Writes `photo_url` through `dbkit.Model` inside `dbkit.TransactionAsRole` — required because
  `photo_url` is in `consts.EncryptedFields`; a raw SQL UPDATE would store plaintext and break
  decrypt-on-read (same class of bug as seeded `national_id`/`mobile_primary`).
- Skips every 5th employee (clears `photo_url`) so list UI exercises both photo and fallback paths.
- Verified locally: `uploaded=44 skipped_no_photo=10`; list API returns decrypted object keys;
  `GET /employees/:id/photo` presigns a fetchable 64×64 PNG; every-5th employee returns
  "employee has no photo".

## Open questions (resolved for v1)

- [x] Separate `hack/seed-photos` command (not folded into `hack/seed`).
- [x] Mix: skip every 5th employee.
- [x] Solid-color squares (no font/initials rendering).
