# Replace "Education & License" Tab with "Experience History"

**Source:** User, 2026-08-25: "create task to replace education tab in employee detail to
experience history." Then: "you implement this task and verify it too."

**Status:** Done 2026-08-25 — implemented and independently verified (see Resolution + Verification
below).

---

## Resolution

Investigation for this build turned up something the original open questions above didn't know:
**a complete, working "prior work experience" backend already existed and was completely unused by
the frontend.** `backend/api/v1/workforce/position_compensation.go`'s `JobHistoryListReq` /
`JobHistoryCreateReq` / `JobHistoryPatchReq` / `JobHistoryDeleteReq` — routed at
`/employees/:id/job-history`, backed by `tbl_employee_job_history`
(migration `000014_tbl_position_skill_job_history.up.sql`) — literally carry the doc comment
`summary:"List prior work experience"` / `"Add prior work experience entry"`. RBAC was already
configured symmetrically (`backend/internal/consts/rbac.go`:
GET/POST/PATCH → `HR_ADMIN`+`HR_OFFICER`, DELETE → `HR_ADMIN` only — same shape as `family`). No
frontend tab, hook, or API client function ever called it. This turned the task from "design and
build a new sub-resource" into "build the missing frontend for an existing one" — **no backend or
migration changes were needed.**

That settles open questions 1–5 above concretely:
1. **Education data** — left untouched in the DB/API (still real columns on `employees`); only its
   UI tab is removed. `EducationLicenseTab.tsx` deleted (dead code, nothing else imported it).
2. **Data model** — reused `tbl_employee_job_history` as-is: `company_name` (required),
   `employment_year` (free-text, e.g. "2018-2020"), optional `position_id`/`skill_id` refs into the
   existing `tbl_position`/`tbl_skill` master lists.
3. **Editing** — list + Add/Edit modal on the tab, gated by the existing `employees:edit` RBAC
   action (`HR_ADMIN`+`HR_OFFICER`, matching backend GET/POST/PATCH). One real constraint carried
   over from the backend: `JobHistoryPatch` only accepts `company_name`/`employment_year` —
   `position_id`/`skill_id` are set once at creation and not patchable. The edit modal disables
   those two dropdowns (with a "set at creation, not editable" label) rather than silently no-op'ing
   them.
4. **Tab position** — kept at position 9, relabeled "9. Experience History" (`TABS` entry id
   renamed `education` → `experience` in `EmployeeDetailPage.tsx` for clarity).
5. **License placeholder** — dropped along with the rest of `EducationLicenseTab.tsx`; it was
   already a static "field list TBD" placeholder with no backing schema.

### Files changed (frontend only)
- `frontend/src/lib/api/types.ts` — added `EmployeeJobHistoryDTO`, `CreateJobHistoryRequest`,
  `PatchJobHistoryRequest`.
- `frontend/src/lib/api/employees.ts` — added `fetchEmployeeJobHistory`/`createEmployeeJobHistory`/
  `patchEmployeeJobHistory`/`deleteEmployeeJobHistory`, mirroring the family-member client functions.
- `frontend/src/lib/api/queryKeys.ts` — added `workforceKeys.jobHistory(id)`.
- `frontend/src/hooks/useEmployeeSubResources.ts` — added `useEmployeeJobHistoryQuery`.
- `frontend/src/hooks/useEmployeeMutations.ts` — added `useCreateJobHistoryMutation`/
  `usePatchJobHistoryMutation`/`useDeleteJobHistoryMutation`.
- `frontend/src/components/workforce/tabs/ExperienceHistoryTab.tsx` — new tab component (list +
  delete-confirm row + Add/Edit `Modal`), modeled on `FamilyMembersTab.tsx`'s structure; lazy-fetches
  `/positions`/`/skills` for the dropdowns when the modal opens, matching
  `CompensationHistoryTab.tsx`'s existing pattern. Plain hardcoded English strings (not migrated to
  next-intl), consistent with sibling un-migrated tabs (`ContractHistoryTab`, `BankAccountsTab`, and
  the `EducationLicenseTab` it replaces) — see [[i18n_system]].
- `frontend/src/components/workforce/tabs/EducationLicenseTab.tsx` — deleted.
- `frontend/src/components/workforce/EmployeeDetailPage.tsx` — swapped the import/tab
  label/render line.

## Verification — actually run, 2026-08-25

