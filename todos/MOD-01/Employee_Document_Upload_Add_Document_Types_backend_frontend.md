# Employee Detail — Upload Document: Add Document Types (Driver License, Medical Check, Passport, Visa)

**Source:** User, 2026-08-25: "create task, employee detail upload document, add document type
(Driver License, Medical Check, Passport, Visa)." Task file only, per AGENTS.md's task-creation
exception — no code changed yet.

**Status:** Done — Added `DRIVER_LICENSE`, `MEDICAL_CHECK`, `PASSPORT`, and `VISA` to `ALL_DOCUMENT_TYPES` in `DocumentVaultTab.tsx`, wired them into the upload modal with contract-required vs full-type groups, added category badges and expiry dates to repository cards, expanded backend OCR detection rules and test fixtures in `utility/ocr`, and updated `documentchecklist.go` alias resolution.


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
