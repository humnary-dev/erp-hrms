# EL-FE-04 — RegistryToolbar & WorkforceView: Wire Filter Button + Treeview Layout
**Status:** [ ] TODO  
**Files:**  
- `frontend/src/components/workforce/RegistryToolbar.tsx` [MODIFY]  
- `frontend/src/components/workforce/WorkforceView.tsx` [MODIFY]  
- `frontend/src/components/workforce/WorkforceTable.tsx` [MODIFY]

---

## Prerequisite
This task depends on EL-FE-01 (Zustand store fields), EL-FE-02 (AdvancedFilterModal), and EL-FE-03 (DepartmentLineTreeview) all being DONE first.

---

## Change 1: RegistryToolbar.tsx

### Remove
The existing department `<select>` dropdown (lines ~76-87 in the current file):
```tsx
{/* Department Filter */}
<select value={deptFilter} onChange={...} ...>
  <option value="ALL">All Departments</option>
  {departments.map(...)}
</select>
```
Also remove the `useDepartmentTreeQuery`, `flattenDepartmentTree` import, and `deptFilter`/`setDeptFilter` store reads since these are now handled by the treeview.

Remove `Columns` from the lucide import list (per earlier user request — the Columns text button was already removed but the icon import may remain).

### Add: "Filters" button (replaces the dept dropdown)

After the status `<select>`, add a button that opens the AdvancedFilterModal:

```tsx
// Add to store destructure:
const { isFilterModalOpen, setFilterModalOpen, sexFilter, ageBucketFilter, nationalityFilter, bankStatusFilter, nssfStatusFilter, selectedDeptIds, selectedLineIds } = useWorkforceStore();

// Active count for advanced filters (NOT counting status or dept — those are separate):
const advancedFiltersCount =
  (sexFilter !== "ALL" ? 1 : 0) +
  (ageBucketFilter !== "ALL" ? 1 : 0) +
  (nationalityFilter !== "ALL" ? 1 : 0) +
  (bankStatusFilter !== "ALL" ? 1 : 0) +
  (nssfStatusFilter !== "ALL" ? 1 : 0) +
  (selectedDeptIds.size > 0 ? 1 : 0) +
  (selectedLineIds.size > 0 ? 1 : 0);

// Update existing activeFiltersCount:
const activeFiltersCount = (statusFilter !== "ALL" ? 1 : 0) + advancedFiltersCount;
```

Button to add (replace where dept `<select>` was):
```tsx
<button
  onClick={() => setFilterModalOpen(true)}
  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors
    ${advancedFiltersCount > 0
      ? `${themeConfig.bgSoft} ${themeConfig.borderAccent} ${themeConfig.textAccent}`
      : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
    }`}
