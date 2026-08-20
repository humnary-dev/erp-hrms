# EL-HR-04 — Frontend: Workforce Table Column Definitions & Formatting
**Status:** [ ] TODO  
**Files:**
- `frontend/src/components/workforce/WorkforceTable.tsx`

---

## Background
We must implement TanStack Table column definitions (`ColumnDef<Employee>[]`) for all newly introduced HR columns, including formatting helpers (currency formatting, date formatting, badge pill styles, and empty state fallbacks).
In addition, `visibleFieldsParam` must project the necessary database fields when columns are enabled.

---

## Step-by-Step Changes

### Step 1 — Update `visibleFieldsParam` in `frontend/src/components/workforce/WorkforceTable.tsx`

Update the projected fields builder to request all active columns from the backend:

```typescript
  const visibleFieldsParam = useMemo(() => {
    const keys: string[] = ["id"];
    if (columnVisibility.empCode !== false) keys.push("emp_code");
    if (columnVisibility.badgeNo !== false) keys.push("badge_no");
    if (columnVisibility.lastName !== false) keys.push("full_name", "employment_contract_id");
    if (columnVisibility.preferredName !== false) keys.push("preferred_name");
    if (columnVisibility.gender !== false) keys.push("gender");
    if (columnVisibility.age !== false) keys.push("date_of_birth");
    if (columnVisibility.province !== false) keys.push("state", "city");
    if (columnVisibility.joinDate !== false) keys.push("join_date");
    if (columnVisibility.deptName !== false) keys.push("department_id");
    if (columnVisibility.lineName !== false) keys.push("line_id");
    if (columnVisibility.position !== false) keys.push("position_id");
    if (columnVisibility.shiftGroup !== false) keys.push("shift_id");
    if (columnVisibility.grade !== false) keys.push("grade_id");
    if (columnVisibility.status !== false) keys.push("employee_status");
    if (columnVisibility.basicWage !== false) keys.push("basic_wage_monthly");
    if (columnVisibility.overtimeWage !== false) keys.push("overtime_basic_wage_monthly");
    if (columnVisibility.hrUser !== false) keys.push("created_by");
    return keys.join(",");
  }, [columnVisibility]);
```

### Step 2 — Add Column Definitions to `columns` in `frontend/src/components/workforce/WorkforceTable.tsx`

Add the TanStack table column definitions:

```typescript
      // Badge No
      {
        accessorKey: "badgeNo",
        header: "Badge No",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
            {row.original.badgeNo || "—"}
          </span>
        ),
        size: 100,
      },
      // Other / Khmer Name
      {
        accessorKey: "preferredName",
        header: "Khmer Name",
        cell: ({ row }) => (
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {row.original.preferredName || "—"}
          </span>
        ),
        size: 140,
      },
      // Gender
      {
        accessorKey: "gender",
        header: "Gender",
        cell: ({ row }) => {
          const g = row.original.gender;
          return (
            <span className="text-xs text-slate-600 dark:text-slate-400">
              {g === "MALE" ? "Male" : g === "FEMALE" ? "Female" : g || "—"}
            </span>
          );
        },
        size: 80,
      },
      // Age
      {
        accessorKey: "age",
        header: "Age",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
            {row.original.age !== undefined ? `${row.original.age} yrs` : "—"}
          </span>
        ),
        size: 70,
      },
      // Province / State
      {
        accessorKey: "province",
        header: "Province",
        cell: ({ row }) => (
          <span className="text-xs text-slate-700 dark:text-slate-300 truncate">
            {row.original.province || "—"}
          </span>
        ),
        size: 120,
      },
      // Date of Joined
      {
        accessorKey: "joinDate",
        header: "Joined Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            {row.original.joinDate || "—"}
          </span>
        ),
        size: 110,
      },
      // Cost Center
      {
        accessorKey: "costCenter",
        header: "Cost Center",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            {row.original.costCenter?.code || "—"}
          </span>
        ),
        size: 110,
      },
      // Basic Wage
      {
        accessorKey: "basicWageMonthly",
        header: "Basic Wage",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(row.original.basicWageMonthly)}
          </span>
        ),
        size: 110,
      },
      // Overtime Basic Wage
      {
        accessorKey: "overtimeBasicWageMonthly",
        header: "OT Basic Wage",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
            {formatCurrency(row.original.overtimeBasicWageMonthly)}
          </span>
        ),
        size: 110,
      },
      // HR User
      {
        accessorKey: "createdByUser",
        header: "HR Creator",
        cell: ({ row }) => (
          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {row.original.createdByUser?.name || "System"}
          </span>
        ),
        size: 120,
      },
```

---

## Verification
- Run `cd frontend && npx tsc --noEmit` → 0 errors.
- Test column rendering in the browser with all columns toggled on.
