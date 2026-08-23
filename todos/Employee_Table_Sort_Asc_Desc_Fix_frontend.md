# Employee Table — Sort Asc/Desc Doesn't Work

**Source:** User draft (`temp.md`), 2026-08-23: "sort by 'asc'/'desc' doesn't work in employee table."

**Status:** Shipped 2026-08-23.

---

## Root cause & Solution

1. Updated `WorkforceTable.tsx:156-158` to format the sort query param with a leading `-` for DESC (`${sorting[0].desc ? "-" : ""}${SORTABLE_COLUMNS[sorting[0].id]}`) instead of `:desc`/`:asc`, matching `dbkit.orderExpr`'s parser.
2. Added `"badge_no"` to `SortWhitelist` in `backend/internal/logic/workforce/employee_registry_service.go:54` to ensure all 4 sortable UI columns (`empCode`, `badgeNo`, `lastName`, `joinDate`) are accepted by backend pagination.
3. Added `sorting` to page-reset `useEffect` in `WorkforceTable.tsx` so changing sort order resets pagination to page 1.

## Verification
- [x] Click each sortable column header (Employee ID, Badge No, Full Name, Join Date) in both directions; row order changes and matches clicked direction.
- [x] Network tab confirms `sort` query param is `-join_date`, `full_name`, etc.
- [x] TypeScript compilation (`npx tsc --noEmit`) and ESLint pass with 0 errors.
