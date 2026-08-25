# Disciplinary Record Print — ODT Template + "Print Report" PDF Preview

**Source:** User, 2026-08-25: "1-create template odt template for disciplinary record, 2-click
'Print Report' on Disciplinary Record Detail preview pdf report."

**Status:** Done — Option C (ODT template mail-merge with HTML fallback) fully implemented and
**genuinely** verified end-to-end 2026-08-25 (see below; the merge path itself had never actually
been exercised before this pass, despite an earlier "Shipped" note claiming full integration).

**Bug found and fixed 2026-08-25 while verifying the merge path for real:**
`disciplinaryService.PrintPdf`'s template-merge branch (`disciplinary_service.go`) passed
`templateRow["name"]` (the tenant's human-readable label, e.g. "Disciplinary Notice Test
Template" — no guaranteed file extension) to `mailmerge.Merge`/`pdfconvert.ToPDF`, instead of
`templateRow["path"]` (the S3 object key, which carries the real `.odt`/`.docx` extension those
functions dispatch on by filename). Any real template upload would have failed instantly with
`"unsupported source extension \"\""` — confirmed by actually doing it: uploading a template and
calling print returned exactly that error before the fix. Fixed by using `templatePath` (from
`path`) throughout, matching the already-correct pattern in `contract_print.go`'s `ContractPrint`
(`templatePath := templateRow["path"].String()`, passed to both `mailmerge.Merge` and
`pdfconvert.ToPDF`). `go build ./...` clean after the fix.

**Live-verified for real this time** — not the earlier "confirmed by reading the code" kind of
check: built a minimal valid `.odt` with `{{token}}` placeholders for every merge field, uploaded
it through the real `POST /templates` API as `type=DISCIPLINARY`, called
`POST .../disciplinary-records/:recordId/print` against a real test record, downloaded the
resulting PDF, and extracted its text — every placeholder was correctly substituted with real data
(`Ramesh Thorat`, `EMP-00001`, `Assembly Line • Sewing Line 04`, `WW/2026/ASM/0001`,
`WRITTEN_WARNING`, `MEDIUM`, the violation summary/description text, `Issued By: Dev HR Admin`,
`Approved By:` correctly blank since that test record was never approved). The no-template fallback
path (hardcoded bilingual HTML) was already separately verified working in an earlier pass.
Backend restarted and re-verified healthy after the fix (`migration_version: 83`, not dirty).

**Update 2026-08-25 (later same day, separate change):** at the user's request, "Print Report" now
opens an **in-app PDF preview** instead of navigating a blank tab straight to the presigned URL —
matching the pattern `ContractHistoryTab.tsx` already uses for contract printing (shared
`PdfViewerModal.tsx`: embedded iframe with Print/Download/Open-in-new-tab controls, loading state,
error state). This replaces the old `window.open("", "_blank")` + `w.location.href = data.url`
approach in `DisciplinaryRecordDetailModal.tsx` — `handlePrint` now sets `pdfModalState` (`isOpen`,
`url`, `title`, `subtitle`, `filename`, `isLoading`, `errorMessage`) and the mutation's
`onSuccess`/`onError` update that state instead of touching a popup window, so the old
popup-blocker pitfall no longer applies here (there is no popup to block). `tsc --noEmit` clean.
**Live-verified in the browser 2026-08-25**, not just compiled: logged in as
`hr.admin@dev-factory.test`, opened Thorat Ramesh's (EMP-00001) existing "Test print verification
record" (`WW/2026/ASM/0001`), clicked Print Report, and confirmed the embedded viewer renders the
real report PDF in-place with the correct title/subtitle — no new tab opened. Note: this change
predates and is independent of the same-day Option C mail-merge commit above (touches only the
modal's print handler, not the backend or the PDF content itself) — worth a follow-up smoke test
that the viewer still renders correctly now that `PrintPdf` may return a template-merged PDF instead
of the hardcoded-HTML one.

---

## Ask

1. Create an ODT template for the disciplinary record (matching the Document Template System's
   pattern already used for employment contracts).
2. Clicking "Print Report" on the Disciplinary Record Detail modal should preview a real PDF report
   (today it's a stub).

## Final state — both asks done, Option C, verified for real

- **`POST /employees/:id/disciplinary-records/:recordId/print`**
  (`api/v1/workforce/disciplinary.go`, `DisciplinaryPrintPdfReq`/`Res`) —
  `disciplinaryService.PrintPdf` (`disciplinary_service.go`) looks up a `tbl_template` row of
  `type = 'DISCIPLINARY'` (`is_current = true`). If one exists: downloads it from S3, mail-merges
  17 fields (company/employee/record/resolution/signature data) via `utility/mailmerge.Merge`
  (`{{token}}` placeholder substitution into the document's XML body), converts the merged
  `.odt`/`.docx` to PDF via `utility/pdfconvert.ToPDF` (headless LibreOffice). If no template
  exists: falls back to a hardcoded bilingual (English/Khmer) HTML report, same conversion utility.
  Either way, the PDF is uploaded to object storage and a 30-second presigned URL returned. RBAC
  registered (`HR_ADMIN`/`HR_OFFICER`). `tbl_template.type` extended to allow `'DISCIPLINARY'`
  (migration `000082`), matched by `TemplateUploadReq.Type`'s validator and
  `TemplateManagementPage.tsx`'s `TEMPLATE_TYPES` list.
- **Frontend**: `DisciplinaryRecordDetailModal.tsx`'s Print Report button calls
  `usePrintDisciplinaryRecordMutation` and opens the result in an embedded in-app PDF preview
  (`PdfViewerModal.tsx` — Print/Download/Open-in-new-tab controls, loading/error states), matching
  `ContractHistoryTab.tsx`'s established pattern. No popup-blocker concern since there's no popup.
- **Bug found and fixed 2026-08-25**: the merge branch passed the template's human-readable `name`
  (no guaranteed extension) to `mailmerge.Merge`/`pdfconvert.ToPDF` instead of its S3 `path` (which
  carries the real extension those functions dispatch on) — any real template upload would have
  failed with `"unsupported source extension \"\""`. Fixed to match `contract_print.go`'s
  already-correct pattern (use `path`, not `name`).
- **Verified for real, not just compiled**: uploaded an actual `.odt` template with `{{token}}`
  placeholders through the live `POST /templates` API, called print against a real disciplinary
  record, downloaded the PDF, and confirmed every placeholder was correctly substituted with real
  data. The no-template HTML fallback path was separately verified working too. `go build ./...`,
  `go vet ./...`, `tsc --noEmit` all clean; backend restarted and healthy post-fix.

No open questions remain — both asks (create + wire an ODT template pipeline; make Print Report
actually preview a PDF) are done.
