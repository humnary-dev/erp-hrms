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
import { useTranslations } from "next-intl";
import { Employee } from "@/types/workforce";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useLocale } from "@/i18n/provider";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useEmployeesQuery } from "@/hooks/useEmployees";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns,
} from "lucide-react";
import TableColumnCustomizerModal, { ColumnOption } from "./TableColumnCustomizerModal";
import { useUserTableSettingQuery } from "@/hooks/useUserSettings";
import { useMeQuery, useUpdateMeMutation } from "@/hooks/usePreferences";
import { getStoredTableColumnVisibility, setStoredTableColumnVisibility } from "@/lib/api/userSettings";
import StatusToast from "@/components/ui/StatusToast";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import { formatCurrency } from "@/lib/utils";

/** Converts the Age Range select's bucket into the age_min/age_max pair EmployeeListReq expects
 * (api/v1/workforce/employees.go) — "51+" leaves age_max undefined for an open-ended upper bound. */
function ageBucketToRange(bucket: "ALL" | "20-30" | "31-40" | "41-50" | "51+"): { age_min?: number; age_max?: number } {
  switch (bucket) {
    case "20-30":
      return { age_min: 20, age_max: 30 };
    case "31-40":
      return { age_min: 31, age_max: 40 };
    case "41-50":
      return { age_min: 41, age_max: 50 };
    case "51+":
      return { age_min: 51 };
    default:
      return {};
  }
}

/** Converts the "Joined" date preset bucket into join_date_from/join_date_to (YYYY-MM-DD) that the
 * backend's EmployeeListReq expects — inclusive date range, computed relative to today. */
function joinedFilterToRange(bucket: "ALL" | "this_month" | "last_month" | "last_5_days" | "last_10_days"): { join_date_from?: string; join_date_to?: string } {
  const today = new Date();
  const yyyy = (d: Date) => d.toISOString().slice(0, 10);
  switch (bucket) {
    case "this_month":
      return { join_date_from: yyyy(new Date(today.getFullYear(), today.getMonth(), 1)), join_date_to: yyyy(today) };
    case "last_month": {
      const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const to = new Date(today.getFullYear(), today.getMonth(), 0); // last day of previous month
      return { join_date_from: yyyy(from), join_date_to: yyyy(to) };
    }
    case "last_5_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 4); // inclusive: today and 4 days back = 5 days
      return { join_date_from: yyyy(from), join_date_to: yyyy(today) };
    }
    case "last_10_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 9); // inclusive: today and 9 days back = 10 days
      return { join_date_from: yyyy(from), join_date_to: yyyy(today) };
    }
    default:
      return {};
  }
}

/** Only these map onto a sort field the mocked/backend list endpoint understands (see src/mocks/handlers.ts). */
const SORTABLE_COLUMNS: Record<string, string> = {
  empCode: "emp_code",
  badgeNo: "badge_no",
  lastName: "full_name",
  joinDate: "join_date",
};

