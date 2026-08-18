# EL-FE-03 — DepartmentLineTreeview: Checkbox Tree Component
**Status:** [ ] TODO  
**File:** `frontend/src/components/workforce/DepartmentLineTreeview.tsx` [NEW FILE]

---

## Background

No checkbox-tree component exists in this codebase. We are building one for dept/line navigation.
Data sources:
- `useDepartmentTreeQuery()` from `@/hooks/useOrgStructure` → `GET /org/departments` returns `DepartmentTreeNodeDTO[]`
- `fetchProductionLines()` from `@/lib/api/lines.ts` → `GET /org/lines`

We merge them client-side: each production line (`department_id` field) becomes a leaf child under its parent department node.

## DepartmentTreeNodeDTO shape (from types.ts)
```typescript
interface DepartmentTreeNodeDTO {
  id: string;
  code: string;
  name: string;
  parent_id?: string;
  children?: DepartmentTreeNodeDTO[];
  authorized_headcount?: number;
  is_active: boolean;
}
```

## ProductionLineDTO shape (from lib/api/lines.ts)
```typescript
interface ProductionLineDTO {
  id: string;
  code: string;
  name: string;
  department_id: string;
  is_active: boolean;
}
```

## Merged Tree Node Type (define inside component file)
```typescript
interface TreeNode {
  id: string;
  label: string;   // e.g. "Assembly (ASM)"
  type: "dept" | "line";
  children?: TreeNode[];
}
```

## Data Fetching

Use 2 separate queries — do NOT create new hooks, use existing utilities:

```typescript
import { useDepartmentTreeQuery, flattenDepartmentTree } from "@/hooks/useOrgStructure";
import { useQuery } from "@tanstack/react-query";
import { fetchProductionLines } from "@/lib/api/lines";

// For lines:
const linesQuery = useQuery({
  queryKey: ["org", "lines"],
  queryFn: () => fetchProductionLines(),
  staleTime: 5 * 60 * 1000,
});
```

## Client-Side Tree Merge Logic

Build `mergedTree: TreeNode[]` using `useMemo`:

```typescript
const mergedTree = useMemo(() => {
  if (!departmentTree || !linesQuery.data) return [];
  
  function convertDept(dept: DepartmentTreeNodeDTO): TreeNode {
    const deptLines = (linesQuery.data ?? [])
      .filter((l) => l.department_id === dept.id && l.is_active)
      .map((l): TreeNode => ({
        id: l.id,
        label: `${l.name} (${l.code})`,
        type: "line",
      }));

    const subDepts = (dept.children ?? []).map(convertDept);
    
    return {
      id: dept.id,
      label: `${dept.name} (${dept.code})`,
      type: "dept",
      children: [...subDepts, ...deptLines],
    };
  }
  
  return departmentTree.map(convertDept);
}, [departmentTree, linesQuery.data]);
```

## Zustand State Used

```typescript
const {
  selectedDeptIds,
  toggleSelectedDeptId,
  selectedLineIds,
  toggleSelectedLineId,
  setSelectedDeptIds,
  setSelectedLineIds,
} = useWorkforceStore();
```

## Component Output / Layout

The component renders a compact side-panel style tree (no modal, embedded in WorkforceView sidebar area).
- Header row: "Departments & Lines" label + small "Clear" link (calls `setSelectedDeptIds(new Set())` + `setSelectedLineIds(new Set())`) shown only when something is selected
- Each tree node is a row with: `[checkbox] [icon] Label`
  - Dept nodes: folder icon (`Folder` from lucide-react), bold label
  - Line nodes: indented, `GitBranch` or `ArrowRight` icon, lighter text
- Checkbox state:
  - Dept node checked = `selectedDeptIds.has(node.id)`
  - Line node checked = `selectedLineIds.has(node.id)`
  - On checkbox change: call `toggleSelectedDeptId(node.id)` or `toggleSelectedLineId(node.id)`
- Expand/collapse: each dept node has a toggle chevron (`ChevronRight`/`ChevronDown`) to show/hide its children. Use local `expandedIds: Set<string>` state via `useState`.

### Initial State: all dept nodes expanded

```typescript
const [expandedIds, setExpandedIds] = useState<Set<string>>(
  () => new Set(departmentTree?.map((d) => d.id) ?? [])
);
```

## Link to Core-Shared

At the bottom of the panel, add a small link:
```tsx
<a href="/core-shared" className="text-xs text-blue-500 hover:underline flex items-center gap-1 mt-2">
  <ExternalLink className="w-3 h-3" /> Manage Departments & Lines
</a>
```

## Styling
- Compact: `text-xs`, node rows `py-1 px-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded`
- Selected dept: `bg-blue-500/10 dark:bg-blue-500/20 border-l-2 border-blue-500`
- Use `useThemeConfig().themeConfig.borderAccent` for selected border color
- Panel: `bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2`
- Loading state: 3 skeleton rows (just `div` with `animate-pulse bg-slate-200 dark:bg-slate-700 rounded h-4 w-full`)

## STRICT RULES
- NO `useState` for filter values (selectedDeptIds, selectedLineIds) — those live in Zustand.
- `expandedIds` IS allowed as local `useState` (it's pure UI state, not filter state).
- NO `useEffect` for syncing Zustand state.
- No `any` types.
- Keep component self-contained — no props passed in for filter state.

## Verify
Run `npx tsc --noEmit` from `frontend/` → 0 errors.

**[x] DONE when:** Component renders tree correctly from API data, TypeScript passes.
