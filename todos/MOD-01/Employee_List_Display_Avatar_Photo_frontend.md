# Employee List — Display Employee's Avatar/Photo

**Source:** User, 2026-08-27: "create task display employee's avatar in employee list."

**Status:** Done (reverted 2026-08-27)

**Reverted:** User asked to remove the avatar from the employee list again on 2026-08-27.
`EmployeePhotoAvatar` was removed from `WorkforceTable.tsx`'s `lastName`/"Worker Name" column cell
(and the now-unused import dropped); the row reverted to name + employee type text only. This
implementation record is kept for history. See
[[../Employee_List_Avatar_Missing_Photo_Url_Field_frontend.md]] — that follow-on bug-fix task is
superseded by this revert, since there's no list avatar left to fix.

---

## Ask

The employee list table currently shows a fake "avatar" — a circle with the employee's first-name
initial — instead of their actual uploaded profile photo. Replace it with the real photo when one
exists.

## Current state — confirmed by reading the code, not guessing

- **The "Worker Name" column already renders a placeholder circle, not a photo.**
  `WorkforceTable.tsx:317-330` — the `lastName` column's cell renders a hardcoded
  `w-6 h-6 rounded-full` div showing `firstName[0]` (or `lastName[0]`, or `"E"`), never touching
  `employee.photoUrl`.
- **The real photo infrastructure already exists and is used elsewhere.** `EmployeePhotoAvatar.tsx`
  is a working component (upload + display) already wired into `EmployeeDetailPage.tsx` (`size="lg"`)
  and `EmployeePreviewModal.tsx` (`size="lg"`), and — importantly — into a **multi-employee** view,
  `OrgChartTab.tsx:146`, using `size="sm"` for each peer employee. So reusing it for list rows is the
  established pattern in this codebase, not a new one.
- **The list already carries what's needed to know if an employee has a photo, with zero backend
  changes required:**
  - Backend: `EmployeeListItem.PhotoURL` (`backend/api/v1/workforce/employees.go:32`) is already
    part of the list row DTO — `photo_url` is in the registry service's selectable-columns whitelist
    (`employee_registry_service.go:35`).
  - Frontend: `mapEmployeeListItem`/`mapEmployeeDetail` share one mapper that sets
    `photoUrl: dto.photo_url ?? undefined` (`frontend/src/lib/api/mappers.ts:71`), so every row
    already arrives as `Employee` with `.photoUrl` populated (or not) — no new field, no new
    endpoint, no query-param change needed on `GET /employees`.
- **`photoUrl` is a raw storage object key, not a renderable URL.** Per `EmployeePhotoAvatar.tsx`'s
  doc comment and `types/workforce.ts:155-159`, the actual `<img src>` has to come from
  `useEmployeePhotoUrlQuery`, which calls `GET /employees/:id/photo` to get a presigned URL capped
  at 30s, refetched every 20s (`useEmployeePhoto.ts:6-26`) to keep it transparently fresh.
- **This is a per-employee query, and the list is paginated up to 50 rows at a time.** Default page
  size is 50 (`WorkforceTable.tsx:156`, `meQuery.data.rows_per_page` can raise it further). Dropping
  `EmployeePhotoAvatar` into every row unmodified means up to ~50 concurrent
  `GET /employees/:id/photo` presign requests on page load, then again every ~20s for as long as the
  page stays open — a materially bigger multiplier than `OrgChartTab`'s peer list (which is small and
  bounded by direct-reports/peers count, not a page size).
- **No backend rate limiting on this route today** — `GET:/api/v1/workforce/employees/:id/photo` is
  RBAC-gated only (`HRAdmin`, `Supervisor` — `internal/consts/rbac.go:43`), no per-route throttling —
  so nothing currently protects against a 50-row page hammering the presign endpoint.

## Implementation

- Frontend only — no backend or DTO changes.
- In `WorkforceTable.tsx`'s `lastName` (Worker Name) column cell, replaced the hardcoded initials
  div with `<EmployeePhotoAvatar employee={row.original} canEdit={false} size="sm" shape="circle" />`
  (matches `OrgChartTab`'s existing `size="sm"` usage for a compact row context). Name/employeeType
  text next to it unchanged. Display-only — uploads stay on the employee detail page.
- Open question deferred: launched with `EmployeePhotoAvatar` as-is; tune (longer refetch interval,
  lazy viewport fetch, or batch-presign) only if measurement shows a problem at real page sizes.

## Open questions (resolved for v1)

- [x] Presign load: start with `EmployeePhotoAvatar` as-is; revisit if 50-row pages perform poorly.
- [x] List avatar is display-only (`canEdit={false}`); photo upload stays on the detail page.
