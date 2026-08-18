"use client";

import React from "react";
import RegistryToolbar from "@/components/workforce/RegistryToolbar";
import DepartmentLineTreeview from "@/components/workforce/DepartmentLineTreeview";

import WorkforceTable from "@/components/workforce/WorkforceTable";
import AddEmployeeWizard from "@/components/workforce/wizards/AddEmployeeWizard";
import BulkImportWizard from "@/components/workforce/wizards/BulkImportWizard";
import AuditLogDrawer from "@/components/workforce/AuditLogDrawer";
import PaymentSettingsModal from "@/components/workforce/settings/PaymentSettingsModal";
import PersonalPiiTab from "@/components/workforce/tabs/PersonalPiiTab";
import { Users, UserCheck, AlertTriangle, Copy, User } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useEmployeeCountQuery, useEmployeesQuery } from "@/hooks/useEmployees";
import { useUserRole } from "@/hooks/useUserRole";
import { useDuplicateQueueQuery } from "@/hooks/useDuplicates";
import DuplicateQueueScreen from "@/components/workforce/DuplicateQueueScreen";

export default function WorkforceView() {
  const { themeConfig } = useThemeConfig();
  const role = useUserRole();

  const totalCount = useEmployeeCountQuery({});
  const probationCount = useEmployeeCountQuery({ employee_status: "PROBATION" });
  const suspendedCount = useEmployeeCountQuery({ employee_status: "SUSPENDED" });
  // "Flagged records" is now the real duplicate-detection queue (GET /employees/duplicates) rather
  // than the fabricated audit_status the Phase 6 mock invented — see Phase 7 contract-drift notes.
  const duplicateQueue = useDuplicateQueueQuery(1);

  const employeeSelfData = useEmployeesQuery({ page: 1, page_size: 1 });
  const selfEmployee = employeeSelfData.data?.employees[0];

  // Scoped view check: when role is EMPLOYEE, render single record profile
  if (role === "EMPLOYEE") {
    return (
      <div className="space-y-4 max-w-4xl mx-auto py-4">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 border border-blue-500 flex items-center justify-center text-blue-400 font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">My Employee Profile</h2>
              <p className="text-xs text-slate-400">Scoped View — EMPLOYEE Self-Service Access</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded text-xs font-mono bg-blue-500/10 text-blue-400 border border-blue-500/20 font-semibold">
            EMPLOYEE ROLE SCOPED
          </span>
        </div>

        {selfEmployee ? (
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-6">
            <PersonalPiiTab employee={selfEmployee} />
          </div>
        ) : (
          <p className="text-slate-400 text-xs text-center py-8">Loading profile record...</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
            <Users className={`w-6 h-6 ${themeConfig.textAccent}`} />
            <span>Workforce Master Registry</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            MOD-01 Single Source of Truth · Multi-plant Worker Master Records & Identity Registry
          </p>
        </div>
      </div>

      {/* KPI Cards Header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex items-center justify-between shadow-xs transition-colors">
          <div>
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Active Headcount</p>
            <p className="text-xl font-extrabold text-slate-900 dark:text-slate-100 font-mono mt-0.5">
              {totalCount.data ?? "—"} / 2,000
            </p>
            <p className={`text-[10px] ${themeConfig.textAccent}`}>
              {totalCount.data ? `${((totalCount.data / 2000) * 100).toFixed(1)}% Authorized Capacity` : "Loading…"}
            </p>
          </div>
          <div className={`w-9 h-9 rounded-lg ${themeConfig.bgSoft} border ${themeConfig.borderAccent} flex items-center justify-center ${themeConfig.textAccent}`}>
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex items-center justify-between shadow-xs transition-colors">
          <div>
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase tracking-wider">Probationary Workers</p>
            <p className="text-xl font-extrabold text-amber-500 dark:text-amber-400 font-mono mt-0.5">{probationCount.data ?? "—"}</p>
            <p className="text-[10px] text-amber-600 dark:text-amber-500/80">Reviews due this month</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 dark:text-amber-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex items-center justify-between shadow-xs transition-colors">
          <div>
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase tracking-wider">Suspended Records</p>
            <p className="text-xl font-extrabold text-rose-500 dark:text-rose-400 font-mono mt-0.5">{suspendedCount.data ?? "—"}</p>
            <p className="text-[10px] text-rose-600 dark:text-rose-400">Safety breach investigations</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 dark:text-rose-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex items-center justify-between shadow-xs transition-colors">
          <div>
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase tracking-wider">Unresolved Duplicate Records</p>
            <p className="text-xl font-extrabold text-orange-500 dark:text-orange-400 font-mono mt-0.5">
              {duplicateQueue.data?.meta.total ?? "—"}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">GET /employees/duplicates queue</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-500 dark:text-orange-400">
            <Copy className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Registry: Treeview sidebar + Table */}
      <div className="flex gap-4 items-start">
        {/* Department & Line Treeview — sticky sidebar, hidden on mobile */}
        <div className="hidden lg:block w-56 flex-shrink-0 sticky top-4">
          <DepartmentLineTreeview />
        </div>

        {/* Main Table Area */}
        <div className="flex-1 min-w-0">
          <RegistryToolbar />
          <WorkforceTable />
        </div>
      </div>

      {/* Side Panels & Modals */}
      <AddEmployeeWizard />
      <BulkImportWizard />
      <AuditLogDrawer />
      <PaymentSettingsModal />
      <DuplicateQueueScreen />
    </div>
  );
}
