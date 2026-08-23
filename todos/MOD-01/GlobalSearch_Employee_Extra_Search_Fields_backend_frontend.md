# Global Search — Employee Search: Add Phone/ID/NSSF/Other-Name Matching

**Source:** Conversation request, 2026-08-23. User asked for Global Search's employee matching to also cover `telephone1`, `telephone2`, `nationalNo`, `nssfNo`, `name`, `otherName`.

**Status (2026-08-23):** Backend shipped. Decisions made in conversation: (1) exact-match via hash columns for `mobile_primary`/`mobile_secondary`/`national_id` (Open Question 1, option (a)); (2) "otherName" was a misnomer for `preferred_name`, which already exists on `employees` and just needed wiring into search (Open Question 2 resolved — not the contract's `other_name`, no new column needed). Frontend section below is still open (no display change was requested).

---

## Current state

Employee free-text search is one query param (`search`) threaded end-to-end:

- Frontend: `GlobalSearch.tsx:83-92` debounces the query 250ms and calls `fetchEmployees({ search: debouncedQuery, page_size: 8 })` (`frontend/src/lib/api/employees.ts:67-70`). `EmployeeListQuery.search` (`frontend/src/lib/api/types.ts:434-459`) already forwards whatever the user types verbatim — no frontend type change needed to widen what `search` matches server-side.
- Backend: `EmployeeListReq` embeds the shared `ListQuery.Search` (`backend/api/v1/workforce/common.go:33-39`) straight through the controller (`internal/controller/workforce/employees.go:18-20`) into `employee_registry_service.go:39-49`:
  ```go
  opts := dbkit.ListOptions{
      SearchColumns: []string{"full_name", "emp_code", "badge_no"},
      ...
  }
  ```
- `dbkit.Lister.filtered` (`internal/dbkit/pagination.go:118-131`) turns `SearchColumns` into `(col1 ILIKE '%q%' OR col2 ILIKE '%q%' OR ...)`. Adding a plaintext column to employee search is exactly: add its name to that slice. That's the whole mechanism for the cheap half of this task.

## Field mapping — requested name → real column

| Requested | Real column | Encrypted? | In `SearchColumns` today? | In list SELECT whitelist today? |
|---|---|---|---|---|
| `name` | `full_name` | No | **Yes** (already works) | Yes |
| `nssfNo` | `nssf_no` (added `000049_employee_identity_extension`) | No | No | No — also missing from `employeeListFields` (`employee_registry_service.go:31-37`), though already returned on `EmployeeDetail.NssfNo` (`employees.go:68`) |
| `telephone1` | `mobile_primary` | **Yes** (AES-256-GCM, `consts.EncryptedFields`, `internal/consts/pii.go:7-17`) | No | — |
| `telephone2` | `mobile_secondary` | **Yes** | No | — |
| `nationalNo` | `national_id` | **Yes** | No | — |
| `otherName` | **Does not exist on `employees`.** `other_name` only exists on `tbl_employment_contract`/`tbl_employee_contract` (migration `000045`), surfaced today as `EmployeeContractBrief.OtherName` (`employees.go:87`) — a property of the linked contract, not the employee row. | n/a | n/a | n/a |

---

## Open Design Questions — resolve before implementation

### 1. `mobile_primary` / `mobile_secondary` / `national_id` can't be `ILIKE`-searched as-is
These three are envelope-encrypted at rest (`internal/dbkit/crypto_hook.go` encrypts on insert/update, decrypts on select). The cipher (`utility/crypto/envelope.go:27-52`) uses a **fresh random nonce every write**, so the same plaintext produces different ciphertext every time — a SQL-side `national_id ILIKE '%...%'` runs against ciphertext and can never match, by construction, not as a partial-coverage nuance.

The codebase already hit this for duplicate-detection (`internal/logic/workforce/duplicate.go:12-48`) and worked around it two different ways:
- `national_id` has `national_id_hash` (`VARCHAR(64) UNIQUE`, deterministic SHA-256 via `utility/crypto/hash.go`) for **exact-match only** lookups — not substring search.
- `mobile_primary` has **no hash column at all**; `duplicate.go`'s own comment says as much and falls back to pulling active employees and comparing after decrypt-on-select, explicitly flagged there as "fine at typical single-tenant headcounts, would need a hash column if that ever changes."

Two ways to give Global Search access to these fields, with different tradeoffs — **pick one before starting the backend task below**:
- **(a) Exact-match via hash columns.** Add `mobile_primary_hash`/`mobile_secondary_hash` (same deterministic-SHA-256 pattern as `national_id_hash`) via migration, reuse `national_id_hash` for `national_id`. Fast (indexed equality), but only matches when the user types the *complete* phone/ID — no partial-substring search, unlike `full_name`/`emp_code` today. Search UX becomes inconsistent (some fields substring-match, some require exact value) unless that's called out in the UI.
- **(b) App-level decrypt-and-scan**, same shape as `duplicate.go`'s existing fallback: pull a bounded candidate set (e.g. active employees for the tenant), decrypt `mobile_primary`/`mobile_secondary`/`national_id` in Go, substring-match in application code, merge with the SQL-side hits from `full_name`/`emp_code`/`badge_no`/`nssf_no`. Preserves substring-search UX but costs a full decrypt pass over the candidate set per keystroke — needs a size cap (e.g. only run this path once `full_name`/`emp_code` SQL search returns fewer than N hits, or only for tenants under some headcount) to avoid it becoming the dominant cost of every Global Search query.

**No recommendation made here** — (a) is cheap and consistent with the existing `national_id_hash` precedent but changes what "search" means for these fields (exact vs. substring); (b) preserves UX but adds real per-keystroke decrypt cost. This is a product/perf tradeoff, not a code-shape question — needs a call before Backend Task 2 below is scoped.

### 2. `otherName` doesn't exist on `employees` — which of two things was meant?
- **(a) A new employee-level nickname/alias column** (`employees.other_name`) — if the ask is "let me find an employee by their Khmer/alternate name," this needs a new migration adding the column to `employees` itself (not encrypted — the existing `other_name` on contracts/positions/grades isn't in `consts.EncryptedFields` either, so no PII-envelope precedent to break here), plus wiring it into insert/update paths wherever an employee record is created/edited.
- **(b) The linked contract's existing `other_name`** (`EmployeeContractBrief.OtherName`, already returned today) — if the ask is really "the other_name already shown against an employee's contract should be searchable," this is a join into `tbl_employment_contract`/`tbl_employee_contract` from the employee list query, not a new column.

These are materially different amounts of work (one is a schema change touching every employee create/edit path, the other is a join). **Confirm which was intended before starting Backend Task 3.**

---

## Backend — Shipped 2026-08-23

### Backend Task 1 — `nssf_no` / `preferred_name` into search — done
- [x] Added `"nssf_no"`, `"preferred_name"` to `SearchColumns` (`employee_registry_service.go:41`, `preferred_name` was already selected but never searched).
- [x] Added `"nssf_no"` to `employeeListFields` and to `EmployeeListItem` (`api/v1/workforce/employees.go`) plus its mapping in `employee_registry_mapping.go` — it was already on `EmployeeDetail`, just missing from the list/search path.

### Backend Task 2 — `mobile_primary` / `mobile_secondary` / `national_id` into search — done
**Resolved: option (a), exact-match via hash columns.**
- [x] Migration `000072_employee_mobile_hash_columns` adds `mobile_primary_hash`/`mobile_secondary_hash` (`VARCHAR(64)`, indexed, not unique — unlike `national_id_hash`, since sharing a phone number is expected) plus a down migration.
- [x] Extended `dbkit`'s shared list mechanism rather than special-casing this one endpoint: `ListOptions.ExactMatchColumns` + `ListParams.SearchExact` (`internal/dbkit/pagination.go`) let `Lister.filtered` OR exact-equality clauses into the same search expression as the `ILIKE` ones, keyed off a caller-precomputed value (dbkit stays crypto-agnostic). Reusable by any other table that ends up needing the same encrypted-column-search pattern.
- [x] `employee_registry_service.go`: `ExactMatchColumns: []string{"national_id_hash", "mobile_primary_hash", "mobile_secondary_hash"}`, `SearchExact` computed via new `employeeSearchExact()` (wraps `crypto.HashForLookup`, mirrors `national_id_hash`'s existing scheme).
- [x] `Create` now also sets `mobile_primary_hash`/`mobile_secondary_hash` alongside the existing `national_id_hash` (new `mobileHashOrNil` helper in `util.go` for the optional secondary field). `Patch` recomputes both hash columns whenever `mobile_primary`/`mobile_secondary` change, so an edited phone number doesn't go stale in search — verified via manual PATCH test (old number stopped matching, new one matched immediately).
- [x] `hack/backfill-mobile-hash` + `workforce.BackfillMobileHashes` (one-time-per-environment, same shape as `hack/kms-bootstrap`/`hack/retention-purge`): decrypts existing employees' `mobile_primary`/`mobile_secondary` via `dbkit`'s select hook and populates the hash columns for rows created before migration `000072`. Run once per environment after applying the migration.
- **Known gap, not introduced by this change:** `dev_seed.sql` inserts `mobile_primary`/`national_id` as raw plaintext via direct SQL, bypassing the app's encrypt-on-insert hook entirely (pre-existing, separate from this task — surfaced earlier in this same conversation as the "message authentication failed" decrypt errors). Running the backfill against seed data hashes an empty string for every seeded employee (decrypt-on-select fails and nulls the field, same root cause), so seed employees aren't phone/ID-searchable until that seed bug is fixed independently. Verified the real create/search/patch path end-to-end instead, using a freshly created employee through the actual API (properly encrypted), then deleted it.

### Backend Task 3 — `preferred_name` (clarified from "otherName") — done
**Resolved in conversation: the ask was `preferred_name`, not a new column or the contract's `other_name`.** `preferred_name` already existed on `employees`, already in `employeeListFields`/`EmployeeListItem`/mapping and Create/Patch — the only gap was search, closed by Task 1 above. No migration, no new column.

### Verification
- `go build ./...`, `go vet ./...`, `go test ./...` all clean.
- Manual API test (HR_ADMIN dev-token): created an employee with distinct `mobile_primary`/`mobile_secondary`/`national_id`/`preferred_name`, patched in `nssf_no`. Confirmed via `GET /employees?search=...`: exact hits on full phone numbers, national ID, full `nssf_no` substring, `preferred_name`, `full_name`; correctly **missed** on partial phone/national-ID substrings (expected — exact-match only) and on unrelated terms. Patched `mobile_primary` to a new number and confirmed the old number stopped matching while the new one matched immediately. Cleaned up the test employee afterward.

---

## Frontend — Task Breakdown (Completed)
- [x] **Micro-Task 1: DTO & Mapper Sync** (`types.ts` & `mappers.ts`)
  - Added `nssf_no?: string` to `EmployeeListItemDTO` in `frontend/src/lib/api/types.ts`.
  - Added `nssfNo: dto.nssf_no` to `mapListFields` in `frontend/src/lib/api/mappers.ts`.
- [x] **Micro-Task 2: Global Search Visual Match Badges & Contextual Info** (`GlobalSearch.tsx`)
  - Added `matchBadge?: string` property to `SearchResultItem`.
  - Added real-time match detection for `mobilePrimary` (`Tel: ...`), `nssfNo` (`NSSF: ...`), `badgeNo` (`Badge: ...`), and `preferredName` (`Alias: ...`).
  - Added badge UI alongside Category badge in Global Search dropdown results.
  - Included phone / contact details in subtitle when present and updated input placeholder to `Search employee (code/name/phone/NSSF/badge), dept, plant, policy...`.

---

## Explicitly Not Changing
- `full_name`/`emp_code`/`badge_no` matching — already live, untouched by this doc.
- No changes to Global Search's non-employee categories (departments, plants, etc.) — out of scope, covered by `GlobalSearch_CoreShared_RecordLevel_Integration_backend_frontend.md`.
