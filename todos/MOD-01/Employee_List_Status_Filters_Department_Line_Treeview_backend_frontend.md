# Employee List (Workforce Registry) — Status Options, Advanced Filter Modal, Department/Line Treeview

**Source draft:** [temp.md](../../temp.md) (repo root), reproduced here verbatim for traceability:

> ## status dropdown list, add UDC, (permanent contract),Resigned, Abundant
>
> ## filtered button replace department dropdown list, it will be trigger filtered modal form.
>
> ### sex: Male, Female, Other
> ### age: 20-30, 31-40, 41-50, 51+
> ### nationality dropdown list
> ### bank status (Has, Not Yet, All)
> ### nssf status (Has, Not Yet, All)
> ### labor license status (Has, Not Yet, All)
> ### Education Level: Bachelor's Degree, Master's Degree, Ph.D., Diploma, Certificate, High School, Middle School, Elementary School
>
> ## department & production line treeview and treeview item has checkbox and number of employee, it will auto trigger filtering when user check/uncheck item, and update the employee table. Also add a button to show list of department & production line.

**Status:** Backend Prerequisites are implemented (✅-marked items below) except labor license, which stays deferred per its own item's recommendation. Frontend macro tasks are separate work — as of this update, another session/agent is already picking those up concurrently using this doc as spec (the state scaffolding for filters/modal/treeview has already landed in `useWorkforceStore.ts`). Delete `temp.md` once this doc is reviewed and superseded.

**This was NOT a frontend-only task**, despite the draft reading that way — the research found several pieces of data the new filters need (labor license, list-level sex/DOB/nationality/NSSF/education) that either didn't exist on the list endpoint yet or didn't exist in the schema at all. See **Backend Prerequisites** for what's done vs. deferred. Each frontend macro task below states exactly which backend prerequisite(s) block it.

**Correction to the original research** (found while implementing, not caught during planning): `tbl_termination` (`backend/manifest/sql/migrations/000010_tbl_termination.up.sql`) already existed with a `termination_type VARCHAR(20) CHECK (... IN ('RESIGNED','TERMINATED','ABANDONMENT'))` column and a free-text `termination_reason`. The original research pass searched for a column literally named `termination_reason` on `employees`-adjacent tables and missed this dedicated table, wrongly concluding "no termination reason tracking exists anywhere." In reality `internal/logic/workforce/termination.go`'s `Terminate()` already implements Open Question 2's recommended option (a): `employees.employee_status` always flips to a single `'TERMINATED'` value, and the actual distinguishing reason (RESIGNED / TERMINATED-as-a-type / ABANDONMENT) lives in this sibling table. This made the termination-reason prerequisite much smaller than planned — see its item below for exactly what shipped.

---

## Open Design Questions — resolve before Macro Task 1

The draft's status-dropdown line conflates two different data models already in this codebase. Whoever picks this up needs an explicit decision here, not a silent guess:

