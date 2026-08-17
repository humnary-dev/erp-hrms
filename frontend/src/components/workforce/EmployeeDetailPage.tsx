"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, UserX, UserCheck, ShieldAlert, Loader2 } from "lucide-react";
import { useEmployeeQuery } from "@/hooks/useEmployee";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { THEME_CONFIGS } from "@/lib/theme";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import EmployeePhotoAvatar from "./EmployeePhotoAvatar";
import PersonalPiiTab from "./tabs/PersonalPiiTab";
import ContractHistoryTab from "./tabs/ContractHistoryTab";
import CompensationHistoryTab from "./tabs/CompensationHistoryTab";
import OrgChartTab from "./tabs/OrgChartTab";
import DocumentVaultTab from "./tabs/DocumentVaultTab";
import DisciplinaryRecordsTab from "./tabs/DisciplinaryRecordsTab";
import EducationLicenseTab from "./tabs/EducationLicenseTab";
import TerminateModal from "./modals/TerminateModal";
import ReinstateModal from "./modals/ReinstateModal";
import PiiErasureModal from "./modals/PiiErasureModal";

const TABS = [
  { id: "pii", label: "1. Personal & PII" },
  { id: "contract", label: "2. Contract History" },
  { id: "comp", label: "3. Position & Comp" },
  { id: "org", label: "4. Org Chart" },
  { id: "docs", label: "5. Document Vault" },
  { id: "disc", label: "6. Disciplinary Records" },
  { id: "education", label: "7. Education & License" },
];

/**
 * Full-page employee detail/edit view — replaces the old EmployeeProfileDrawer (side panel) and
 * EditProfileModal (small popup form), both removed. A dedicated page gives the profile room for
 * the employment-extras fields and a real photo, neither of which fit well in a drawer.
 */
export default function EmployeeDetailPage({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const { theme, setTerminateModalOpen, setReinstateModalOpen, setErasureModalOpen } = useWorkforceStore();
  const themeConfig = THEME_CONFIGS[theme] || THEME_CONFIGS.blue;
  const [activeTab, setActiveTab] = useState("pii");

  const role = useUserRole();
  const { data: employee, isLoading, isError, error } = useEmployeeQuery(employeeId);

  const canTerminate = hasPermission(role, "employees:terminate");
  const canReinstate = hasPermission(role, "employees:reinstate");
  const canErasePii = hasPermission(role, "employees:erase_pii");
  const canEdit = hasPermission(role, "employees:edit");

  if (isLoading || !employee) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400 py-24">
        {isError ? (
          <p className="text-rose-500 text-sm">Failed to load employee profile{error instanceof Error ? `: ${error.message}` : "."}</p>
        ) : (
          <>
            <Loader2 className="w-6 h-6 animate-spin" />
            <p className="text-xs">Loading employee profile…</p>
          </>
        )}
        <button onClick={() => router.push("/workforce")} className="text-xs underline">
          Back to Registry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        onClick={() => router.push("/workforce")}
        className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Registry
      </button>

      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-4">
            <EmployeePhotoAvatar employee={employee} canEdit={canEdit} size="lg" shape="rectangle" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">{employee.lastName} {employee.firstName}</h1>
                <span className={`font-mono text-xs px-2 py-0.5 rounded ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
                  {employee.empCode}
                </span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${employee.status === "TERMINATED" ? "bg-rose-500/10 text-rose-400 border border-rose-500/30" : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"}`}>
                  {employee.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {employee.deptName} · {employee.lineName} · Grade: {employee.grade}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {employee.status === "TERMINATED" ? (
              canReinstate && (
                <button
                  onClick={() => setReinstateModalOpen(true)}
                  className="px-2.5 py-1 text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded hover:bg-emerald-500/20 transition-colors flex items-center gap-1"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Reinstate</span>
                </button>
              )
            ) : (
              canTerminate && (
                <button
                  onClick={() => setTerminateModalOpen(true)}
                  className="px-2.5 py-1 text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30 rounded hover:bg-rose-500/20 transition-colors flex items-center gap-1"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>Terminate</span>
                </button>
              )
            )}

            {canErasePii && (
              <button
                onClick={() => setErasureModalOpen(true)}
                className="px-2.5 py-1 text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded hover:bg-amber-500/20 transition-colors flex items-center gap-1"
                title="PII Right to Erasure"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Erase PII</span>
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2 overflow-x-auto">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                  isActive
                    ? `${themeConfig.textAccent} bg-white dark:bg-slate-950/60`
                    : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                }`}
                style={{ borderColor: isActive ? "currentColor" : "transparent" }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === "pii" && <PersonalPiiTab employee={employee} />}
          {activeTab === "contract" && <ContractHistoryTab employee={employee} />}
          {activeTab === "comp" && <CompensationHistoryTab employee={employee} />}
          {activeTab === "org" && <OrgChartTab employee={employee} />}
          {activeTab === "docs" && <DocumentVaultTab employee={employee} />}
          {activeTab === "disc" && <DisciplinaryRecordsTab employee={employee} />}
          {activeTab === "education" && <EducationLicenseTab employee={employee} />}
        </div>
      </div>

      <TerminateModal employeeId={employee.id} employeeName={`${employee.lastName} ${employee.firstName}`} />
      <ReinstateModal employeeId={employee.id} employeeName={`${employee.lastName} ${employee.firstName}`} />
      <PiiErasureModal employeeId={employee.id} employeeName={`${employee.lastName} ${employee.firstName}`} />
    </div>
  );
}
