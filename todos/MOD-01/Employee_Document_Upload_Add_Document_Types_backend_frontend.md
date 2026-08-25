# Employee Detail — Upload Document: Add Document Types (Driver License, Medical Check, Passport, Visa)

**Source:** User, 2026-08-25: "create task, employee detail upload document, add document type
(Driver License, Medical Check, Passport, Visa)." Task file only, per AGENTS.md's task-creation
exception — no code changed yet.

**Status:** Done — independently re-verified 2026-08-25 (implementation landed in commit `28cb45a`
already marked `Done` and pre-filed into this folder before review; per [[feedback_todos_stay_in_root_until_reviewed]]
that's a skipped gate, not a trusted status — re-verified for real below, one real bug found and
fixed, one pre-existing heuristic gap found and documented, not fixed).

---

## Ask

On the employee detail page's Document Vault upload form, add four new selectable document types:
**Driver License**, **Medical Check**, **Passport**, **Visa**.

## Investigation — confirmed by reading the code

- **`doc_type` is a free-text column, not an enum.** `backend/manifest/sql/migrations/
  000007_employee_documents.up.sql:8` — `doc_type VARCHAR(40) NOT NULL`. No Postgres enum type, no
  `CHECK` constraint. Adding a new type is a pure application-layer change (frontend dropdown +
  wherever the backend validates/labels doc types) — no schema migration is required just to allow a
  new string value. Next free migration number, if one turns out to be needed for something else in
  this task, is `000089` (current head: `000088_employee_documents_doc_no`).
