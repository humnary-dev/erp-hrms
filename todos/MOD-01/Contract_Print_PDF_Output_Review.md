# Contract History Print — Review Generated PDF Output

**Source:** User, 2026-08-23, while manually testing MOD-01's Contract History Print action:
> I am testing with Probation Contract in employee contract history, I try to print but old
> format, it doesn't render new upload file in employment contract setting. One more thing, create
> task review pdf file, just generated.

**Status:** Mostly verified, two real bugs found and still open — see Bug #2 (CJK font rendering)
and Bug #3 (deploy image has no LibreOffice at all) below.
Text-content-level correctness (merge substitution, XML escaping, `.odt`/`.docx` structural
integrity, `.doc` fallback) is now covered by real automated tests
(`backend/utility/mailmerge/mailmerge_test.go`) and passes. Actual visual PDF rendering has now
been inspected (not just text-extracted) — Khmer renders correctly, Chinese does not. On re-review,
`backend/Dockerfile`'s final stage was also found to have no LibreOffice install at all, which is a
bigger, prerequisite gap to Bug #2 (see Bug #3).

---

## Background

`Document_Template_System_backend_frontend.md`'s Task 4 wired Contract History's "Print"/"Reprint"
buttons (`ContractHistoryTab.tsx`) to a real backend endpoint
(`GET /employees/:id/contracts/:contractId/print`, `internal/logic/workforce/contract_print.go`)
that merges the employee's real contract data into their employment contract type's `.odt`/`.docx`
template (`{{token}}` placeholders, `utility/mailmerge`) and converts the result to PDF
(`utility/pdfconvert`, headless LibreOffice).

## Bug #1: stale template_id pin — fixed

**Symptom:** printing a Probation contract rendered the old template layout even after uploading a
redesigned file through the Employment Contract setting's "Print Template" picker.

**Root cause:** re-uploading a new file for the same slot superseded the old `tbl_template` row
without updating any `tbl_employment_contract.template_id` pin that pointed at it — the pin kept
pointing at a now-superseded row whose content never changed.

**Fix (superseded by a later architecture change, see below):** at the time, `insertTemplateRow`
was changed to carry a pin forward to the new row on supersede. This is now moot for CONTRACT
templates specifically — see the next section.

## Architecture change: templates decoupled from employment contract types

Per follow-up direction from the user: a CONTRACT-type template is no longer tied to any
employment contract type at upload time (`tbl_template.employment_contract_id` — dropped,
migration `000077`). The relationship is now one-directional: `tbl_employment_contract.template_id`
is the *only* way a template is associated with a contract type (`EmploymentContractPatchReq`,
picked via the "Print Template" setting). Consequences:

- Uploading a CONTRACT template no longer requires (or accepts) an employment contract type — just
  name + category + file. Every CONTRACT upload is a new, independent, permanently-current row;
  nothing is ever auto-superseded for CONTRACT templates (only TERMINATION_LETTER templates still
  supersede by `termination_type`, since they have no settings screen to pick a specific template
  from).
- `ContractPrintReq`'s `resolveContractTemplate` now uses *only* the explicit `template_id` pin —
  no more "fall back to whichever template is current for this slot". If a contract type has no
  template picked, Print 404s with a clear message rather than guessing.
- This makes Bug #1 above structurally impossible to reintroduce for CONTRACT templates — there's
  no more "current for a slot" concept to go stale against.
- Verified end-to-end against the real API: uploaded a template with no contract-type link, 404
  confirmed before any pin is set, PATCH'd `template_id`, confirmed Print succeeds and renders the
  correct content.

## Bug #2: Chinese/CJK text does not render — open, real, found via actual visual inspection

**Finding:** rendered a merged `.odt` containing Khmer and Chinese clauses to PDF, then actually
looked at it (`pdftoppm` → PNG, visually inspected, not just `pdftotext`-extracted). Khmer text
renders correctly — proper vowel/subscript shaping, readable. **Chinese text renders as empty tofu
boxes (`□□□`) — completely unreadable**, both in the heading line ("/ 劳动合同" → "/ □□□□") and the
dedicated Chinese clause line.