1. **"UDC (permanent contract)" is a contract type, not an employee status.** `employee_status` (`employees.employee_status`, `backend/manifest/sql/migrations/000002_employees.up.sql:63`) is a DB `CHECK`-constrained column with exactly 4 values today: `ACTIVE, PROBATION, SUSPENDED, TERMINATED`. Frontend mirror: `EmployeeStatus` in `frontend/src/types/workforce.ts:1`. "UDC" (Undetermined Duration Contract — the Cambodian labor-law term for a permanent contract) already exists as an **employment contract type** code, `PERMANENT`, on `tbl_employment_contract` (`ContractType` in `frontend/src/types/workforce.ts:2`: `"PERMANENT" | "PROBATION" | "FDC" | "TEMP" | "APPRENTICE" | "AGENCY"`), filtered today via the separate `employee_type` query param (`employee_registry_service.go:66-72`).
   **Decision needed:** does "add UDC to the status dropdown" actually mean *"the existing contract-type filter should show 'UDC / Permanent' as a label for the `PERMANENT` code"* (no schema change, just a label/UX fix — likely what's actually wanted), or is a genuinely new employee-status value being requested? Recommend the former; flagging because implementing the latter without confirming would add a status value that duplicates existing contract-type data and desyncs from it.

2. ✅ **RESOLVED — "Resigned" and "Abundant" already had almost everything they needed.** Correcting the original research: `tbl_termination.termination_type` (`backend/manifest/sql/migrations/000010_tbl_termination.up.sql:8`) already distinguished `RESIGNED` / `TERMINATED` / `ABANDONMENT` as of migration 10 — `employees.employee_status` collapses to one `'TERMINATED'` value regardless (`termination.go:48`), but the real reason has lived in this sibling table all along. "Abundant" was confirmed to mean **"Redundant"** (laid off / retrenched — a distinct legal termination category from voluntary resignation under Cambodian labor law). Shipped: migration `000067_termination_type_add_redundant` widens the `tbl_termination_termination_type_check` constraint to add `'REDUNDANT'`; `TerminationTypeRedundant = "REDUNDANT"` added to `termination.go`'s const block; `EmployeeTerminateReq.TerminationType`'s validation tag (`employees.go`) updated to `v:"required|in:RESIGNED,TERMINATED,ABANDONMENT,REDUNDANT"`. This was option (a) from the original two choices below, already substantially built — no new column, no `employee_status` change, every existing `status === "TERMINATED"` branch untouched.
   <details><summary>Original two options (kept for history)</summary>
   (a) Add a termination-reason field alongside the existing single `TERMINATED` status. (b) Widen `employee_status` itself to add `RESIGNED`/`REDUNDANT` as first-class statuses. (a) was recommended and — it turns out — already 90% built.
   </details>

3. **Education Level's 8 fixed options vs. the actual column.** `employees.education_degree` (`backend/manifest/sql/migrations/000049_employee_identity_extension.up.sql:9`) is freeform `VARCHAR(80)` text, not an enum or lookup table — there's nothing stopping a user from having typed "BSc" or "Bachelor" or "បរិញ្ញាបត្រ" into it today. Filtering against exactly 8 named levels either means (a) migrating this column to a real constrained enum/lookup (clean, but a data-migration problem for any existing free-text values), or (b) fuzzy-matching stored text against the 8 buckets (fragile, will silently miss rows). **Recommend (a)** given the request specifies an exact fixed list — treat it the same as `employee_status`/`ContractType` (a `CHECK` constraint or small lookup table), not free text.

---

## Backend Prerequisites

Everything here lives in `backend/`. None of it is new for the sake of it — each item is required by a specific frontend macro task below (cross-referenced).

- [x] **Termination reason — shipped, much smaller than planned** (blocks Macro Task 1). Turned out `tbl_termination.termination_type` already existed (see the correction note above) — no new column, no `termination.go` request-struct change needed.
  - Migration `backend/manifest/sql/migrations/000067_termination_type_add_redundant.{up,down}.sql`: widens `tbl_termination_termination_type_check` to add `'REDUNDANT'`.
  - `termination.go`: added `TerminationTypeRedundant = "REDUNDANT"` to the existing const block.
  - `employees.go`: `EmployeeTerminateReq.TerminationType` validation tag → `v:"required|in:RESIGNED,TERMINATED,ABANDONMENT,REDUNDANT"`.
  - `EmployeeListReq`/`List()` (`employee_registry_service.go`): new `termination_type` query param (`v:"in:RESIGNED,TERMINATED,ABANDONMENT,REDUNDANT"`), filtered via `id IN (SELECT employee_id FROM tbl_termination WHERE termination_type = ?)`.
  - **Still open, frontend-side, not done here:** `TerminateModal.tsx` (`frontend/src/components/workforce/modals/`) needs a "Redundant" option added to whatever UI already lets the user pick RESIGNED/TERMINATED/ABANDONMENT on termination (that picker must already exist client-side, since the backend has required this field since migration 10) — belongs to whatever task owns the terminate flow, flagging so it isn't forgotten.

- [x] **List-level demographic/derived filters — shipped.** `EmployeeListReq` (`backend/api/v1/workforce/employees.go`) gained `sex` (`v:"in:MALE,FEMALE,OTHER"`), `age_min`/`age_max` (int), `nationality_id`, `nssf_status` (`v:"in:HAS,NOT_YET"`). `List()` (`employee_registry_service.go`) WHERE-clauses: `gender = ?`; `EXTRACT(YEAR FROM AGE(date_of_birth)) >= / <= ?`; `nationality_id = ?`; `nssf_no IS NOT NULL AND nssf_no != ''` / the inverse. Verified live via curl against the dev DB (`sex=MALE` → 18 of 53; `age_min=30&age_max=40` → 43; `nssf_status=HAS` → 52). The list *response payload* (`EmployeeListItem`) was deliberately left unchanged — these are query-only filters, not new visible columns.
  - Frontend still needs to send `age_min`/`age_max` derived from `ageBucketFilter`'s named buckets (`"20-30"` → `age_min=20&age_max=30`, `"51+"` → `age_min=51` with `age_max` omitted) — that mapping lives in Macro Task 3, not done here.

- [x] **Bank-account-has filter — shipped.** `EmployeeListReq.BankStatus` (`v:"in:HAS,NOT_YET"`) → `id IN (SELECT employee_id FROM employee_bank_accounts WHERE is_active = TRUE)` / `NOT IN (...)`.

- [x] **Education level as a constrained value — shipped, option (a) from Open Question 3.** Checked the actual dev data before writing the migration: all 53 seeded employees had `education_degree IS NULL` (zero existing free-text values), so no backfill/normalization was needed. Migration `backend/manifest/sql/migrations/000068_education_degree_check_constraint.{up,down}.sql` adds `CHECK (education_degree IS NULL OR education_degree IN ('BACHELOR','MASTER','PHD','DIPLOMA','CERTIFICATE','HIGH_SCHOOL','MIDDLE_SCHOOL','ELEMENTARY_SCHOOL'))`. `EmployeeListReq.EducationDegree` (matching `v:"in:..."` list) added, filtered via exact match.
  - **Related pre-existing mapper bug — NOT fixed here (frontend, out of this backend pass's scope):** `mapEmployeeDetail` (`frontend/src/lib/api/mappers.ts:150`) still hardcodes `educationDegree: ""` instead of reading `dto.education_degree`, even though the column/DTO field now exist end-to-end. One-line fix, still pending.

- [ ] **Labor license — still does not exist, deferred as originally recommended.** No backend work done here; `frontend/src/components/workforce/tabs/EducationLicenseTab.tsx:60-65`'s placeholder banner is unchanged. Split into its own doc when scoped.

- [x] **Department/production-line employee counts — shipped, and went further than the original two suboptions.**
  - RBAC: `GET /api/v1/workforce/org/headcount` and `GET /api/v1/workforce/org/departments` (`backend/internal/consts/rbac.go`) both now include `RoleHROfficer` — verified live: both routes returned `200` for an `HR_OFFICER`-role token where they previously would have 403'd.
  - `Headcount()` (`backend/internal/logic/workforce/org_structure_service.go`): now also queries `production_lines` per department and computes each line's actual headcount (`employees WHERE line_id = ?`), nested under the department as a new `HeadcountRow.Lines []LineHeadcountRow` field (`backend/api/v1/workforce/org_structure.go`) — one call now returns the full department→line tree with counts at both levels, which supersedes both original sub-bullets (no separate line-count endpoint needed, and no client-side merge needed since lines arrive already nested). Verified live via curl: a real department returned `actual_headcount: 14` with two nested lines (`7` and other counts).
  - **Not done — explicitly deferred, not silently dropped:** counts are **not** filter-aware (they reflect all active, non-archived employees regardless of the Macro Task 1/3 filters currently applied in the UI). Whether the treeview needs "live" counts that shrink as filters are applied is still an open call for whoever builds Macro Task 4 — the query would need to accept the same param set as `EmployeeListReq` if so. Flagging again here since it wasn't resolved, just deferred.
  - **New, not originally planned:** `EmployeeListReq` also gained `department_ids`/`line_ids` (comma-separated, `WhereIn`-based) alongside the existing singular `department_id` — added because the concurrent frontend work already committed to `Set<string>` multi-select state (`selectedDeptIds`/`selectedLineIds` in `useWorkforceStore.ts`) while this backend pass was in progress, resolving Macro Task 4's "real scope decision" callout below in favor of multi-select. Verified live: 2-department `department_ids` filter returned a superset of the single-department result (19 vs. 5), confirming the `IN` clause works correctly.

- [x] ~~**Merged department + production-line hierarchy endpoint**~~ **Resolved — became moot.** Neither original option (a) new merged endpoint or (b) client-side merge was needed: `GET /org/headcount` (see above) now returns the full department→line tree with counts nested at both levels in one call, so it doubles as the merged-hierarchy source for the treeview — `GET /org/departments` itself is unchanged (still self-nested departments only, no lines) and doesn't need to be the data source Macro Task 4 builds against.

---

## Frontend — Macro Task Breakdown

Ordered by dependency; each is independently reviewable/shippable. All state additions follow the existing `useWorkforceStore.ts` pattern (plain fields + setters, not persisted — matching how `statusFilter`/`deptFilter` already behave, since filters resetting on reload is today's existing behavior for this page, not something to change here).

### Macro Task 1 — Status filter dropdown: contract-type label fix + termination reason

**Backend dependency:** Open Question 1 (label-only, no backend change) + Open Question 2 / termination-reason prerequisite above.

- [ ] Resolve Open Question 1: if "UDC" is confirmed to mean the existing `PERMANENT` contract type, this is **not** a change to `RegistryToolbar.tsx`'s status `<select>` at all — it belongs to wherever the contract-type/`employee_type` filter is surfaced in the UI (confirm whether one currently exists in the toolbar at all; the research found only `statusFilter`/`deptFilter` wired into `RegistryToolbar.tsx` today, no `employee_type` UI filter despite the backend supporting the query param — may need to *add* a contract-type dropdown, separate from this status one).
- [ ] Add "Resigned"/"Redundant" (final wording per Open Question 2) as selectable filter options. If option (a) was chosen: the status `<select>` in `RegistryToolbar.tsx` (currently `ALL/ACTIVE/PROBATION/SUSPENDED/TERMINATED`, lines ~62-87) needs its `TERMINATED` handling to expand into a two-level pick (status=TERMINATED + reason) or two additional synthetic options that map to `status=TERMINATED&termination_reason=RESIGNATION` / `=REDUNDANCY` under the hood — `useWorkforceStore.ts` needs a paired `terminationReasonFilter` field alongside `statusFilter` for this.
- [ ] Update `useEmployeesQuery`'s params (`WorkforceTable.tsx` ~lines 123-131) to pass the new `termination_reason` param when set.
- [ ] Update `activeFiltersCount`/"Reset Filters" (`RegistryToolbar.tsx` ~lines 50, 89-100) to account for the new field.

### Macro Task 2 — Filter modal shell

**Backend dependency:** none (pure UI scaffold; fields wired in Macro Task 3).

- [ ] New `isFilterModalOpen`/`setFilterModalOpen` boolean pair in `useWorkforceStore.ts`, matching the existing modal-state pattern (`isTerminateModalOpen`/`setTerminateModalOpen` etc.).
- [ ] New component, e.g. `frontend/src/components/workforce/modals/AdvancedFilterModal.tsx` — no existing filter-modal or checkbox-tree component exists anywhere in the frontend to extend (confirmed via repo-wide search), this is net-new. Follow the established modal shell pattern from `TerminateModal.tsx`/`ReinstateModal.tsx`: `if (!isFilterModalOpen) return null;` early return, fixed-overlay, `useThemeConfig()` for styling.
- [ ] Replace the current plain "All Departments" `<select>` in `RegistryToolbar.tsx` with a "Filter" button that opens this modal (per the draft's literal request) — decide whether the department filter moves *entirely* into the modal (draft implies yes: "filtered button replace department dropdown list") or the modal is *additive* to a still-present simple department dropdown. Recommend fully replacing it per the draft's wording, since Macro Task 4's treeview supersedes the flat dropdown anyway.
- [ ] Modal needs Apply / Reset / Cancel actions, matching `activeFiltersCount` semantics already established for the toolbar's existing "Reset Filters" button.

### Macro Task 3 — Filter modal fields (sex, age, nationality, bank, NSSF, labor license, education)

**Backend dependency:** all six "List-level demographic/derived filters" + "Bank-account-has filter" + "Education level" prerequisites above. Ship without labor license first (its own backend schema is unscoped — see Backend Prerequisites) and add it once that lands, rather than blocking this whole macro task on it.

- [ ] Sex: 3-option select/radio (`Male/Female/Other`), new `sexFilter` field in `useWorkforceStore.ts`.
- [ ] Age: 4 fixed buckets (`20-30/31-40/41-50/51+`) as radio/segmented-control (not freeform range inputs, per the draft's exact wording) — new `ageBucketFilter` field, mapped to `age_min`/`age_max` query params on send.
- [ ] Nationality: dropdown — **reuse `useNationalitiesQuery()`** (`frontend/src/hooks/useEmployees.ts:23-28`), already powering the equivalent dropdown in `PersonalPiiTab.tsx` (~line 519-538). Don't build a new nationality-fetch hook.
- [ ] Bank status: 3-option (`Has/Not Yet/All`) — new `bankStatusFilter` field.
- [ ] NSSF status: 3-option (`Has/Not Yet/All`) — new `nssfStatusFilter` field.
- [ ] Labor license status: 3-option (`Has/Not Yet/All`) — new `laborLicenseStatusFilter` field. **Blocked** until the separate labor-license backend doc (see Backend Prerequisites) lands; build the UI control now but leave it disabled/hidden behind a check for whether the backend field exists, or simply land this checkbox last.
- [ ] Education level: dropdown, the 8 fixed values from the draft verbatim — depends on Open Question 3's resolution for how the value is stored/matched server-side.
- [ ] Wire all of the above into `useEmployeesQuery`'s params (`WorkforceTable.tsx`) and into `activeFiltersCount`.

### Macro Task 4 — Department & production-line treeview

**Backend dependency:** "Department/production-line employee counts, filter-aware" + "Merged department + production-line hierarchy" prerequisites above (or their frontend-side equivalent if choice (b), client-side merge, is taken).

- [ ] Net-new checkbox-tree component (no existing one to extend — confirmed via search). Build it generically enough to take a nested `{id, label, count, children}[]` shape rather than hardcoding department/line specifics, since it has no precedent to match against in this codebase.
- [ ] Data + counts, one call: `GET /org/headcount` now returns `{data: [{department, plant, authorized_headcount, actual_headcount, lines: [{line, actual_headcount}]}]}` — the full department→line tree with counts at both levels already nested, first real frontend consumer of this endpoint (previously unused anywhere, confirmed via repo-wide grep). No separate `GET /org/departments` + `GET /org/lines` fetch/merge needed for the treeview specifically (that pair is still what the plain, non-treeview dropdown elsewhere in the codebase uses, unrelated). Add a `useHeadcountQuery()` hook (`frontend/src/hooks/useOrgStructure.ts`, alongside `useDepartmentTreeQuery`) calling a new `fetchHeadcount()` in `frontend/src/lib/api/lines.ts` or `plants.ts`.
- [ ] Counts are **not filter-aware today** (confirmed: they reflect all active employees, not the currently-applied Macro Task 1/3 filters) — this was explicitly deferred rather than resolved (see Backend Prerequisites' headcount item). If live/filtered counts are actually wanted, that's a backend follow-up (the headcount query would need to accept the same param set as `EmployeeListReq`), not something to fake client-side.
- [x] ~~Checkbox check/uncheck auto-triggers filtering~~ **Scope decision resolved (see Backend Prerequisites' headcount item above): multi-select.** `useWorkforceStore.ts` already has `selectedDeptIds`/`selectedLineIds` as `Set<string>` (landed concurrently with this backend pass), and the backend now accepts `department_ids`/`line_ids` (comma-separated) on `GET /employees` to match — join the two: send `Array.from(selectedDeptIds).join(",")` as `department_ids` (and same for lines) whenever the set is non-empty, omit the param when empty (= no filter, matches every other optional param's convention here). Still to build: the actual auto-trigger-on-toggle wiring into `useEmployeesQuery`'s params in `WorkforceTable.tsx`.
- [ ] "Button to show list of department & production line": strongest candidate is linking to the **already-existing** `/core-shared` Core-Shared Master Hub (`frontend/src/app/(dashboard)/core-shared/page.tsx`), which already has "Departments & Sub-Units" (line ~116) and "Production Lines & Bays" (line ~130) cards opening full CRUD list/manage modals (`DepartmentFormModal`/`ProductionLineFormModal`). **Confirm with the requester before building a new list view from scratch** — this may just need a `<Link href="/core-shared">` (or a deep link into one of its modals) from the treeview's header, not a new component.

---

## Explicitly Not Changing

- No change to how `searchQuery`, `statusFilter`(beyond Macro Task 1's reason addition), or pagination work today.
- No change to `EmployeeListItem`'s response payload shape for the new demographic filters (Macro Task 3) — they're query-param-only `WHERE` additions, the table's visible columns are a separate, already-existing customization system (`TableColumnCustomizerModal.tsx`) and out of scope here.
- Labor license **tracking** (the actual data-entry UI on the employee detail page, `EducationLicenseTab.tsx`) is out of scope for this doc — only the *list filter* for it is mentioned here, and even that is explicitly deferred until the schema exists (see Backend Prerequisites).