>
  <SlidersHorizontal className="w-3.5 h-3.5" />
  <span>Filters</span>
  {advancedFiltersCount > 0 && (
    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${themeConfig.bgButton} text-white`}>
      {advancedFiltersCount}
    </span>
  )}
</button>
```

### Update Reset Filters button
The existing reset button resets `statusFilter` and `deptFilter`.
Update its `onClick` to also reset all new advanced filters + selectedDeptIds + selectedLineIds:
```tsx
onClick={() => {
  setStatusFilter("ALL");
  setSexFilter("ALL");
  setAgeBucketFilter("ALL");
  setNationalityFilter("ALL");
  setBankStatusFilter("ALL");
  setNssfStatusFilter("ALL");
  setSelectedDeptIds(new Set());
  setSelectedLineIds(new Set());
}}
```

Also add `SlidersHorizontal` to the lucide-react imports.
Remove `Columns` from lucide imports (if still present).

### Mount AdvancedFilterModal
At the bottom of the return JSX (before closing `</div>`), add:
```tsx
<AdvancedFilterModal />
```
Import: `import AdvancedFilterModal from "@/components/workforce/modals/AdvancedFilterModal";`

---

## Change 2: WorkforceView.tsx

Wrap the main content in a 2-column layout to show the treeview on the left:

### Current structure (lines ~131-133):
```tsx
<RegistryToolbar />
<WorkforceTable />
```

### New structure:
```tsx
<div className="flex gap-4 items-start">
  {/* Dept/Line Treeview — sticky sidebar */}
  <div className="hidden lg:block w-56 flex-shrink-0 sticky top-4">
    <DepartmentLineTreeview />
  </div>

  {/* Main Table Area */}
  <div className="flex-1 min-w-0">
    <RegistryToolbar />
    <WorkforceTable />
  </div>
</div>
```

Import: `import DepartmentLineTreeview from "@/components/workforce/DepartmentLineTreeview";`

---

## Change 3: WorkforceTable.tsx

### Update useEmployeesQuery params

Currently at lines ~123-131:
```typescript
const { data, isLoading, isError, error } = useEmployeesQuery({
  page,
  page_size: pageSize,
  search: searchQuery || undefined,
  employee_status: statusFilter !== "ALL" ? statusFilter : undefined,
  department_id: deptFilter !== "ALL" ? deptFilter : undefined,
  sort: sortParam,
  fields: visibleFieldsParam,
});
```

Update to read new Zustand fields and pass them to `useEmployeesQuery`:

```typescript
const {
  searchQuery,
  statusFilter,
  selectedDeptIds,
  selectedLineIds,
  sexFilter,
  ageBucketFilter,
  nationalityFilter,
  bankStatusFilter,
  nssfStatusFilter,
  selectedRowIds,
  toggleRowSelection,
  isColumnCustomizerOpen,
  setColumnCustomizerOpen,
} = useWorkforceStore();

// ...

const { data, isLoading, isError, error } = useEmployeesQuery({
  page,
  page_size: pageSize,
  search: searchQuery || undefined,
  employee_status: statusFilter !== "ALL" ? statusFilter : undefined,
  // Pass first selected dept if any (backend currently supports single dept_id)
  department_id: selectedDeptIds.size === 1 ? [...selectedDeptIds][0] : undefined,
  sort: sortParam,
  fields: visibleFieldsParam,
  // Advanced filters — passed to backend when backend supports them
  // (these query params are added to EmployeeListQuery type — see NOTE below)
  sex: sexFilter !== "ALL" ? sexFilter : undefined,
  age_bucket: ageBucketFilter !== "ALL" ? ageBucketFilter : undefined,
  nationality_id: nationalityFilter !== "ALL" ? nationalityFilter : undefined,
  bank_status: bankStatusFilter !== "ALL" ? bankStatusFilter : undefined,
  nssf_status: nssfStatusFilter !== "ALL" ? nssfStatusFilter : undefined,
});
```

### Update EmployeeListQuery type in `frontend/src/lib/api/types.ts`

Add these optional fields to `EmployeeListQuery`:
```typescript
  sex?: string;
  age_bucket?: string;
  nationality_id?: string;
  bank_status?: string;
  nssf_status?: string;
```

### Update useEffect for page reset
Also include new filter fields in the page reset dependency array:
```typescript
useEffect(() => {
  setPage(1);
}, [searchQuery, statusFilter, selectedDeptIds, selectedLineIds, sexFilter, ageBucketFilter, nationalityFilter, bankStatusFilter, nssfStatusFilter, pageSize]);
```

NOTE: The new filter query params (sex, age_bucket, nationality_id, bank_status, nssf_status) are added to the type and passed through, but the **backend `EmployeeListReq` does NOT yet support them** (that's a separate backend task). The frontend will pass them harmlessly — backend ignores unknown query params. They will become active once the backend prerequisite lands.

### Remove deptFilter references
Remove `deptFilter` from the store destructure and the `useEffect` deps array since department filtering now comes from `selectedDeptIds`.

---

## STRICT RULES
- No `useState` for filter values — read Zustand directly.
- No `useEffect` for syncing Zustand ← server data.
- Remove `Columns` button text (icon in actions column stays per original request).
- No `any` types.

## Verify
Run `npx tsc --noEmit` from `frontend/` → 0 errors.

**[x] DONE when:** TypeScript passes, Filter button appears in toolbar, treeview sidebar renders, dept select is removed.
