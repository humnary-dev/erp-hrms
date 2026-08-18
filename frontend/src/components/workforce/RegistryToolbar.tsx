"use client";

import React from "react";
import {
  UserPlus,
  FileSpreadsheet,
  Download,
  Filter,
  X,
  History,
  DollarSign,
  Copy,
  Columns,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { EmployeeStatus } from "@/types/workforce";
import { THEME_CONFIGS } from "@/lib/theme";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { useDepartmentTreeQuery, flattenDepartmentTree } from "@/hooks/useOrgStructure";

export default function RegistryToolbar() {
  const {
    statusFilter,
    setStatusFilter,
    deptFilter,
    setDeptFilter,
    selectedRowIds,
    setIsAddModalOpen,
    setIsBulkImportOpen,
    setIsAuditDrawerOpen,
    setPaymentSettingsOpen,
    setDuplicateQueueOpen,
    setColumnCustomizerOpen,
    clearRowSelection,
    theme,
  } = useWorkforceStore();

  const role = useUserRole();
  const themeConfig = THEME_CONFIGS[theme] || THEME_CONFIGS.blue;
  const { data: departmentTree } = useDepartmentTreeQuery();
  const departments = departmentTree ? flattenDepartmentTree(departmentTree) : [];

  const canAddEmployee = hasPermission(role, "employees:create");
  const canViewPaymentSettings = hasPermission(role, "settings:payment_view");
  // Duplicate queue is HR_ADMIN-only server-side (GET/POST /employees/duplicates in
  // backend/internal/consts/rbac.go's RoutePermissions) — reuses the create permission's role set
  // since both are HR_ADMIN-gated in practice, narrowed to HR_ADMIN specifically below.
  const canViewDuplicateQueue = role === "HR_ADMIN";

  const activeFiltersCount = (statusFilter !== "ALL" ? 1 : 0) + (deptFilter !== "ALL" ? 1 : 0);

  return (
    <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-3 mb-4 shadow-xs transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as EmployeeStatus | "ALL")}
            className={`bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs rounded-md px-2.5 py-1.5 focus:outline-none ${themeConfig.ringFocus}`}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="PROBATION">Probationary</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="TERMINATED">Terminated</option>
          </select>

          {/* Department Filter — real department_id from GET /org/departments, not a name string */}
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className={`bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs rounded-md px-2.5 py-1.5 focus:outline-none ${themeConfig.ringFocus}`}
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>

          {activeFiltersCount > 0 && (
            <button
              onClick={() => {
                setStatusFilter("ALL");
                setDeptFilter("ALL");
              }}
              className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 px-2 py-1 rounded bg-rose-500/10 border border-rose-500/20 transition-colors"
            >
              <X className="w-3 h-3" />
              Reset Filters ({activeFiltersCount})
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {canViewPaymentSettings && (
            <button
              onClick={() => setPaymentSettingsOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
              title="Payment Settings & Formulas"
            >
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              <span>Payment Rules</span>
            </button>
          )}

          {canViewDuplicateQueue && (
            <button
              onClick={() => setDuplicateQueueOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
              title="Duplicate Detection Queue"
            >
              <Copy className="w-3.5 h-3.5 text-amber-400" />
              <span>Duplicate Queue</span>
            </button>
          )}

          <button
            onClick={() => setIsAuditDrawerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
          >
            <History className="w-3.5 h-3.5 text-slate-400" />
            <span>Audit Log</span>
          </button>

          <button
            onClick={() => setColumnCustomizerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            title="Customize table column visibility & save preferences"
          >
            <Columns className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
            <span>Columns</span>
          </button>

          <button
            onClick={() => setIsBulkImportOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
          >
            <FileSpreadsheet className={`w-3.5 h-3.5 ${themeConfig.textAccent}`} />
            <span>Bulk Import</span>
          </button>

          {canAddEmployee && (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold text-white ${themeConfig.bgButton} ${themeConfig.bgButtonHover} shadow-md transition-colors`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ Add Employee</span>
            </button>
          )}
        </div>
      </div>

      {/* Selected Items Banner */}
      {selectedRowIds.size > 0 && (
        <div className={`flex items-center justify-between ${themeConfig.bgSoft} border ${themeConfig.borderAccent} rounded-md px-3 py-1.5 text-xs ${themeConfig.textAccent}`}>
          <div className="flex items-center gap-2 font-mono">
            <span className={`w-2 h-2 rounded-full ${themeConfig.dotColor} animate-pulse`} />
            <span>{selectedRowIds.size} worker(s) selected</span>
          </div>
          <div className="flex items-center gap-3">
            <button className="flex items-center gap-1 hover:underline text-slate-800 dark:text-slate-200 font-medium">
              <Download className="w-3.5 h-3.5" />
              Export Selected CSV
            </button>
            <button onClick={clearRowSelection} className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
              Clear Selection
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
