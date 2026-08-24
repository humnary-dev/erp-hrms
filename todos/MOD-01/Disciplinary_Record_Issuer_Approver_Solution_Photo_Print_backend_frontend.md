# Disciplinary Record — Issuer/Approver/Solution Visibility, Damage Photo, Print Report, Signed-Copy Upload

**Source:** User, 2026-08-24: "create task add information disciplinary record, who issue this
disciplinary, who approved, solution, if they damage something we need upload 'photo', we can
print disciplinary record report, they sign with signature and upload to system as reference.
digital signature will implement during mobile app design."

**Status:** In Progress — print report feature implemented and verified.

---

## Ask

On the Disciplinary Records tab, for each record:
1. Show who **issued** the disciplinary notice.
2. Track/show who **approved** it.
3. Track/show the **solution** (how it was resolved).
4. Allow uploading a **photo** — e.g. evidence of property damage.
5. Allow **printing** a disciplinary record report.
6. After the physical copy is signed, allow uploading the **signed copy** as a reference document.
   (Digital signature capture itself is explicitly out of scope here — deferred to the mobile app.)

## Current state — confirmed by reading the code, not guessing

- **"Who issued" already exists in the data model, but is invisible in the UI today — not a
  missing field, a missing wire-up.** `employee_disciplinary_records.issued_by` is set
  automatically to the creating user (`disciplinary_service.go:81`,
  `IssuedBy: reqctx.UserID(ctx)`) on every create — there's no separate free-text "issuer" input
  needed, it's already always the logged-in user. But:
  - The **list** endpoint's DTO (`DisciplinaryListItem`, `api/v1/workforce/disciplinary.go:16-24`)
    deliberately omits `issued_by` — the code comment explains why: "§8: SUPERVISOR sees own team,
    summary fields only, no scan access," so full detail (issuer, scans, resolution) only exists on
    the single-record **detail** endpoint (`DisciplinaryDetail`, lines 61-72).
  - The detail endpoint returns `issued_by` as a **raw UUID string**, never resolved to a display
    name (`disciplinary_service.go:135`, `row["issued_by"].String()` — no `LookupRefs` against
    `users`, unlike how `position_history`'s `reports_to` is resolved to a name+code ref).
  - **The frontend never calls the detail endpoint at all.** `fetchDisciplinaryRecordDetail` /
    `mapDisciplinaryDetail` exist in `lib/api/employees.ts:104-107` and `lib/api/mappers.ts:277-289`
    but grepping the whole `src` tree turns up zero component call sites — no hook, no drawer, no
    "view detail" click handler anywhere in `DisciplinaryRecordsTab.tsx`. So today, issuer, full
    description, resolution notes, resolved-by, and the scan list are all fetched by nothing and
    shown nowhere, even though the backend already returns them.
- **"Who approved" has no equivalent field anywhere — this is a genuine schema gap, not a
  wiring gap.** `employee_disciplinary_records` (migration `000008`) has `issued_by` (creator) and
  `resolved_by` (whoever closes the case), with nothing in between representing an approval step.
  If the intent is issue → approve → resolve as three distinct people/moments, this needs a new
  `approved_by`/`approved_at` column pair (and probably a status value or boolean, since today's
  `status` enum — `OPEN/UNDER_INVESTIGATION/CLOSED/APPEALED/RESCINDED` — has no "pending approval"
  state) plus a corresponding PATCH action and UI control. See Open Questions for the exact
  workflow shape needed before building this.
- **"Solution" already exists end-to-end on the backend as `resolution_notes` — only the UI to
  set it is missing.** `DisciplinaryPatchReq` (`disciplinary.go:79-87`) already accepts `status`,
  `resolution_notes`, and `resolved_by`, and `UpdateDisciplinaryStatus`
  (`internal/logic/workforce/disciplinary.go:214-249`) already writes them. But
  `DisciplinaryRecordsTab.tsx` only imports `useIssueDisciplinaryRecordMutation` — there is no
  "Resolve" / "Close" button, no modal, no mutation hook wired to `PATCH
  /employees/:id/disciplinary-records/:recordId` anywhere in the component. The create-only modal
  is the entire UI surface today.
- **One real bug worth fixing alongside "who approved/resolved": `resolved_by` is trusted
  straight from the client with no server-side validation.**
  `UpdateDisciplinaryStatus(ctx, recordID, newStatus, resolutionNotes, resolvedBy string)` (line
  214) takes `resolvedBy` as a plain string from `req.ResolvedBy` and writes it directly
  (`update["resolved_by"] = resolvedBy`, line 244) — unlike `issued_by`, which is always
  `reqctx.UserID(ctx)` server-side and can't be spoofed. Whatever UI gets built for
  resolve/approve should default this server-side to the acting user too, not accept it as a
  client-supplied field.
- **Photo upload has a real, working generic mechanism already — just not surfaced anywhere in
  the UI, and not distinguished by purpose.**
  `POST /employees/:id/disciplinary-records/:recordId/scan` (`disciplinary_service.go:179-217`,
  `ScanUpload`) already accepts a multipart file, uploads it via `storage.Upload`, and inserts an
  `employee_documents` row with `doc_type: "DISCIPLINARY_SCAN"` and `disciplinary_record_id` set —
  the exact mechanism needed for "upload a damage photo." It can already be called more than once
  per record (each call just inserts another row), so multiple photos already work at the API
  level. Two real gaps:
  1. **No upload UI at all.** `DisciplinaryRecordsTab.tsx` has no file input, no
     `useMutation` wired to this endpoint, no scan/photo list rendering — despite the tab itself
     showing a warning banner (lines 129-134) that says *"Closing this record requires attaching a
     signed disciplinary scan document"* for `WRITTEN_WARNING`/`SUSPENSION` records. That
     requirement is real and enforced server-side (`UpdateDisciplinaryStatus` lines 225-236 blocks
     `CLOSED` without a linked scan) — but there is currently no way to satisfy it from the UI.
     `rec.hasScan` is also never populated from the list endpoint (`mapDisciplinaryListItem`,
     `mappers.ts:264-275`, has no `hasScan` field — only `mapDisciplinaryDetail` sets it, and that
     mapper is never called), so `needsScanToClose` in the tab is effectively always computed
     against `undefined`.
  2. **Every upload is labeled identically** — `doc_label` is hardcoded to `"Disciplinary scan " +
     today's date` (`disciplinary_service.go:200`) regardless of what's actually being uploaded.
     A damage photo and a signed acknowledgement copy would look identical in the scans list.
     Needs a caller-supplied label/category (e.g. `DAMAGE_PHOTO` vs `SIGNED_ACKNOWLEDGEMENT`) to
     stay distinguishable, most simply as a new field on `DisciplinaryScanUploadReq`.
- **No print/report generation exists for disciplinary records at all** — no endpoint, no button,
  no template reference. This is the same class of gap as contract printing, which is already
  being solved generically: [[Document_Template_System_backend_frontend]] (status: backend shipped,
  frontend + `ContractHistoryTab.tsx`'s print wiring still open) is building a reusable
  template → PDF pipeline specifically because `ContractHistoryTab.tsx`'s existing "Print" button
  is *also* just a stub that pops an alert with no real PDF today. Disciplinary print should be a
  second consumer of that same system once it lands (its own template list already anticipates
  more document types beyond the initial three contract types), not a bespoke one-off PDF
  generator built in parallel.
- **Signed-copy upload needs no new backend mechanism** — it's the same `ScanUpload` endpoint as
  the damage photo, just a different logical category (see the `doc_label`/category gap above).
  Confirmed with the user that actual digital signature *capture* (e.g., a signature pad, drawn or
  biometric signing) is explicitly out of scope for this task — the workflow here is: print the
  report, get it physically signed, then photograph/scan and upload that signed page as a
  reference document, same as the damage-photo flow.

## Recommended approach (not yet built)

1. **Resolve the schema/workflow question for "approved" first** (see Open Questions) — this
   blocks everything else about approval, since there's no existing column or state to build on.
2. **Wire up the detail endpoint the frontend already has code for.** Add a "view detail" action
   (row click or expand) on each `DisciplinaryRecordsTab.tsx` record that calls
   `fetchDisciplinaryRecordDetail` (already exists, currently unused) to show issuer, full
   description, resolution notes, resolved-by, and the scan/photo list. Resolve `issued_by` (and
   the new `approved_by`, once added) to a display name server-side — reuse the same
   `LookupRefs(ctx, "employees"/"users", "full_name", ...)` pattern `position_history`'s
   `reports_to` already uses, so the frontend never has to resolve a raw UUID itself.
3. **Build the missing "Resolve / Close" action**: a modal (or inline form on the detail view)
   that calls the existing `PATCH .../disciplinary-records/:recordId` with `status` and
   `resolution_notes` — this is the "solution" UI. Fix the `resolved_by` trust gap while touching
   this code path: derive it server-side from `reqctx.UserID(ctx)` instead of accepting it from the
   request body.
4. **Build the missing scan/photo upload UI**, reusing the existing `ScanUpload` endpoint: a file
   input plus a category selector (Damage Photo / Signed Acknowledgement / Other), passed through
   as a new field on `DisciplinaryScanUploadReq` so `doc_label` reflects actual purpose instead of
   a generic date-stamped string. Render the resulting scan/photo list on the detail view so the
   "closing requires a scan" rule (already enforced server-side) becomes satisfiable and visible
   from the UI.
5. **Print report**: once [[Document_Template_System_backend_frontend]] lands enough to be
   reusable (or in parallel, coordinating on the same template/PDF pipeline rather than building a
   second one), add a disciplinary-notice template type and a "Print" action on the detail view,
   following the same pattern planned for `ContractHistoryTab.tsx`'s print wiring (its Task 4).

## Open questions

- [ ] **Exact approval workflow**: is "approved" a required step before a notice takes effect
      (issue → pending approval → approved → [later] resolved), or a lighter "co-sign" recorded
      alongside issuance? Does it need its own `status` value, or just `approved_by`/`approved_at`
      timestamps layered onto the existing states? Who's allowed to approve (a role check, e.g.
      only HR_ADMIN/PLANT_MANAGER, vs. anyone above the issuer)?
- [ ] Should uploading a **damage photo** be mandatory for certain `record_type`s (mirroring the
      existing "signed scan required to close WRITTEN_WARNING/SUSPENSION" rule), or always
      optional/situational?
- [ ] Scan/photo categorization: exact category list to add (`DAMAGE_PHOTO`,
      `SIGNED_ACKNOWLEDGEMENT`, others?), and whether existing uploaded scans (already in the DB
      with the generic hardcoded label) need a data migration/relabel or can just be left as-is
      going forward.
- [ ] Print report content/template — new template type in the Document Template System, or does
      an existing "Termination Letter" template (already listed in that system's planned template
      types) already cover the `TERMINATION_NOTICE` record type, leaving only
      `VERBAL_WARNING`/`WRITTEN_WARNING`/`SHOW_CAUSE_NOTICE`/`SUSPENSION` needing new templates?
- [ ] Confirm the mobile app's future digital-signature feature is expected to write into this same
      `employee_documents`/scan mechanism (just via a different capture method), so today's
      "upload signed copy" work doesn't need to be redesigned when that lands.
