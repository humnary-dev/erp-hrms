# Employee List — Default Sort by Employee Code (Ascending)

**Source:** User, 2026-08-24: "create task default employee list sort by employee code asc."

**Status:** Open — not started. Task/spec only; no implementation yet.

---

## Ask

When the employee list loads with no sort applied by the user, it should default to ordering by
employee code, ascending — instead of whatever it currently defaults to.

## Current state — confirmed by reading the code, not guessing

- **Sorting is server-side, not client-side.** `WorkforceTable.tsx` uses `manualSorting: true`
  (line 557); any sort change updates `sorting` state and refetches from the backend via
  `useEmployeesQuery` (lines 191, 552-555) — it's never just re-sorting already-loaded rows.
- **Frontend sort state starts empty**: `const [sorting, setSorting] = useState<SortingState>([])`
  (`WorkforceTable.tsx:113`). When empty, no `sort` query param is sent at all (lines 156-158) — the
  frontend defers entirely to whatever the backend does with no `sort` param.
- **Backend's current default is `created_at DESC`, not employee code**:
  `employee_registry_service.go:55` sets `DefaultSort: "created_at desc"` on the `dbkit.ListOptions`
  passed into the list query. `dbkit.ListParams.orderExpr` (`dbkit/pagination.go:71-92`) falls back
  to this whenever `sort` is empty or unwhitelisted (lines 88-90) — so this is the literal root of
  what needs to change.
- **`emp_code` is already whitelisted and cheap to sort by**: the sort whitelist
  (`employee_registry_service.go:50-54`) includes `emp_code`, and `employees` has a unique composite
  index `idx_employees_emp_code_tenant ON employees(tenant_id, emp_code)`
  (`manifest/sql/migrations/000002_employees.up.sql:96`) — since list queries are already
  tenant-scoped, this index makes `ORDER BY emp_code` index-backed, not a new cost.
- **Bonus correctness benefit, not just cosmetic**: `created_at` has no uniqueness constraint, so
  today's default sort is not a fully stable key for pagination — rows with identical/near-identical
  `created_at` values could shift between pages under concurrent inserts. `emp_code` is unique per
  tenant, so switching the default to it also makes default-order pagination deterministic.

## Recommended approach (not yet built)

- **Backend**: change `DefaultSort: "created_at desc"` to `DefaultSort: "emp_code asc"` in
  `employee_registry_service.go:55`. This is the actual fix — since the frontend sends no `sort`
  param by default, this one line changes the real default for every page load.
- **Frontend, worth a look but likely not required**: because `sorting` state starts as `[]`, the
  "Employee Code" column header won't show an active-sort indicator (arrow) even once the backend is
  silently sorting by it — a minor UX mismatch between "what's actually sorted" and "what the header
  shows." Two options: leave as-is (data is correctly sorted, just no visual affordance on load), or
  initialize `sorting` to `[{ id: "empCode", desc: false }]` so the header reflects the active default
  sort from first paint. See open questions.

## Open questions

- [ ] Should the frontend also initialize `sorting` state to show the Employee Code column as
      actively sorted (ascending arrow) on first load, or is a silent backend-only default sufficient?
- [ ] Any other list/table in the app relying on the current `created_at desc` employee ordering
      that this change could visibly affect (e.g. a dashboard "recently added employees" widget) —
      worth a quick grep for other callers of this same list endpoint before changing the shared
      default.