function getWorkforceColumnOptions(t: (key: string) => string, showEnglishTag: boolean): ColumnOption[] {
  const tag = (en: string) => showEnglishTag ? ` (${en})` : "";
  return [
  // --- Identity & Demographics ---
  { id: "empCode", label: t("empCode") + tag("Employee ID"), category: "core", description: "Unique employee identification code / Smartcard", isMandatory: false },
  { id: "badgeNo", label: t("badgeNo") + tag("Badge No"), category: "core", description: "Physical HR factory badge card number", isMandatory: false },
  { id: "lastName", label: t("lastName") + tag("Full Name [EN]"), category: "core", description: "Full legal name in Latin alphabet & contract type", isMandatory: false },
  { id: "preferredName", label: t("preferredName") + tag("Other / Khmer Name"), category: "core", description: "Native Khmer language name", isMandatory: false },
  { id: "gender", label: t("gender") + tag("Gender"), category: "core", description: "Male, Female, or Other", isMandatory: false },
  { id: "age", label: t("age") + tag("Age"), category: "core", description: "Age calculated from date of birth", isMandatory: false },
  { id: "province", label: t("province") + tag("Province / City"), category: "core", description: "Birthplace or residential province/state", isMandatory: false },
  { id: "joinDate", label: t("joinDate") + tag("Date of Joined"), category: "core", description: "Official company onboarding / join date", isMandatory: false },
  { id: "hrUser", label: t("hrUser") + tag("HR User / Created By"), category: "core", description: "Admin user who registered the employee", isMandatory: false },

  // --- Organization & Placement ---
  { id: "deptName", label: t("deptName") + tag("Department & Line"), category: "org", description: "Assigned plant department and production line", isMandatory: false },
  { id: "position", label: t("position") + tag("Job Title / Position"), category: "org", description: "Official job title and designation", isMandatory: false },
  { id: "grade", label: t("grade") + tag("Grade / Level"), category: "org", description: "Job grading level (e.g. L1 - L5)", isMandatory: false },
  { id: "costCenter", label: t("costCenter") + tag("Cost Center"), category: "org", description: "Financial ledger cost center code", isMandatory: false },

  // --- Compensation & Employment ---
  { id: "status", label: t("status") + tag("Employment Status"), category: "employment", description: "Active, Probation, Suspended, or Terminated status", isMandatory: false },
  { id: "shiftGroup", label: t("shiftGroup") + tag("Shift Group"), category: "employment", description: "Scheduled shift code and working hours", isMandatory: false },
  { id: "basicWage", label: t("basicWage") + tag("Basic Wage"), category: "employment", description: "Monthly base wage amount", isMandatory: false },
  { id: "overtimeWage", label: t("overtimeWage") + tag("Overtime Basic Wage"), category: "employment", description: "Monthly base for overtime rate calculations", isMandatory: false },

  // --- Plant Allowances & Bonuses (Conditioned on Plant Payment Setting) ---
  { id: "positionBonus", label: t("positionBonus") + tag("Position Bonus"), category: "allowance", description: "Job title / role monthly responsibility allowance", isMandatory: false },
  { id: "skillBonus", label: t("skillBonus") + tag("Skill Bonus"), category: "allowance", description: "Technical certified skill / machine operator bonus", isMandatory: false },
  { id: "performanceBonus", label: t("performanceBonus") + tag("Performance Bonus"), category: "allowance", description: "Monthly target / KPI incentive bonus", isMandatory: false },
  { id: "transpAllowance", label: t("transpAllowance") + tag("Transportation Allowance"), category: "allowance", description: "Commuter transport allowance per Plant policy", isMandatory: false },
  { id: "attendAllowance", label: t("attendAllowance") + tag("Attendance Allowance"), category: "allowance", description: "Monthly perfect attendance statutory incentive", isMandatory: false },
  { id: "seniorityBonus", label: t("seniorityBonus") + tag("Seniority Bonus"), category: "allowance", description: "Cambodian labor law seniority payment tier", isMandatory: false },
  ];
}

