# Import Employee — Accept Common Synonyms/Case for Enum Columns (Sex, Marital Status)

**Source:** User, 2026-08-29, verbatim: *"create task import employee let say sex 'M' can also
reprent 'Male', 'Married' also 'MARRIED'."*

**Status:** Done

---

## Current state — confirmed by reading the code

`bulkImportRowToCreateReq` (`backend/internal/logic/workforce/employee_registry_bulk.go:145-176`)
passes the raw CSV cell straight through for both enum columns, with zero normalization:

```go
Gender:        row["gender"],
MaritalStatus: row["marital_status"],
```

These land directly on `EmployeeCreateReq`'s validator tags (`api/v1/workforce/employees.go`):

- `Gender string \`v:"in:MALE,FEMALE,OTHER"\``
- `MaritalStatus string \`v:"in:SINGLE,MARRIED,DIVORCED,WIDOWED"\``

`gvalid`'s `in:` rule is an **exact, case-sensitive string match** against that list — no trimming,
no case-folding, no synonym handling. So today, a CSV cell of `M`, `Male`, or `male` all fail
validation the exact same way a typo would, and the row errors out
(`processBulkImportRows` → `svc.Create` returns the validator error, row gets logged in
`error_report`). Confirmed this is genuinely broken for anything but the exact canonical strings —
not a guess.

## Ask

Before these two fields reach validation, normalize common real-world spellings/abbreviations to
the canonical enum value, so a human filling in a spreadsheet doesn't have to know or match the
system's exact stored strings.

- **Gender** (`gender` column) → `MALE` / `FEMALE` / `OTHER`. Accept at minimum: `M`, `Male`,
  `MALE`, `male` → `MALE`; `F`, `Female`, `FEMALE`, `female` → `FEMALE`; `O`, `Other`, `OTHER`,
  `other` → `OTHER`.
- **Marital Status** (`marital_status` column) → `SINGLE` / `MARRIED` / `DIVORCED` / `WIDOWED`.
  Accept at minimum: `S`/`Single` → `SINGLE`; `M`/`Married` → `MARRIED`; `D`/`Divorced` →
  `DIVORCED`; `W`/`Widowed` → `WIDOWED` — all case-insensitive.
- Note `M` means something different in each of these two *separate* columns (Male vs. Married) —
  that's fine since each column gets its own independent mapping table, just calling it out so the
  implementation doesn't try to share one lookup map between them.
- Whitespace should be trimmed before matching (`" Married "` should resolve the same as
  `"Married"`).
- **Anything not in the mapping must still fail validation with a clear per-row error**, same as
  today — this is about accepting known real-world variants, not silently defaulting an unrecognized
  value or loosening the enum itself.

## Implementation

- Add a small normalization helper (e.g. `normalizeGender(s string) string` /
  `normalizeMaritalStatus(s string) string` in `employee_registry_bulk.go` or a shared spot if
  other enum-shaped bulk-import columns get added later) — uppercase + trim, then map known
  synonyms/abbreviations to the canonical value; return the input unchanged (trimmed/uppercased) if
  no synonym matches, so the existing `v:"in:..."` validator still catches genuine typos with its
  current error message.
- Call these in `bulkImportRowToCreateReq` before assigning `Gender`/`MaritalStatus`.
- Update the bulk import template's helper text / column documentation (`BulkImportWizard.tsx`) to
  mention accepted values are flexible (e.g. "M/Male/MALE all accepted") so users aren't left
  guessing which exact spelling is required.

## Explicitly not changing

- The underlying enum values stored on `employees` (`gender`, `marital_status` columns) — still
  exactly `MALE/FEMALE/OTHER` and `SINGLE/MARRIED/DIVORCED/WIDOWED` after normalization, no schema
  change.
- The Add Employee wizard — its Sex/Marital Status fields are already dropdowns bound to the
  canonical values, not free text, so this doesn't apply there.
- Any other bulk-import column — `gender`/`marital_status` are the only two `v:"in:..."`-validated
  enum columns currently in `bulkImportColumns`.
