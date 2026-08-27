"use client";

import React, { useState } from "react";
import {
  UserPlus,
  FileSpreadsheet,
  X,
  History,
  DollarSign,
  Copy,
  SlidersHorizontal,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { EmployeeStatus } from "@/types/workforce";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import AdvancedFilterModal from "@/components/workforce/modals/AdvancedFilterModal";
import ExportEmployeesModal from "@/components/workforce/ExportEmployeesModal";
import SelectedActionsDropdown from "@/components/workforce/SelectedActionsDropdown";

export default function RegistryToolbar() {
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const {
    statusFilter,
    setStatusFilter,
    selectedRowIds,
    setIsAddModalOpen,
    setIsBulkImportOpen,
    setIsAuditDrawerOpen,
    setPaymentSettingsOpen,
    setDuplicateQueueOpen,
    setColumnCustomizerOpen,
    clearRowSelection,
    // Advanced filter state
    isFilterModalOpen,
    setFilterModalOpen,
    sexFilter,
    setSexFilter,
    ageBucketFilter,
    setAgeBucketFilter,
    nationalityFilter,
    setNationalityFilter,
    bankStatusFilter,
    setBankStatusFilter,
    nssfStatusFilter,
    setNssfStatusFilter,
    joinedFilter,
    setJoinedFilter,
    selectedDeptIds,
    setSelectedDeptIds,
    selectedLineIds,
    setSelectedLineIds,
  } = useWorkforceStore();

  const role = useUserRole();
  const { themeConfig } = useThemeConfig();

  const canAddEmployee = hasPermission(role, "employees:create");
  const canViewPaymentSettings = hasPermission(role, "settings:payment_view");
  // Duplicate queue is HR_ADMIN-only server-side — reuses the create permission's role set
  const canViewDuplicateQueue = role === "HR_ADMIN";

  // Count active advanced filters (dept/line treeview selections count as one each)
  const advancedFiltersCount =
    (sexFilter !== "ALL" ? 1 : 0) +
    (ageBucketFilter !== "ALL" ? 1 : 0) +
    (nationalityFilter !== "ALL" ? 1 : 0) +
    (bankStatusFilter !== "ALL" ? 1 : 0) +
    (nssfStatusFilter !== "ALL" ? 1 : 0) +
    (joinedFilter !== "ALL" ? 1 : 0) +
    (selectedDeptIds.size > 0 ? 1 : 0) +
    (selectedLineIds.size > 0 ? 1 : 0);

  const activeFiltersCount = (statusFilter !== "ALL" ? 1 : 0) + advancedFiltersCount;

  const handleResetAll = () => {
    setStatusFilter("ALL");
    setSexFilter("ALL");
    setAgeBucketFilter("ALL");
    setNationalityFilter("ALL");
    setBankStatusFilter("ALL");
    setNssfStatusFilter("ALL");
    setJoinedFilter("ALL");
    setSelectedDeptIds(new Set());
    setSelectedLineIds(new Set());
  };

  return (
    <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-3 mb-4 shadow-xs transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            <SlidersHorizontal className="w-3.5 h-3.5" />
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

          {/* Advanced Filters button — replaces old dept dropdown */}
          <button
            type="button"
            onClick={() => setFilterModalOpen(true)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              advancedFiltersCount > 0
                ? `${themeConfig.bgSoft} ${themeConfig.borderAccent} ${themeConfig.textAccent}`
                : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {advancedFiltersCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${themeConfig.bgButton} text-white`}
              >
                {advancedFiltersCount}
              </span>
            )}
          </button>

          {activeFiltersCount > 0 && (
            <button
              onClick={handleResetAll}
              className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 px-2 py-1 rounded bg-rose-500/10 border border-rose-500/20 transition-colors"
            >
              <X className="w-3 h-3" />
              Reset Filters ({activeFiltersCount})
            </button>
          )}
        </div>

        {/* Action Buttons — replaced by the Actions dropdown while a selection is active */}
        <div className="flex items-center gap-2">
          {selectedRowIds.size > 0 ? (
            <SelectedActionsDropdown selectedEmployeeIds={Array.from(selectedRowIds)} />
          ) : (
            <>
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
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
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
            </>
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
            <button
              onClick={() => setIsExportModalOpen(true)}
              className="flex items-center gap-1.5 hover:underline text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Export Selected
            </button>
            <button onClick={clearRowSelection} className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {/* Advanced Filter Modal */}
      <AdvancedFilterModal />

      {/* Export Selected Modal */}
      <ExportEmployeesModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        selectedEmployeeIds={Array.from(selectedRowIds)}
        onExportSuccess={clearRowSelection}
      />
    </div>
  );
}