export default function WorkforceTable() {
  const router = useRouter();
  const t = useTranslations("workforce.columns");
  const { showEnglishTag } = useLocale();
  const columnOptions = useMemo(() => getWorkforceColumnOptions(t, showEnglishTag), [t, showEnglishTag]);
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
    joinedFilter,
    selectedRowIds,
    toggleRowSelection,
    selectAllRows,
    clearRowSelection,
    isColumnCustomizerOpen,
    setColumnCustomizerOpen,
  } = useWorkforceStore();

  const { themeConfig } = useThemeConfig();
  const openEmployee = useCallback((id: string) => router.push(`/workforce/employees/${id}`), [router]);

  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const { successMsg, flashSuccess, clearSuccess } = useFlashStatus();

  // Load persisted user table column settings from localStorage on initial mount
  useEffect(() => {
    const stored = getStoredTableColumnVisibility("workforce_table");
    if (stored) {
      setColumnVisibility(stored as VisibilityState);
    }
  }, []);

  // Load persisted user table column settings from backend profile
  const userSettingQuery = useUserTableSettingQuery("workforce_table");

  // Rows-per-page is now a single global preference on the authenticated user (GET /users/me),
  // not the per-table user-setting's page_size — the latter is left for column visibility/order
  // only. useUpdateMeMutation persists footer-select changes so they survive reload.
  const meQuery = useMeQuery();
  const updateMeMutation = useUpdateMeMutation();

  useEffect(() => {
    if (userSettingQuery.data) {
      const setting = userSettingQuery.data;
      if (setting.visible_columns && setting.visible_columns.length > 0) {
        const nextVis: VisibilityState = {};
        columnOptions.forEach((col) => {
          nextVis[col.id] = setting.visible_columns.includes(col.id);
        });
        if (setting.hidden_columns) {
          setting.hidden_columns.forEach((colId) => {
            nextVis[colId] = false;
          });
        }
        setColumnVisibility(nextVis);
        setStoredTableColumnVisibility("workforce_table", nextVis as Record<string, boolean>);
      }
      // NOTE: setting.page_size is deliberately no longer applied here — rows-per-page now comes
      // from the global /users/me preference (meQuery.data.rows_per_page) below.
    }
  }, [userSettingQuery.data]);

  // Apply the global rows-per-page preference once it loads. Kept separate from the column-setting
  // effect above so a columns-only change never clobbers the page size.
  useEffect(() => {
    if (meQuery.data?.rows_per_page && meQuery.data.rows_per_page > 0) {
      setPageSize(meQuery.data.rows_per_page);
    }
  }, [meQuery.data?.rows_per_page]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, selectedDeptIds, selectedLineIds, sexFilter, ageBucketFilter, nationalityFilter, bankStatusFilter, nssfStatusFilter, pageSize, sorting]);

  const sortParam = sorting.length > 0 && SORTABLE_COLUMNS[sorting[0].id]
    ? `${sorting[0].desc ? "-" : ""}${SORTABLE_COLUMNS[sorting[0].id]}`
    : undefined;

  // Build projected fields parameter string for backend Lister projection.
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
    if (columnVisibility.deptName !== false) keys.push("department_id", "line_id");
    if (columnVisibility.position !== false) keys.push("position_id");
    if (columnVisibility.shiftGroup !== false) keys.push("shift_id");
    if (columnVisibility.grade !== false) keys.push("grade_id");
    if (columnVisibility.status !== false) keys.push("employee_status");
    if (columnVisibility.basicWage !== false) keys.push("basic_wage_monthly");
    if (columnVisibility.overtimeWage !== false) keys.push("overtime_basic_wage_monthly");
    if (columnVisibility.hrUser !== false) keys.push("created_by");
    return keys.join(",");
  }, [columnVisibility]);

  const { data, isLoading, isError, error } = useEmployeesQuery({
    page,
    page_size: pageSize,
    search: searchQuery || undefined,
    employee_status: statusFilter !== "ALL" ? statusFilter : undefined,
    // department_ids/line_ids are the treeview's multi-select filters (comma-separated, matching
    // EmployeeListReq — department_ids takes precedence server-side over the singular department_id).
    department_ids: selectedDeptIds.size > 0 ? [...selectedDeptIds].join(",") : undefined,
    line_ids: selectedLineIds.size > 0 ? [...selectedLineIds].join(",") : undefined,
    sort: sortParam,
    fields: visibleFieldsParam,
    // Advanced demographic filters
    sex: sexFilter !== "ALL" ? sexFilter : undefined,
    ...ageBucketToRange(ageBucketFilter),
    nationality_id: nationalityFilter !== "ALL" ? nationalityFilter : undefined,
    bank_status: bankStatusFilter !== "ALL" ? bankStatusFilter : undefined,
    nssf_status: nssfStatusFilter !== "ALL" ? nssfStatusFilter : undefined,
    ...joinedFilterToRange(joinedFilter),
  });

  const employees = data?.employees ?? [];
  const meta = data?.meta;

  // Column Definitions
  const columns = useMemo<ColumnDef<Employee>[]>(
    () => [
      {
        id: "select",
        header: () => {
          const allSelected = employees.length > 0 && employees.every((e) => selectedRowIds.has(e.id));
          return (
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => {
                if (allSelected) {
                  clearRowSelection();
                } else {
                  selectAllRows(employees.map((e) => e.id));
                }
              }}
              className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-blue-600 focus:ring-blue-500/30"
            />
          );
        },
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
        id: "empCode",
        accessorKey: "empCode",
        header: "Employee ID",
        cell: ({ row }) => (
          <span className={`font-mono font-bold text-xs whitespace-nowrap ${themeConfig.textAccent}`}>
            {row.original.empCode}
          </span>
        ),
        size: 110,
      },
      {
        id: "badgeNo",
        accessorKey: "badgeNo",
        header: "Badge No",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
            {row.original.badgeNo || "—"}
          </span>
        ),
        size: 100,
      },
      {
        id: "lastName",
        accessorKey: "lastName",
        header: "Worker Name",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-slate-900 dark:text-slate-100 leading-tight">
              {row.original.lastName} {row.original.firstName}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono leading-tight">{row.original.employeeType}</p>
          </div>
        ),
        size: 180,
      },
      {
        id: "preferredName",
        accessorKey: "preferredName",
        header: "Khmer Name",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {row.original.preferredName || "—"}
          </span>
        ),
        size: 130,
      },
      {
        id: "gender",
        accessorKey: "gender",
        header: "Gender",
        enableSorting: false,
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
      {
        id: "age",
        accessorKey: "age",
        header: "Age",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
            {row.original.age !== undefined ? `${row.original.age} yrs` : "—"}
          </span>
        ),
        size: 75,
      },
      {
        id: "province",
        accessorKey: "province",
        header: "Province / City",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-slate-700 dark:text-slate-300 truncate max-w-[120px] block whitespace-nowrap" title={row.original.province}>
            {row.original.province || "—"}
          </span>
        ),
        size: 120,
      },
      {
        id: "joinDate",
        accessorKey: "joinDate",
        header: "Joined Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
            {row.original.joinDate || "—"}
          </span>
        ),
        size: 105,
      },
      {
        id: "deptName",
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
        id: "position",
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
        id: "grade",
        accessorKey: "grade",
        header: "Grade",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
            {row.original.grade || "—"}
          </span>
        ),
        size: 80,
      },
      {
        id: "costCenter",
        accessorKey: "costCenter",
        header: "Cost Center",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            {row.original.costCenter?.code || "—"}
          </span>
        ),
        size: 100,
      },
      {
        id: "status",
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
        id: "shiftGroup",
        accessorKey: "shiftGroup",
        header: "Shift Group",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[10px] text-slate-700 dark:text-slate-300 font-mono">
            {row.original.shiftGroup || "—"}
          </span>
        ),
        size: 130,
      },
      {
        id: "basicWage",
        accessorKey: "basicWageMonthly",
        header: "Basic Wage",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {row.original.basicWageMonthly ? formatCurrency(row.original.basicWageMonthly) : "—"}
          </span>
        ),
        size: 110,
      },
      {
        id: "overtimeWage",
        accessorKey: "overtimeBasicWageMonthly",
        header: "OT Basic Wage",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
            {row.original.overtimeBasicWageMonthly ? formatCurrency(row.original.overtimeBasicWageMonthly) : "—"}
          </span>
        ),
        size: 110,
      },
      {
        id: "positionBonus",
        header: "Pos Bonus",
        enableSorting: false,
        cell: () => (
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 italic">
            Configured
          </span>
        ),
        size: 100,
      },
      {
        id: "skillBonus",
        header: "Skill Bonus",
        enableSorting: false,
        cell: () => (
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 italic">
            Configured
          </span>
        ),
        size: 100,
      },
      {
        id: "performanceBonus",
        header: "Perf Bonus",
        enableSorting: false,
        cell: () => (
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 italic">
            Configured
          </span>
        ),
        size: 100,
      },
      {
        id: "transpAllowance",
        header: "Transp Allow",
        enableSorting: false,
        cell: () => (
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 italic">
            Per Plant
          </span>
        ),
        size: 100,
      },
      {
        id: "attendAllowance",
        header: "Attend Allow",
        enableSorting: false,
        cell: () => (
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 italic">
            Per Plant
          </span>
        ),
        size: 100,
      },
      {
        id: "seniorityBonus",
        header: "Seniority Bonus",
        enableSorting: false,
        cell: () => (
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 italic">
            Tier Policy
          </span>
        ),
        size: 110,
      },
      {
        id: "hrUser",
        accessorKey: "createdByUser",
        header: "HR User",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[120px] block" title={row.original.createdByUser?.name || row.original.createdByUser?.email}>
            {row.original.createdByUser?.name || "HR Admin"}
          </span>
        ),
        size: 110,
      },
      {
        id: "actions",
        header: () => (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setColumnCustomizerOpen(true)}
              className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shadow-2xs cursor-pointer"
              title="Customize Table Columns"
              aria-label="Customize Table Columns"
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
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
    [selectedRowIds, toggleRowSelection, selectAllRows, clearRowSelection, employees, openEmployee, setColumnCustomizerOpen, themeConfig]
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
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col shadow-xs transition-colors">
      <div className="overflow-x-auto scroll-fade">
        <table className="w-full text-left border-collapse text-xs">
          {/* Table Header */}
          <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-mono font-semibold tracking-wider border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className={`px-3 py-2.5 select-none transition-colors whitespace-nowrap ${header.column.getCanSort() ? "cursor-pointer hover:text-slate-900 dark:hover:text-slate-200" : ""}`}
                    style={{ width: header.getSize() }}
                  >
                    <div className="flex items-center gap-1 whitespace-nowrap">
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
                      className="px-3 py-2 text-slate-800 dark:text-slate-300 whitespace-nowrap"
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
                const next = Number(e.target.value);
                setPageSize(next);
                setPage(1);
                // Persist to the global /users/me preference so the choice survives reload and
                // seeds every table — closes the previous gap where this select only set local
                // state and silently dropped the change on reload.
                updateMeMutation.mutate({ rows_per_page: next });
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

      {/* Table Column Customizer Modal */}
      <TableColumnCustomizerModal
        isOpen={isColumnCustomizerOpen}
        onClose={() => setColumnCustomizerOpen(false)}
        tableKey="workforce_table"
        columns={columnOptions}
        visibleColumns={columnVisibility as Record<string, boolean>}
        onVisibilityChange={(updated) => setColumnVisibility(updated)}
        onSavedToast={(msg) => flashSuccess(msg)}
      />

      <StatusToast
        variant="success"
        message={successMsg}
        onDismiss={clearSuccess}
      />
    </div>
  );
}
