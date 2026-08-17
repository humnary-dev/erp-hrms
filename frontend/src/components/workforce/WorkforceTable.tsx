"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  ColumnDef,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table";
import { Employee } from "@/types/workforce";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useEmployeesQuery } from "@/hooks/useEmployees";
import { THEME_CONFIGS } from "@/lib/theme";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Settings2,
} from "lucide-react";

/** Only these map onto a sort field the mocked/backend list endpoint understands (see src/mocks/handlers.ts). */
const SORTABLE_COLUMNS: Record<string, string> = {
  empCode: "emp_code",
  lastName: "full_name",
};

export default function WorkforceTable() {
  const router = useRouter();
  const {
    searchQuery,
    statusFilter,
    deptFilter,
    selectedRowIds,
    toggleRowSelection,
    theme,
  } = useWorkforceStore();

  const themeConfig = THEME_CONFIGS[theme] || THEME_CONFIGS.blue;
  const openEmployee = useCallback((id: string) => router.push(`/workforce/employees/${id}`), [router]);

  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [isColumnPickerOpen, setIsColumnPickerOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, deptFilter, pageSize]);

  const sortParam = sorting.length > 0 && SORTABLE_COLUMNS[sorting[0].id]
    ? `${SORTABLE_COLUMNS[sorting[0].id]}:${sorting[0].desc ? "desc" : "asc"}`
    : undefined;

  // Build projected fields parameter string for backend Lister projection.
  const visibleFieldsParam = useMemo(() => {
    const keys: string[] = ["id"];
    if (columnVisibility.empCode !== false) keys.push("emp_code");
    if (columnVisibility.lastName !== false) keys.push("full_name", "employment_contract_id");
    if (columnVisibility.deptName !== false) keys.push("department_id", "line_id");
    if (columnVisibility.shiftGroup !== false) keys.push("shift_id");
    if (columnVisibility.grade !== false) keys.push("grade_id");
    if (columnVisibility.status !== false) keys.push("employee_status");
    return keys.join(",");
  }, [columnVisibility]);

  const { data, isLoading, isError, error } = useEmployeesQuery({
    page,
    page_size: pageSize,
    search: searchQuery || undefined,
    employee_status: statusFilter !== "ALL" ? statusFilter : undefined,
    department_id: deptFilter !== "ALL" ? deptFilter : undefined,
    sort: sortParam,
    fields: visibleFieldsParam,
  });

  const employees = data?.employees ?? [];
  const meta = data?.meta;

  // Column Definitions
  const columns = useMemo<ColumnDef<Employee>[]>(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <input
            type="checkbox"
            checked={table.getIsAllRowsSelected()}
            onChange={table.getToggleAllRowsSelectedHandler()}
            className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-blue-600 focus:ring-blue-500/30"
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={selectedRowIds.has(row.original.id)}
            onChange={() => toggleRowSelection(row.original.id)}
            className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-blue-600 focus:ring-blue-500/30"
          />
        ),
        size: 36,
        enableSorting: false,
      },
      {
        accessorKey: "empCode",
        header: "Employee ID",
        cell: ({ row }) => (
          <span className={`font-mono font-bold text-xs ${themeConfig.textAccent}`}>
            {row.original.empCode}
          </span>
        ),
        size: 110,
      },
      {
        accessorKey: "lastName",
        header: "Worker Name",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center font-bold text-[10px] text-slate-700 dark:text-slate-200">
              {row.original.firstName[0]}
            </div>
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100 leading-tight">
                {row.original.lastName} {row.original.firstName}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono leading-tight">{row.original.employeeType}</p>
            </div>
          </div>
        ),
        size: 180,
      },
      {
        accessorKey: "position",
        header: "Job Title",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {row.original.position?.name || "—"}
          </span>
        ),
        size: 160,
      },
      {
        accessorKey: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => {
          const s = row.original.status;
          const bg =
            s === "ACTIVE"
              ? `${themeConfig.badgeBg} ${themeConfig.badgeText} ${themeConfig.badgeBorder}`
              : s === "PROBATION"
              ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30"
              : s === "SUSPENDED"
              ? "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30"
              : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700";

          return (
            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${bg}`}>
              {s}
            </span>
          );
        },
        size: 100,
      },
      {
        accessorKey: "deptName",
        header: "Dept & Line",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="max-w-[180px]">
            <p className="font-medium text-slate-800 dark:text-slate-200 truncate whitespace-nowrap" title={row.original.deptName}>{row.original.deptName}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate whitespace-nowrap" title={row.original.lineName}>{row.original.lineName}</p>
          </div>
        ),
        size: 180,
      },
      {
        accessorKey: "shiftGroup",
        header: "Shift Group",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[10px] text-slate-700 dark:text-slate-300 font-mono">
            {row.original.shiftGroup}
          </span>
        ),
        size: 140,
      },
      {
        accessorKey: "grade",
        header: "Grade",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
            {row.original.grade}
          </span>
        ),
        size: 90,
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <button
            onClick={() => openEmployee(row.original.id)}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-[11px] border border-slate-200 dark:border-slate-700 transition-colors"
          >
            <Eye className={`w-3.5 h-3.5 ${themeConfig.textAccent}`} /> View
          </button>
        ),
        size: 80,
      },
    ],
    [selectedRowIds, toggleRowSelection, openEmployee, themeConfig]
  );

  const table = useReactTable({
    data: employees,
    columns,
    state: { sorting, columnVisibility },
    onSortingChange: (updater) => {
      setPage(1);
      setSorting(updater);
    },
    onColumnVisibilityChange: setColumnVisibility,
    manualSorting: true,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col shadow-xs transition-colors relative">
      {/* Column Projection Gear Icon Popover */}
      <div className="absolute top-2.5 right-3 z-20">
        <button
          type="button"
          onClick={() => setIsColumnPickerOpen(!isColumnPickerOpen)}
          className="p-1 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          title="Column Visibility & Field Projection (backend Lister fields)"
        >
          <Settings2 className="w-3.5 h-3.5" />
        </button>

        {isColumnPickerOpen && (
          <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl p-2 z-30 text-xs space-y-1">
            <p className="text-[10px] font-mono text-slate-400 font-semibold px-2 py-1 uppercase">Column Visibility</p>
            {table.getAllLeafColumns().map((col) => {
              if (col.id === "select" || col.id === "actions") return null;
              return (
                <label key={col.id} className="flex items-center gap-2 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={col.getIsVisible()}
                    onChange={col.getToggleVisibilityHandler()}
                    className="rounded text-blue-600"
                  />
                  <span>{col.id}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          {/* Table Header */}
          <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-mono font-semibold tracking-wider border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className={`px-3 py-2.5 select-none transition-colors ${header.column.getCanSort() ? "cursor-pointer hover:text-slate-900 dark:hover:text-slate-200" : ""}`}
                    style={{ width: header.getSize() }}
                  >
                    <div className="flex items-center gap-1">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getIsSorted() === "asc" && <ChevronUp className={`w-3 h-3 ${themeConfig.textAccent}`} />}
                      {header.column.getIsSorted() === "desc" && <ChevronDown className={`w-3 h-3 ${themeConfig.textAccent}`} />}
                    </div>
                  </th>
                ))}
              </tr>
            ))}
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 bg-white dark:bg-slate-950/40">
            {isError ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-rose-500">
                  Failed to load employee records{error instanceof Error ? `: ${error.message}` : "."}
                </td>
              </tr>
            ) : isLoading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-slate-500">
                  Loading employee records…
                </td>
              </tr>
            ) : table.getRowModel().rows.length > 0 ? (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => openEmployee(row.original.id)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors group"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      onClick={(e) => {
                        if (cell.column.id === "select" || cell.column.id === "actions") {
                          e.stopPropagation();
                        }
                      }}
                      className="px-3 py-2 text-slate-800 dark:text-slate-300"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-slate-500">
                  No employee records found matching filter parameters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Counter & Pagination */}
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span>
            {meta
              ? `Showing ${meta.total > 0 ? (meta.page - 1) * meta.page_size + 1 : 0}–${Math.min(
                  meta.page * meta.page_size,
                  meta.total
                )} of ${meta.total} worker record(s)`
              : "Loading…"}
          </span>

          <div className="flex items-center gap-1.5 font-sans">
            <span className="text-[10px] text-slate-400 font-medium uppercase">Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[11px] font-medium focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={200}>200 (All)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPage(1)}
            disabled={!meta || meta.page <= 1}
            title="First Page"
            className="p-1 rounded border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={!meta || meta.page <= 1}
            title="Previous Page"
            className="p-1 rounded border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <span className="px-2 font-medium">
            Page {meta?.page ?? 1} of {meta?.total_pages ?? 1}
          </span>

          <button
            onClick={() => setPage((p) => (meta && p < meta.total_pages ? p + 1 : p))}
            disabled={!meta || meta.page >= (meta?.total_pages ?? 1)}
            title="Next Page"
            className="p-1 rounded border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setPage(meta?.total_pages ?? 1)}
            disabled={!meta || meta.page >= (meta?.total_pages ?? 1)}
            title="Last Page"
            className="p-1 rounded border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
