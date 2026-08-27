# Employee List — Avatars Never Load (List Never Requests `photo_url`)

**Source:** User, 2026-08-27: "employee avatar employee list, don't load until we go to detail page
and back it works."

**Status:** Superseded (2026-08-27) — the list avatar this bug was about has been removed entirely.
`EmployeePhotoAvatar` no longer appears in `WorkforceTable.tsx`'s "Worker Name" column, so the
missing-`photo_url`-field bug described below no longer applies to anything in the list. Root
cause below is still accurate history if the avatar is ever re-added, but no fix is needed now.

**Status (superseded):** Open — root cause confirmed live in Chrome; not yet fixed.

**Supersedes:** this file replaces an earlier version of this task
(previously `Employee_List_Avatar_Slow_On_First_Load_frontend.md`) that theorized a browser
connection-congestion/timeout-storm root cause from code reading alone, before live verification was
possible. That theory is **wrong** — see "Ruled out" below — and is replaced by the finding here.

---

## Ask

Same as before: employee avatars in the list don't show on a fresh page load, but a specific
employee's avatar appears after visiting their detail page and navigating back. Find the real cause
and fix it.

## Current state — confirmed live in Chrome (localhost:3000/workforce, backend on :8000), not guessing

- **Reproduced exactly.** Fresh load of `/workforce`: every row shows the initials-fallback circle,
  including EMP-00001 (Ramesh Thorat). Clicked into EMP-00001's detail page — it shows a real photo.
  Navigated back to the list — **only EMP-00001's row** now shows the real photo; every other row
  (EMP-00002 onward) still shows initials. Zoomed screenshot confirms this precisely.
- **Ruled out: connection congestion / timeouts.** `read_network_requests` filtered on `"photo"`
  against the live tab returned **zero** matches on the fresh list load — no `GET /employees/:id/photo`
  requests fire at all, for any row, ever, on a cold list mount. A congestion/timeout story would
  still show a burst of pending/failing requests; there are none. The list simply never asks for the
  data it needs to decide whether to fetch a photo in the first place.
- **Root cause: the list's own field-selection request never includes `photo_url`.** Captured the
  actual `GET /employees` calls the list fires — `fields=id,emp_code,badge_no,full_name,`
  `employment_contract_id,preferred_name,gender,date_of_birth,state,city,join_date,department_id,`
  `line_id,position_id,shift_id,grade_id,employee_status,basic_wage_monthly,`
  `overtime_basic_wage_monthly,created_by` — `photo_url` is absent. This matches
  `WorkforceTable.tsx:215-234`'s `visibleFieldsParam` builder: every column pushes the backend field
  keys it needs (e.g. `columnVisibility.lastName !== false` pushes `"full_name", "employment_contract_id"`
  at line 219), but **no line ever pushes `"photo_url"`**, even though that same `lastName`/"Worker
  Name" column is exactly what renders `<EmployeePhotoAvatar>` (lines 320-325). The backend's list
  endpoint is field-projected by this whitelist (confirmed earlier when speccing the original avatar
  task — `employee_registry_service.go:35`), so a field never requested is never returned, regardless
  of what's actually in the DB.
- **Why this makes `hasPhoto` permanently false for every list row.**
  `EmployeePhotoAvatar.tsx:31`: `const hasPhoto = !!employee.photoUrl;` — since list rows never carry
  `photoUrl`, `hasPhoto` is always `false` for every row from a list fetch, so
  `useEmployeePhotoUrlQuery(employeeId, hasPhoto)`'s `enabled: employeeId !== null && hasPhoto`
  (`useEmployeePhoto.ts:18`) is always `false` — the presign query is never even attempted for a
  list-sourced row. This is the entire bug: not slow, not congested, just never asked for.
- **Why "detail page and back" appears to fix it — for that one employee only.**
  `EmployeePhotoAvatar` is the same component used by both `EmployeeDetailPage.tsx` and
  `WorkforceTable.tsx`, and both call `useEmployeePhotoUrlQuery` with the identical cache key
  `workforceKeys.employeePhoto(employeeId)`. The detail page fetches the employee via
  `GET /employees/:id` with **no field restriction**, so `photoUrl` is genuinely populated there,
  `hasPhoto` is correctly `true`, and the presign query actually runs and populates the React Query
  cache under that employee's `employeePhoto(id)` key. TanStack Query's `useQuery` returns whatever is
  already cached for a key **even when `enabled: false`** — it only skips *fetching*, not *reading*.
  So back on the list, that one row's `EmployeePhotoAvatar` remounts with `enabled: false` (list data
  still lacks `photoUrl`) but finds the cache already warm from the detail-page visit, and renders it.
  Every other row has no such warm cache entry and stays on the fallback — forever, since the list
  fetch that would normally populate `hasPhoto` never asks for the field.

## Recommended approach (not yet built)

- **One-line-ish fix**: add `"photo_url"` to the fields pushed in the `columnVisibility.lastName !== false`
  branch of `visibleFieldsParam` (`WorkforceTable.tsx:219`), alongside `"full_name", "employment_contract_id"`
  — that's the same column that renders the avatar, so gate it the same way the column customization
  already gates every other field.
- Once this ships, list rows will carry a real `photoUrl`, `hasPhoto` will be correct, and the presign
  queries will actually fire for every row with a photo — which means the concurrency concern flagged
  in the original `Employee_List_Display_Avatar_Photo_frontend.md` task (up to ~50 simultaneous
  `GET /employees/:id/photo` requests on a full page) becomes a real, testable condition for the first
  time, rather than a theoretical one. Worth watching for after this fix lands, but it's a separate
  concern from this bug and shouldn't block this one-field fix.

## Open questions

- [ ] None outstanding on the root cause — it's fully confirmed live. Only open item is verifying the
      fix (add the field, confirm avatars render on a cold list load without visiting any detail page
      first) and then watching whether the now-real concurrent-presign-request volume needs the
      batch-endpoint treatment discussed in the original avatar task.