**Root cause (likely):** this machine's headless LibreOffice install has no CJK-capable font
available for PDF export. This is an environment/font-provisioning gap, not a template-authoring
concern or a mailmerge bug — the merge itself correctly substitutes the Chinese text into the XML
(confirmed via `pdftotext`, which still extracts the underlying Unicode text as data even though it
doesn't render visually); the PDF export step is what fails to draw it.

**Still open:**
- [ ] Install a CJK-capable font (e.g. Noto Sans CJK) wherever `pdfconvert.ToPDF` actually runs —
      both this dev machine and, more importantly, whatever production/staging environment hosts
      the backend — and re-verify Chinese text renders.
- [ ] Re-run this same visual check after that fix, on a template that also has rich formatting
      (bold/tables) around the Chinese text, not just the plain-text fixture used here.

## Bug #3: production/container deploy image has no LibreOffice at all — open, found on re-review

**Finding:** `backend/Dockerfile`'s final stage is `gcr.io/distroless/static-debian12:nonroot` —
no package manager, no libc, nothing but the compiled static Go binary and `manifest/`.
`docker-compose.yml`'s `app` service builds from this same Dockerfile. `pdfconvert.binaryPath()`
resolves `soffice`/`libreoffice` from `PATH` or `PDFCONVERT_LIBREOFFICE_BIN` — neither can exist in
this image, so `ToPDF` fails outright with "no soffice/libreoffice binary found on PATH" for *every*
conversion, not just CJK content.

**Context:** this was actually flagged as a to-do at design time (`Document_Template_System_backend_frontend.md`,
Open Design Question 2: "Needs a LibreOffice install in the deploy image/container — the existing
`Dockerfile` would need a new base-image layer or dependency") but was never followed up on. It's a
superset of Bug #2 above — Bug #2 assumes LibreOffice is present and just missing a CJK font;
this means LibreOffice isn't present at all in the currently-configured container path.

**Still open:**
- [ ] Add a LibreOffice install to `backend/Dockerfile`'s final stage. `distroless/static` cannot
      host it (no libc, no shell, no package manager) — the final stage needs to change to something
      that can run LibreOffice (e.g. `debian:bookworm-slim` + `apt-get install libreoffice`, or
      `distroless/base` at minimum, plus whatever shared libs LibreOffice needs), which is a bigger
      image-size/attack-surface tradeoff than the current distroless setup and should get its own
      look before shipping.
- [ ] Once LibreOffice is actually installed in that image, install a CJK-capable font too (Bug #2)
      and re-verify both the general conversion path and CJK rendering against the real container,
      not just this dev machine.

## What's actually verified now (with real evidence, not just claims)

- [x] Merge token substitution is correct — real automated tests
      (`TestMerge_ODT_TrilingualAndFormatting`, `TestMerge_DOCX_LongStrings`), plus
      `pdftotext`-extracted output from real API calls, both pass.
- [x] `.odt`/`.docx` zip structural integrity survives the merge — `CreateRaw`/`OpenRaw` fix,
      covered by `TestMerge_EndToEnd_LibreOffice_PDFConvert` (a real LibreOffice conversion, not
      mocked) and by this session's own manual `pdftoppm` render.
- [x] XML escaping (`&`/`<`/`>`) — `TestMerge_ODT_TrilingualAndFormatting` asserts this directly.
- [x] Rich-formatting survival (bold spans, table cells) around a token — same test, asserts the
      surrounding `<text:span text:style-name="Bold">`/table tags are untouched.
- [x] `.doc` (legacy binary) fallback returns `ok=false` and the original bytes untouched —
      `TestMerge_DOC_BinaryFallback`.
- [x] Khmer text renders correctly in the actual PDF — visually confirmed via `pdftoppm`, not just
      `pdftotext` (this session).
- [x] The stale-`template_id`-pin bug (Bug #1) — moot by construction after the architecture
      change above, verified against the real API both before and after.
- [ ] Chinese/CJK text renders correctly in the actual PDF — **found broken**, see Bug #2 above.
- [ ] Long merged values overflowing their line/table cell instead of wrapping — not yet checked
      against a genuinely long value in a table-cell layout (only checked as a long value in a
      plain paragraph, which did wrap).
- [ ] Presigned URL 30s expiry sufficiency — not empirically tested (no realistic way to simulate a
      slow connection here); still just carried over from `TemplatePdfReq`/`TemplateDownloadReq`'s
      existing convention.

## Explicitly Not Changing

- No change to the 30-second presigned URL expiry convention itself unless a real slow-connection
  report shows it's actually too short in practice.
