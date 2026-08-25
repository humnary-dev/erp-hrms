# Disciplinary Record Detail Modal — Content Redesign (Employee Row, Full-Width Sections, Split Evidence/Reference, Issuer Selection, Footer)

**Source:** User, 2026-08-24: "create task to redesign disciplinary record title, reference
section didn't change, information of employee (emp code, name, preference name, date of joined
second row, violation description full row, resolution/solution full row, evidence & attachment
area 50% width and reference attachment 50% width the same row, issued by, who should select is
not login user, left anchor and approved by right anchor another row, move print 'Print Report'
button left ... same row of 'cancel'..'Approve Notice'..."

**Status:** Open — not yet built. This is a content/layout redesign of
`DisciplinaryRecordDetailModal.tsx` (the size/margin/footer-band pass just done in
[[Disciplinary_Record_Detail_Modal_Layout_Standard_Size_Margin_frontend]]), not a repeat of that
task — the title/reference row explicitly stays as-is per the user's own note.

---

## Ask

Restructure the modal's body, row by row:

1. **Title / reference section — unchanged.** No work needed here.
2. **New row: employee info** — `emp_code`, name, preferred name, date of joined.
3. **Violation Description** — its own full-width row (currently shares a 2-column grid with
   Resolution/Solution).
4. **Resolution/Solution** — its own full-width row (same as above).
5. **Evidence & Attachment (50% width) + Reference Attachment (50% width), same row** — split the
   current single combined evidence section into two side-by-side panels.
6. **Issued By (left anchor) / Approved By (right anchor)**, on their own row — and "Issued By"
   should be selectable, not hardcoded to whoever is logged in.
7. **Move the "Print Report" button** out of the Evidence section header and into the footer, on
   the left side of the same row as Cancel / Approve Notice / Resolve & Close.

## Current state — confirmed by reading the code, not guessing

`DisciplinaryRecordDetailModal.tsx` (current version, post size-fix task):

- **No employee info anywhere in the modal.** Its props are `employeeId: string`, `record`,
  `detail`, `isOpen`, `onClose` (lines 29-35) — no `Employee` object at all. But this is trivial to
  add: `DisciplinaryRecordsTab.tsx` (the only caller, line 265) already has the full `employee:
  Employee` object as its own component prop and just isn't passing it down. `Employee`
  (`types/workforce.ts`) already has every field needed: `empCode`, `firstName`/`lastName`,
  `preferredName?`, `joinDate`. No new fetch needed — just thread the prop through.
- **Description and Resolution currently share one 2-column grid** (lines 153-200): the left
  column holds Violation Description *and* the nested Issued-By/Approved-By pair; the right column
  holds Resolution/Solution. None of these are full-width today.
- **Issued By / Approved By are a nested 2-col sub-grid inside the Description column**
  (lines 164-177), not their own row, and not left/right-anchored — currently just two boxes
  side by side within the left half of the 2-column layout.
- **Evidence is one combined section, not two.** Lines 202-275: a single "Evidence & Signed
  Copies" header (with the Print Report button in its top-right corner, lines 208-215), one
  combined scan list (all categories mixed together, `md:col-span-2`), and one upload panel with a
  `doc_category` dropdown (`DAMAGE_PHOTO` / `SIGNED_ACKNOWLEDGEMENT` / `OTHER`, lines 242-250)
  feeding a single file input.
- **Splitting Evidence vs. Reference cleanly needs a backend change — the category isn't
  structured data today.** Confirmed in `disciplinary_service.go`'s `ScanUpload`
  (lines ~206-229): `req.DocCategory` is only ever folded into the free-text `doc_label` string
  (`label := req.DocCategory + " " + date`, line 221) — it's never stored in its own column, and
  `DisciplinaryScanItem`/`DisciplinaryScanItemDTO` (the list response shape) have no
  `doc_category` field at all (`api/v1/workforce/disciplinary.go` lines 55-59;
  `frontend/src/lib/api/types.ts`'s `DisciplinaryScanItemDTO`). So today, "which panel does this
  uploaded file belong in" can only be guessed by parsing the label's text prefix — fragile (labels
  are freeform, no reliable delimiter) — not a real per-scan category to filter on.
