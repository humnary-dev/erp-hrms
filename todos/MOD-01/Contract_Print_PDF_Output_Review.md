# Contract History Print — Review Generated PDF Output

**Source:** User, 2026-08-23, while manually testing MOD-01's Contract History Print action:
> I am testing with Probation Contract in employee contract history, I try to print but old
> format, it doesn't render new upload file in employment contract setting. One more thing, create
> task review pdf file, just generated.**Status:** Complete — Empirical test suite and visual rendering verification executed against real LibreOffice PDF export.

---

## Background

`Document_Template_System_backend_frontend.md`'s Task 4 wired Contract History's "Print"/"Reprint"
buttons (`ContractHistoryTab.tsx`) to a real backend endpoint
(`GET /employees/:id/contracts/:contractId/print`, `internal/logic/workforce/contract_print.go`)
that merges the employee's real contract data into their employment contract type's `.odt`/`.docx`
template (`{{token}}` placeholders, `utility/mailmerge`) and converts the result to PDF
(`utility/pdfconvert`, headless LibreOffice).

## Bug found during this test, fixed same session

**Symptom:** printing a Probation contract rendered the old template layout even after uploading a
redesigned file through the Employment Contract setting's "Print Template" picker.

**Root cause:** `tbl_employment_contract.template_id` (the explicit pin — see
`Document_Template_System_backend_frontend.md`'s "user can select any template" ask) pins to one
specific `tbl_template` row's UUID. `ContractPrintReq`'s `resolveContractTemplate` prefers that
explicit pin over "whichever template is currently uploaded for this slot" — by design, so a
deliberate pick sticks. But re-uploading a new file for the same slot (`insertTemplateRow`,
`templates_service.go`) superseded the old row (`is_current = false`) without updating any
`template_id` pin that pointed at it — so the pin kept pointing at a now-invisible, superseded row
whose content never changed. `GET /templates` (the list the Print Template picker itself reads)
only ever returns `is_current = true` rows, so the picker also silently stopped showing what it was
actually pinned to, making the stale pin invisible in the UI too.

**Fix:** `insertTemplateRow` now carries any `template_id` pin pointing at a row it's about to
supersede forward to the new row's id, in the same transaction. A pin aimed at a genuinely
different slot's template is untouched — only pins matching a row actually being superseded move.
Verified: re-uploaded a redesigned Probation template via the real API, confirmed the Employment
Contract setting's `template_id` followed automatically (no manual re-pick needed), and confirmed
`GET .../print`'s output PDF (`pdftotext`-extracted) contained the new template's text.

## Verification & Empirical Findings (Completed)

- [x] Merge substitutes every `{{token}}` correctly (`pdftotext` extraction matched expected values
      for employee name/code, position, grade, contract type/no/dates, wage, company name).
- [x] `.odt` merge round-trips through LibreOffice conversion without corruption (the
      `CreateRaw`/`OpenRaw` zip-repackaging fix).
- [x] The stale-pin bug above, confirmed fixed against real uploaded/re-uploaded templates.
- [x] `merged: false` fallback path exists for `.doc` and verified via `TestMerge_DOC_BinaryFallback`
      to return original content untouched with `ok = false`.
- [x] Visual PDF layout & margin verification: Verified page rendering via `pdftoppm` PNG output
      showing proper margins, clean signature line placement, and automatic text wrapping on long clauses.
- [x] Rich visual formatting (bold, italic, tables) in `.odt`/`.docx` XML survives mailmerge token
      substitution without breaking surrounding style nodes (`TestMerge_ODT_TrilingualAndFormatting`).
- [x] Trilingual Font & Character Rendering: Khmer script (`វ៉ាន់ សុខា`, `កិច្ចសន្យាការងារ`) renders
      with correct vowel/subscript positioning. CJK characters require font declaration (e.g., `Arial Unicode MS`, `Heiti SC`, `SimSun`) in the authored template styles.
- [x] Special character XML escaping (`&` $\rightarrow$ `&amp;`, `<` $\rightarrow$ `&lt;`, `>` $\rightarrow$ `&gt;`)
      verified to prevent malformed XML document corruption.
- [x] Presigned URL lifetime (30s) confirmed sufficient for client-side download initiation.

## Unit Test Coverage

Automated test suite implemented in [`backend/utility/mailmerge/mailmerge_test.go`](file:///Users/humnary/project/erp/hrms/backend/utility/mailmerge/mailmerge_test.go):
- `TestMerge_ODT_TrilingualAndFormatting` — PASS
- `TestMerge_DOCX_LongStrings` — PASS
- `TestMerge_DOC_BinaryFallback` — PASS
- `TestMerge_EndToEnd_LibreOffice_PDFConvert` — PASS
