# EL-FE-05 — Merge Employee ID & Join Date into Single Column
**Status:** [x] DONE  
**File:** `frontend/src/components/workforce/WorkforceTable.tsx`

---

## Background & Objective
To optimize horizontal table space in the Workforce Registry, combine **Employee ID (`empCode`)** and **Date of Joined (`joinDate`)** into a single stacked column cell (matching the pattern used by *Worker Name & Type* and *Dept & Line*).

---

## Changes Required in `frontend/src/components/workforce/WorkforceTable.tsx`

### Step 1 — Update `WORKFORCE_COLUMN_OPTIONS`
Update the `empCode` column option and remove the redundant standalone `joinDate` option:

```typescript
  // --- Identity & Demographics ---
  { id: "empCode", label: "Employee ID & Join Date (ID និងថ្ងៃចូលបម្រើការងារ)", category: "core", description: "Employee identification code and official onboarding join date", isMandatory: false },
```

### Step 2 — Update `visibleFieldsParam`
Ensure `emp_code` and `join_date` are both projected when `columnVisibility.empCode !== false`:

```typescript
    if (columnVisibility.empCode !== false) keys.push("emp_code", "join_date");
```

### Step 3 — Update `columns` Definition in TanStack Table
Replace the separate `empCode` and `joinDate` column definitions with a single unified stacked column:

```typescript
      {
        id: "empCode",
        accessorKey: "empCode",
        header: "ID & Join Date",
        cell: ({ row }) => (
          <div>
            <p className={`font-mono font-bold text-xs leading-tight ${themeConfig.textAccent}`}>
              {row.original.empCode}
            </p>
            <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
              {row.original.joinDate || "—"}
            </p>
          </div>
        ),
        size: 120,
      },
```

---

## Verification
1. Run `cd frontend && npx tsc --noEmit` → must be 0 errors.
2. Run `cd frontend && npm run lint` → must be 0 errors.
3. Check table view: `empCode` (e.g. `EMP-00019`) appears with `joinDate` (e.g. `2025-10-03`) below it in a single clean cell.