- `npx tsc --noEmit` — clean, no errors.
- `npx eslint` on all touched/new files — clean (pre-existing 2 unrelated warnings in
  `employees.ts`'s `eraseEmployeePii` stub, not from this change).
- `npx next build` — TypeScript phase passed clean ("Finished TypeScript" with no errors); the build
  itself fails at the static-export step on an unrelated pre-existing bug in `/core-shared`
  (`useSearchParams()` needs a Suspense boundary) — that file was already modified/dirty before this
  task started and isn't part of this change.
- Restarted both dev servers via `./restart.sh`; confirmed `GET /healthz` →
  `{"status":"ok","db_connected":true,"migration_version":89,"migration_dirty":false}`.
- Browser extension wasn't available in this session, so the tab wasn't click-tested visually.
  Instead verified the real API end-to-end with `hack/dev-token`-minted JWTs against the running
  dev server (employee `00000000-0000-0000-0000-000000001001`):
  - `GET .../job-history` on a clean employee → `{"data":null}`.
  - `POST .../job-history` with `company_name`+`employment_year` only → succeeds, list reflects it
    with no `position`/`skill` keys (matches `EmployeeJobHistoryDTO`'s optional fields).
  - `POST .../job-history` with `position_id`+`skill_id` from real `/positions`/`/skills` rows →
    list returns full `{id, name, other_name}` refs for both, matching `RefDTO`.
  - `PATCH .../job-history/:id` with `company_name`+`employment_year` → applied correctly.
  - `DELETE .../job-history/:id` → removes the row; final list back to `{"data":null}`.
  - RBAC: `HR_OFFICER` token succeeds on GET, 403s ("role HR_OFFICER is not permitted to call this
    route") on DELETE — confirms the symmetric-but-DELETE-is-stricter shape the frontend's `canEdit`
    gate (single boolean, no separate delete gate) already assumes, same tradeoff `FamilyMembersTab`
    makes today.
  - All test rows cleaned up afterward — employee's job-history list confirmed back to empty
    (pristine dev-seed state).
- Confirmed no other frontend file referenced `EducationLicenseTab` or the `"education"` tab id
  before deleting it (`grep -rn "Education & License\|EducationLicenseTab" src` → no matches).

---

## Ask

In the Employee Detail page, replace tab 9 ("Education & License") with a new "Experience History"
tab that shows the employee's prior work experience (e.g. previous employers, job titles,
employment dates) instead of education background.

## Current state — confirmed by reading the code

- `frontend/src/components/workforce/EmployeeDetailPage.tsx:48` — tab list entry
  `{ id: "education", label: "9. Education & License" }`, rendered at line 429 via
  `<EducationLicenseTab employee={employee} />` (imported line 34).
- `frontend/src/components/workforce/tabs/EducationLicenseTab.tsx` — single-record form-style
  display (not a list) of `employee.educationSchoolName`, `educationDegree`,
  `educationFieldOfStudy`, `educationGraduationDate`, plus a static "License tracking — field list
  TBD" placeholder card. No add/edit UI exists on this tab today (read-only display only, per a
  scan of the file — no mutation hook is used).
- `frontend/src/types/workforce.ts:146-150` — the four `education*` fields on `Employee`. Note: the
  inline comment "No education_degree field exists in the real backend schema/API — always empty"
  is **stale** — `backend/manifest/sql/migrations/000049_employee_identity_extension.up.sql` added
  real `education_school_name`/`education_degree`/`education_field_of_study`/
  `education_graduation_date` columns on `employees`, and
  `backend/internal/logic/workforce/employee_registry_mapping.go:251-254` maps them from the DB row.
  `backend/api/v1/workforce/employees.go:75-78,225-228` carries them through the API response and
  update DTO. So education data is real and persisted — this isn't a placeholder being removed for
  free.
- **No "experience" concept exists anywhere in the codebase** — no DB columns, no migration, no
  backend DTO fields, no frontend type fields, no UI. This is a net-new feature, not a rename/relabel
  of existing data.
- Closest existing pattern for a **list-style** history tab (experience is naturally many rows per
  employee, unlike education's single record) is
  `frontend/src/components/workforce/tabs/ContractHistoryTab.tsx` — fetches via a dedicated
  `useEmployeeContractsQuery` hook, renders an active/most-recent item plus a table of prior entries,
  with its own create mutation (`useCreateContractHistoryMutation`). A new
  `tbl_employee_experience`-style child table (mirroring `tbl_employee_contract`) is the natural shape
  for "experience history," not a set of flat columns on `employees` like education used.

## Open questions — need answers before building

1. **Does education data get deleted, or just unlinked from this tab?** Real employee education data
   is persisted today (see above). Replacing the tab removes the only UI surface for it — confirm
   whether that's acceptable (education becomes write-only/dead data, still in the DB and API but
   with no way to view/edit it in the app), or whether education should move somewhere else (e.g.
   merged into Personal & PII tab, which already carries other identity-extension fields from the
   same migration) rather than being orphaned.
2. **Data model for experience history.** Since this is net-new: is it a single free-text/summary
   field (simplest, matches education's current single-record shape), or a repeatable list of
   entries — employer name, job title, start date, end date, description — which better matches
   "history" and the ContractHistoryTab pattern? A list requires a new child table + migration +
   CRUD endpoints; a single field could reuse the same flat-column approach education used.
3. **Who edits it, and when?** Is Experience History entered once at onboarding/employee creation, or
   editable anytime from the detail tab (needs add/edit modal + mutation, unlike the current
   read-only EducationLicenseTab)? Also confirm which RBAC roles can view/edit it (see
   [[rbac_route_permission_pattern]] — new routes need symmetric GET/PATCH role lists).
4. **Tab numbering/label.** Confirm the replacement keeps position 9 with a new label (e.g.
   "9. Experience History") rather than being inserted elsewhere in the tab order.
5. **License tracking sub-section.** `EducationLicenseTab` also holds a "Professional Licenses &
   Certifications" placeholder (marked "field list TBD"). Confirm whether that gets dropped along
   with Education, or needs to land somewhere else, since it isn't part of "experience" either.