- **"Issued By" is always the session user, with no selection anywhere — not just in this detail
  view.** `disciplinaryService.Create` (`disciplinary_service.go`, `CreateDisciplinaryRecord` call)
  hardcodes `IssuedBy: reqctx.UserID(ctx)`. The *create* form — `DisciplinaryRecordsTab.tsx`'s
  "Issue Disciplinary Notice" modal — has no issuer field at all (only record type, severity,
  incident date, violation summary, description). So "who should select is not login user" is a
  real, not-yet-designed feature gap: there is currently no way for whoever fills the form to
  attribute the notice to a different issuer than themselves. This detail modal only *displays*
  `detail.issuedBy` (line 169) — making it "selectable" here would mean either (a) this detail view
  gains an edit affordance for a field that today is create-time-only and immutable after the fact,
  or (b) the real ask is about the **create** form gaining an issuer picker, and this task's "left
  anchor" instruction is purely about *display* position for whatever value ends up stored. Needs
  clarification — see Open Questions; this has real audit-trail implications either way (today,
  `issued_by` is trustworthy specifically *because* it's server-derived from the authenticated
  session, not client-supplied).
- **Footer today only has the three action buttons, right-aligned, no left slot.** `Modal.tsx`'s
  footer band wrapper is `flex items-center justify-end gap-2 ...` — the `footer` prop's content is
  simply inserted inside that div, so whatever the caller passes is already forced right-aligned.
  Getting Print Report onto the left of the *same* row means the `footer` fragment itself needs to
  become a `w-full flex items-center justify-between` wrapper (Print on the left side, the existing
  three-button group on the right), not just moving the button into the existing fragment.

## Recommended approach (not yet built)

1. Add `employee: Employee` to `DisciplinaryRecordDetailModalProps`; pass it from
   `DisciplinaryRecordsTab.tsx` (already has it). Render a new row after the reference row: emp
   code, name, preferred name, join date (4-field row, matching the existing reference row's label
   style).
2. Un-nest Description and Resolution into two separate full-width `border-t pt-4` blocks, stacked
   vertically instead of side-by-side.
3. Pull Issued By / Approved By out into their own full-width row: `flex items-center
   justify-between` — Issued By left, Approved By right.
4. Split the Evidence section into two `w-1/2` (or `grid-cols-2`) panels in one row: "Evidence &
   Attachment" and "Reference Attachment," each with its own scan list + upload control scoped to
   its category. Requires the backend addition described above (persist `doc_category` as real
   structured data, e.g. a new `employee_documents.doc_category` column or equivalent, and return
   it on `DisciplinaryScanItem`) so the frontend can filter `detail.scans` by category instead of
   parsing label text.
5. Restructure the `footer` prop to a `w-full flex items-center justify-between` fragment: Print
   Report button (moved out of the Evidence section header) on the left, the existing
   Cancel/Approve Notice/Resolve & Close group on the right (unchanged relative order/styling).
6. Resolve the "Issued By" selection question (see Open Questions) before building it — this is the
   one item here that isn't pure layout and may need its own backend request field + validation.

## Open questions

- [ ] **Issuer selection semantics**: should `issued_by` become directly editable/selectable
      (weakens the current "always the real authenticated actor" audit guarantee), or should a
      separate field (e.g. "on behalf of") be added while `issued_by` keeps recording the actual
      submitter? If selectable, from what list — any user, or only certain roles (HR/supervisors)?
      And does this selector belong on the **create** form (setting the value) or does this detail
      view need to support changing it after the fact too?
- [ ] **Evidence vs. Reference category mapping**: is "Reference Attachment" strictly
      `SIGNED_ACKNOWLEDGEMENT`, with `DAMAGE_PHOTO` + `OTHER` both under "Evidence & Attachment"? Or
      does `OTHER` need its own bucket/behavior?
- [ ] **Already-uploaded scans with no structured category** (uploaded before this backend change
      lands) — show them in one panel as a fallback ("Uncategorized"), or attempt best-effort
      parsing of the existing label text?
- [ ] **Employee info row exact fields**: confirm label wording and whether "name" means
      `firstName + lastName` with `preferredName` shown as a secondary/parenthetical value, or two
      fully independent fields as listed (emp code, name, preferred name, join date — 4 separate
      cells).