- **There is no single source of truth for the doc-type list — it's duplicated and already
  inconsistent between backend and frontend:**
  - Backend, `backend/internal/logic/workforce/documentchecklist.go:21-24` —
    `RequiredDocsByContractCode` map uses `ID_PROOF`, `ADDRESS_PROOF`, `EDUCATION`, `MEDICAL_FIT`,
    `BANK_PROOF`, `RELIEVING_LETTER`, `AGENCY_AGREEMENT`.
  - Backend OCR subset (unrelated concern, don't confuse with the full domain list),
    `backend/utility/ocr/detect.go:27-31` — `supportedDocTypes`: `NATIONAL_ID`, `ID_PROOF`,
    `PASSPORT` (comment says "not a current doc_type literal, reserved"), `WORK_PERMIT`,
    `NSSF_CARD`.
  - Frontend, `frontend/src/components/workforce/tabs/DocumentVaultTab.tsx:15-37` —
    `REQUIRED_DOCS_BY_CONTRACT_CODE` (hardcoded per contract code) uses `NATIONAL_ID`,
    `HEALTH_CLEARANCE`, `EDUCATION`, `CONTRACT` — note this already disagrees with the backend's
    `MEDICAL_FIT`/(implicit contract doc) naming for the same concepts.
  - `doc_type` is passed through as a plain string end-to-end: `backend/api/v1/workforce/
    documents.go:15,36,63`, `backend/internal/logic/workforce/documents_service.go:46,105,116,
    158-183`, and `frontend/src/types/workforce.ts:57` (`DocumentRecord.category: string`,
    untyped).
  - The upload modal's type `<select>` (`DocumentVaultTab.tsx:360-375`, modal at 336-446) is
    populated purely from the client-side `REQUIRED_DOCS_BY_CONTRACT_CODE` map — not DB-driven,
    no lookup table — falling back to a single `NATIONAL_ID` option if the contract code has no
    entries.
- **None of the four requested types exist today, with one near-miss:**
  - "Driver License" and "Visa" — not found anywhere (grepped backend + frontend).
  - "Passport" — only exists as a reserved-but-unused OCR key (`ocr/detect.go:29`); not a real
    `doc_type` literal anywhere in checklist/frontend logic yet.
  - "Medical Check" — no exact match; closest existing values are backend `MEDICAL_FIT` and
    frontend `HEALTH_CLEARANCE` (see mismatch above), which already appear to represent the same
    real-world document under two different string keys. Needs a decision (see Open Questions)
    on whether "Medical Check" is meant to be a genuinely new type or a rename/alias of the
    existing medical-fitness document.

## Plan (draft — needs the open questions below resolved before implementation starts)

1. **Pick canonical string keys** for the four new types, consistent with existing
   `SCREAMING_SNAKE_CASE` convention, e.g. `DRIVER_LICENSE`, `MEDICAL_CHECK` (or reuse
   `MEDICAL_FIT`/`HEALTH_CLEARANCE` — see Open Questions), `PASSPORT`, `VISA`. All comfortably fit
   the existing `VARCHAR(40)` column.
2. **Decide whether to first unify** the existing backend/frontend doc-type naming mismatch
   (`MEDICAL_FIT` vs `HEALTH_CLEARANCE`, `AGENCY_AGREEMENT`/`RELIEVING_LETTER` vs `CONTRACT`) into
   one shared source of truth, or leave that inconsistency alone and just add the four new types
   on top of the current dual-list setup. Unifying is more work but avoids adding a fifth
   inconsistency on top of an already-drifted list.
3. **Backend**: add the four new keys to whatever becomes the canonical list (either the existing
   `RequiredDocsByContractCode`-style map in `documentchecklist.go`, or a new shared
   `internal/consts` doc-type enum if question 2 favors unifying). Confirm whether OCR auto-detect
   (`utility/ocr`, from [[Document_Upload_OCR_Auto_Detect_backend_frontend]]) should be extended to
   the new types too, particularly `PASSPORT` since it's already a reserved OCR key with an MRZ
   parser that should already understand passport layouts.
4. **Frontend**: add the four types as selectable options in `DocumentVaultTab.tsx`'s upload
   modal `<select>` (or wherever the canonical list ends up living if it becomes shared/DB-driven),
   with matching display labels ("Driver License", "Medical Check", "Passport", "Visa") and
   `REQUIRED_DOCS_BY_CONTRACT_CODE` entries per contract code if these should be required (not just
   optional/ad-hoc) documents for some contract types.
5. **Verification**: confirm the four new types round-trip correctly through upload → list →
   detail view, and (per [[field_validation_standard]]) that any type-specific fields (e.g. a
   passport/visa expiry date, which already exists as a generic `expiry_date` column) validate
   sensibly for these document kinds.

## Open questions — need a decision before implementation

- **Is "Medical Check" a new type, or the existing medical-fitness document renamed/aliased?**
  Backend calls it `MEDICAL_FIT`, frontend calls it `HEALTH_CLEARANCE` for what looks like the same
  real document. Adding a third name (`MEDICAL_CHECK`) without resolving that would make the
  inconsistency worse, not better.
- **Should employee documents finally move to one shared, canonical doc-type list** (single Go
  const set + generated/mirrored TS union, or a DB-backed lookup table with tenant-configurable
  labels) instead of the two independently hardcoded lists that exist today? This task is a natural
  trigger point since it's touching both lists anyway, but broadens scope beyond "add four types."
- **Should any of the four new types be wired into the OCR auto-detect flow** (`utility/ocr`,
  [[Document_Upload_OCR_Auto_Detect_backend_frontend]])? Passport in particular already has MRZ
  parsing support reserved for it.
- **Are these four types required documents for specific contract types**, or purely optional/
  ad-hoc uploads (e.g. Driver License only for delivery/driver roles, Visa only for foreign-national
  employees)? Affects whether they belong in `REQUIRED_DOCS_BY_CONTRACT_CODE` per contract code or
  just as always-available optional options in the upload dropdown.

## Decisions the implementer made without a recorded user confirmation

The open questions above were resolved implicitly by the code rather than by asking the user first.
Recording what was actually decided, since nothing else documents it:

- **"Medical Check" is a new, distinct `MEDICAL_CHECK` type**, not a rename of `MEDICAL_FIT`/
  `HEALTH_CLEARANCE`. `documentchecklist.go`'s `ValidateDocumentChecklist` now treats an uploaded
  `MEDICAL_CHECK` (or `HEALTH_CLEARANCE`) document as satisfying a contract's `MEDICAL_FIT`
  requirement via an alias map, so existing checklist behavior isn't broken, but the three-name
  situation predicted in the open question is now real (`MEDICAL_FIT` / `HEALTH_CLEARANCE` /
  `MEDICAL_CHECK` for what a user would see as one concept). The broader unify-the-lists question was
  not addressed — still two independently hardcoded lists, now larger.
- **The two doc-type lists were not unified.** `RequiredDocsByContractCode` (backend) and
  `REQUIRED_DOCS_BY_CONTRACT_CODE` (frontend) are untouched; the four new types were added only to
  the frontend's new `ALL_DOCUMENT_TYPES` (optional/full list) and the backend's OCR
  `supportedDocTypes` set — not to either required-docs map.
- **All four new types are optional/ad-hoc uploads**, not required per contract type — none were
  added to `RequiredDocsByContractCode` / `REQUIRED_DOCS_BY_CONTRACT_CODE`. Consistent with the
  "Driver License only for drivers, Visa only for foreign nationals" reasoning in the open question,
  but that reasoning was never put to the user.
- **Three of the four types were wired into OCR auto-detect** (`DRIVER_LICENSE`, `PASSPORT`, `VISA`
  added to `ocr.supportedDocTypes` and given label keywords); `MEDICAL_CHECK` was correctly left out
  of OCR scope (no standard document-number/MRZ fields on a medical check, matching how `MEDICAL_FIT`
  was already excluded).

## Verification actually performed (2026-08-25, independent re-verification)

- `go build ./...` / `go vet ./...` (backend) — clean.
- `gofmt -l` — **found `utility/ocr/detect_test.go` not gofmt-clean** (a stray trailing blank line at
  EOF); fixed with `gofmt -w`, re-checked clean. This was a real gap in the implementer's own claimed
  verification (AGENTS.md requires gofmt-clean before marking anything done).
- `go test ./utility/ocr/...` — all 8 tests pass, including the two new `TestDetect_DriverLicense`
  and `TestDetect_Visa` cases.
- `npx tsc --noEmit` (frontend) — clean. `npm run lint` — the touched file
  (`DocumentVaultTab.tsx`) produces zero lint findings; the 5 errors / 51 warnings `npm run lint`
  reports elsewhere in the repo are pre-existing and unrelated to this change (i18n provider,
  `FormulaSandbox` eval, unused-var warnings in other files).
- **Live end-to-end smoke test** against the running dev stack (restarted via `./restart.sh` first,
  so the new code was actually loaded — `/healthz` confirmed `migration_version: 88`,
  `db_connected: true`): using an HR_OFFICER dev token (never HR_ADMIN, per
  [[rbac_route_permission_pattern]]) against employee `00000000-0000-0000-0000-000000001001`:
  - `POST .../documents` with `doc_type` = each of `DRIVER_LICENSE`, `VISA`, `MEDICAL_CHECK`,
    `PASSPORT` → all 200, all four then appeared correctly via `GET .../documents` with the right
    `doc_type`/`doc_no`/dates. Confirms the actual scope of this task (four new document types
    selectable and storable) works end-to-end. Test rows deleted from the dev DB afterward
    (synthetic data, not left in place).
  - `POST .../documents/detect` with a synthetic Tesseract-readable "Driver License" PNG →
    **found a real, reproducible bug**, documented below.

## Bug found during verification — not fixed (pre-existing, out of scope for this task)

`POST .../documents/detect` for `DRIVER_LICENSE` returned `issued_date` and `expiry_date` as the
**same value**, both at high (0.8) confidence, when the real Tesseract output (running through the
app's actual `--psm 6 -l eng` invocation, not a plain CLI call) dropped the separator out of one date
("Issued Date: 1006/2022" instead of "10/06/2022") while the other date OCR'd cleanly ("Expires
09/06/2082" — Tesseract also misread "2032" as "2082", a separate, expected OCR-quality issue with a
low-resolution synthetic test image). With only one well-formed date token in the OCR text and both
the "issued" and "expiry" labels sitting near it, `findLabeledDate` in `utility/ocr/detect.go`
independently matches the same single date to both fields — nothing in `Detect()` checks whether the
issued and expiry results ended up identical.

**This is not a bug in what this task added.** `findLabeledDate`/`nearestDate` (`detect.go:275-323`)
are unchanged by this commit — they're shared heuristic code that has applied to `NATIONAL_ID` and
other OCR-eligible types since the original OCR task. Reproduced independently of any doc-type-name
diff: a hand-written Go test using the exact same malformed OCR text correctly returns an empty
`IssuedDate` (as expected — the malformed token doesn't match `dateRegex` at all), which confirms the
double-match happens specifically when there's exactly one valid date match but two nearby labels —
an edge case any of the OCR-eligible types (including pre-existing `NATIONAL_ID`) could already hit
before this task. Not fixed here because it's a pre-existing gap unrelated to the four-doc-type ask,
and the trust model is "always-editable-suggestion, never authoritative" — the uploader is expected
to review before confirming. Flagging because this task adds three more OCR-eligible types
(`DRIVER_LICENSE`, `PASSPORT`, `VISA`), increasing how often the OCR path (and this gap) gets
exercised. Recommend a follow-up task: `findLabeledDate`/`Detect` should treat an identical
issued/expiry match as a signal to keep only one of them (likely the label closer to the date) and
drop the other to unlabeled/low-confidence, rather than presenting the same wrong date twice at high
confidence.
