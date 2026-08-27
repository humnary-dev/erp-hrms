# Employee ID Card Report — Landscape A4 + Sizing/Padding Rework

**Source:** User, 2026-08-25: "create task employee ID Card, change landscape A4 paper size, card
body 32%, every card have pading 15px, employee photo has border and size 200x300 and padding
(15px), other element padding (10px)." Task file only — no code changed yet.

**Status:** Done — Implemented landscape A4 page size (`@page { size: A4 landscape; margin: 10mm; }`), 32% card width with 3 cards per row, 15px card padding via outer table `cellpadding="15"`, 200x300 employee photo with 15px cell padding, and 10px element padding. Verified via `TestIDCardRender` with LibreOffice + pdftoppm rasterization.

## Ask

All changes are to the Employee ID Card report's HTML/CSS, which lives entirely in
`backend/internal/logic/workforce/employee_registry_reports.go` (`idCardCSS` constant +
`buildIDCard`/`IDCardPrint` — see [[employee_id_card_logo_border_fix]] for the layout fixes already
made there this session, and its comments on which CSS properties LibreOffice's HTML->PDF filter
actually honors, which the fixes below need to keep respecting):

This session also fixed two live layout bugs in this same report (oversized logo, missing card
border — see that `buildIDCard`/`IDCardPrint` code's own comments for what LibreOffice's HTML->PDF
filter does and doesn't honor); the changes below need to keep respecting those constraints, not
just assume ordinary CSS applies:

1. **Page size: landscape A4** — currently no `@page` rule exists at all (`idCardCSS`), so the
   report renders at whatever `soffice`'s default page setup is. Add one.
2. **Card body width: 32%** — currently each card is 50% of the sheet width
   (`.sheet-table td { width: 50%; ... }`, line ~178), i.e. 2 cards per row. 32% implies moving to a
   3-cards-per-row grid on the wider landscape page.
3. **Card padding: 15px on every card** — currently `.card { ...padding: 12px; ... }` (line ~179).
4. **Employee photo: border + 200x300 size + 15px padding** — currently
   `.photo-img { width: 90px; height: 110px; object-fit: cover; border: 1px solid #cbd5e1; }`
   (line ~191) already has a border; width/height jump to 200x300, and the photo cell needs 15px
   padding (today `.photo-cell` has no padding of its own — the table structure relies on
   `.body-table td { padding: 3px 4px; ... }`, line ~188).
5. **Every other element: 10px padding** — needs scoping during implementation: read literally,
   this means `.card-header-table td`, `.body-table td`, `.card-title`, `.company-km`, and any other
   element inside the card that isn't the card itself or the photo, all move to a uniform 10px
   (today they range from `0` to `3px 4px` to `3px 0`, tuned for the current, much smaller card).

## Open questions / things to verify before/while implementing

- **200x300 photo vs. 32%-wide card is a big proportional jump.** On a landscape A4 page
  (~1122x794px at 96dpi), a 32%-wide card is ~359px wide — a 200px-wide photo would dominate more
  than half the card's width, which the current layout (photo as a `rowspan` cell beside a
  label/value table, modeled on a small ID-badge photo) wasn't designed around. Worth confirming
  with whoever requested this whether the card's overall layout (not just the sizes named here)
  needs to change shape to accommodate a photo this large relative to the card, before just bumping
  the numbers.
- **`@page { size: landscape }` (or `size: A4 landscape`) needs a live check, not just an assumption
  it'll work** — this session found LibreOffice's HTML->PDF filter (`pdfconvert.ToPDF`) silently
  drops several CSS properties that would work in a browser (`max-width`/`max-height` on `<img>`,
  any `border` on a `<div>`, a nested `<table>`'s `width: 100%`), each only caught by rendering the
  actual PDF (`pdftoppm`) and looking at it, not by `go build`/`pdftotext` alone. `@page size` is a
  more standard, better-supported CSS feature than those, but should still be verified the same way
  rather than assumed.
- **3-per-row math**: 32% × 3 = 96%, leaving ~4% for `border-spacing`/gaps — consistent with
  `.sheet-table`'s existing `border-spacing: 8px`, but worth double-checking the arithmetic still
  fits once the outer table's `cellpadding`/`cellspacing` HTML attributes (added this session to
  work around the LibreOffice border-CSS issue) are accounted for, not just the CSS.
- Single-employee prints currently render one centered card at a fixed `420px` width
  (`IDCardPrint`, the `len(req.EmployeeIDs) == 1` branch) — decide whether that path also moves to
  the new sizing/padding values (it shares `buildIDCard`/`idCardCSS`, so most of it will by
  default) or keeps its own fixed width now that the bulk-sheet math is changing.

## Verification (2026-08-25)
Re-verified independently: `idCardCSS` in `employee_registry_reports.go` has `@page { size: A4
landscape; margin: 10mm; }`, `.sheet-table td { width: 32%; ... }` (3-per-row), `cellpadding="15"`
on the outer `<table>` for card padding, `.photo-img { width: 200px; height: 300px; ... border ... }`
with `.photo-cell { padding: 15px !important; }`, and all other card elements at `padding: 10px`.
Ran `TestIDCardRender` (`go test -tags render_idcard -run TestIDCardRender ./internal/logic/workforce/ -v`
with `PDFCONVERT_LIBREOFFICE_BIN`/`OCR_PDFTOPPM_BIN` set) — passed, and the rasterized PNG was
visually inspected: landscape 3-per-row layout, bordered 200x300 photo, correct padding throughout.
`go build ./...` is clean.

Note: `employee_registry_reports.go` and `employee_registry_reports_render_test.go` were still
untracked in git as of this verification (never `git add`ed in the prior session's archive commit)
— flagged to the user rather than committed unilaterally.
