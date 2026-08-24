"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  UserX,
  UserCheck,
  ShieldAlert,
  Loader2,
  Building2,
  Layers,
  Briefcase,
  Calendar,
  Clock,
  User,
  Award,
  FileText,
} from "lucide-react";
import { useEmployeeQuery } from "@/hooks/useEmployee";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { formatCurrency } from "@/lib/utils";
import EmployeePhotoAvatar from "./EmployeePhotoAvatar";
import PersonalPiiTab from "./tabs/PersonalPiiTab";
import FamilyMembersTab from "./tabs/FamilyMembersTab";
import ContractHistoryTab from "./tabs/ContractHistoryTab";
import CompensationHistoryTab from "./tabs/CompensationHistoryTab";
import BankAccountsTab from "./tabs/BankAccountsTab";
import OrgChartTab from "./tabs/OrgChartTab";
import DisciplinaryRecordsTab from "./tabs/DisciplinaryRecordsTab";
import DocumentVaultTab from "./tabs/DocumentVaultTab";
import EducationLicenseTab from "./tabs/EducationLicenseTab";
import TerminateModal from "./modals/TerminateModal";
import ReinstateModal from "./modals/ReinstateModal";
import PiiErasureModal from "./modals/PiiErasureModal";

const TABS = [
  { id: "pii", label: "1. Personal & PII" },
  { id: "contract", label: "2. Contract History" },
  { id: "comp", label: "3. Position & Comp" },
  { id: "bank", label: "4. Bank Accounts" },
  { id: "org", label: "5. Org Chart" },
  { id: "disc", label: "6. Disciplinary Records" },
  { id: "family", label: "7. Family Members" },
  { id: "docs", label: "8. Document Vault" },
  { id: "education", label: "9. Education & License" },
];

function calculateAge(dobStr?: string): { age: string; rawDob: string } {
  if (!dobStr) return { age: "—", rawDob: "—" };
  const dob = new Date(dobStr);
  if (isNaN(dob.getTime())) return { age: "—", rawDob: dobStr };
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  const formattedDob = dob.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  return { age: `${age} yrs`, rawDob: formattedDob };
}

function formatTenure(joinDateStr?: string): { joinFormatted: string; tenure: string } {
  if (!joinDateStr) return { joinFormatted: "—", tenure: "—" };
  const start = new Date(joinDateStr);
  if (isNaN(start.getTime())) return { joinFormatted: joinDateStr, tenure: "—" };
  const now = new Date();
  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  if (months < 0) {
    years--;
    months += 12;
  }
  let tenureText = "< 1 mo";
  if (years > 0 && months > 0) tenureText = `${years} yr${years > 1 ? "s" : ""} ${months} mo${months > 1 ? "s" : ""}`;
  else if (years > 0) tenureText = `${years} yr${years > 1 ? "s" : ""}`;
  else if (months > 0) tenureText = `${months} mo${months > 1 ? "s" : ""}`;

  const formattedJoin = start.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  return { joinFormatted: formattedJoin, tenure: tenureText };
}

/**
 * Full-page employee detail view featuring high-clarity employee identity header,
 * bilingual names (English & Native Khmer/Chinese), emp-code badges, demographics,
 * position/dept/line info cards before tabs.
 */
export default function EmployeeDetailPage({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const { setTerminateModalOpen, setReinstateModalOpen, setErasureModalOpen } = useWorkforceStore();
  const { themeConfig } = useThemeConfig();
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
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
            <p className="text-xs">Loading employee profile…</p>
          </>
        )}
        <button onClick={() => router.push("/workforce")} className="text-xs underline text-blue-600 hover:text-blue-700">
          Back to Registry
        </button>
      </div>
    );
  }

  // Dual Name Resolution
  const englishName = `${employee.firstNameEn || ""} ${employee.lastNameEn || ""}`.trim() || `${employee.firstName || ""} ${employee.lastName || ""}`.trim();
  const nativeName = `${employee.lastName || ""} ${employee.firstName || ""}`.trim();
  const hasDistinctNativeName = nativeName && nativeName !== englishName;
  const preferredOrOtherName = employee.preferredName;

  const { age: ageText, rawDob: dobText } = calculateAge(employee.dateOfBirth);
  const { joinFormatted: joinDateText, tenure: tenureText } = formatTenure(employee.joinDate);

  const genderLabel =
    employee.gender === "MALE"
      ? "Male"
      : employee.gender === "FEMALE"
      ? "Female"
      : employee.gender || "—";

  // Contract Information Resolution
  const contractInfo = employee.latestContract;
  // MT-01: lookup fields show name (English) only — otherName (Khmer/Chinese) must NOT be the primary display value.
  const contractTitle =
    contractInfo?.contractType ||
    (employee.employeeType ? `${employee.employeeType} Contract` : "Standard Contract");

  const contractStatus = contractInfo?.status || (employee.status === "ACTIVE" ? "ACTIVE" : undefined);

  let contractPeriodText = "—";
  if (contractInfo?.fromDate && contractInfo?.toDate) {
    const from = new Date(contractInfo.fromDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
    const to = new Date(contractInfo.toDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
    contractPeriodText = `${from} – ${to}`;
  } else if (contractInfo?.fromDate) {
    const from = new Date(contractInfo.fromDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
    contractPeriodText = `From ${from} (UDC)`;
  } else if (employee.joinDate) {
    const from = new Date(employee.joinDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
    contractPeriodText = `From ${from}`;
  }

  const contractDurationText =
    contractInfo?.duration && contractInfo.duration > 0
      ? `${contractInfo.duration} mos`
      : contractInfo?.contractTypeCode === "UDC" || (contractInfo?.fromDate && !contractInfo?.toDate)
      ? "Indefinite"
      : undefined;

  return (
    <div className="space-y-4">
      {/* Navigation Breadcrumb */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => router.push("/workforce")}
          className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Workforce Registry</span>
        </button>

        <div className="flex items-center gap-2">
          {employee.status === "TERMINATED" ? (
            canReinstate && (
              <button
                onClick={() => setReinstateModalOpen(true)}
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/20 transition-colors flex items-center gap-1.5 shadow-2xs"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Reinstate Employee</span>
              </button>
            )
          ) : (
            canTerminate && (
              <button
                onClick={() => setTerminateModalOpen(true)}
                className="px-3 py-1.5 text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 rounded-lg hover:bg-rose-500/20 transition-colors flex items-center gap-1.5 shadow-2xs"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Terminate</span>
              </button>
            )
          )}

          {canErasePii && (
            <button
              onClick={() => setErasureModalOpen(true)}
              className="px-3 py-1.5 text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded-lg hover:bg-amber-500/20 transition-colors flex items-center gap-1.5 shadow-2xs"
              title="PII Right to Erasure"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Erase PII</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. EMPLOYEE INFORMATION SECTION (IDENTITY HEADER)                         */}
      {/* ========================================================================= */}
      <section aria-label="Employee Information" className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-5 sm:p-6 bg-gradient-to-r from-blue-50/90 via-indigo-50/40 to-slate-50 dark:from-slate-900 dark:via-slate-850 dark:to-indigo-950/40 border-b border-slate-200/90 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-5">
            {/* Photo Avatar with edit trigger */}
            <div className="shrink-0">
              <EmployeePhotoAvatar employee={employee} canEdit={canEdit} size="lg" shape="rectangle" />
            </div>

            {/* Names & Core Identifiers */}
            <div className="space-y-1.5 min-w-0">
              {/* Top Row: Emp Code Badge + Status Pills */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent} shadow-2xs flex items-center gap-1.5`}>
                  <span>ID:</span>
                  <span>{employee.empCode}</span>
                </div>

                {employee.badgeNo && (
                  <div className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                    Badge: {employee.badgeNo}
                  </div>
                )}

                <span
                  className={`text-[10px] px-2 py-0.5 rounded-md font-mono font-bold uppercase tracking-wider ${
                    employee.status === "ACTIVE"
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                      : employee.status === "PROBATION"
                      ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800"
                      : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                  }`}
                >
                  {employee.status}
                </span>

                {employee.employeeType && (
                  <span className="text-[10px] px-2 py-0.5 rounded-md font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                    {employee.employeeType}
                  </span>
                )}
              </div>

              {/* Primary Name (English) */}
              <div className="flex items-baseline gap-3 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
                  {englishName}
                </h1>

                {/* Native Khmer / Chinese / Local Name */}
                {hasDistinctNativeName && (
                  <div className="px-2.5 py-0.5 rounded-lg bg-blue-100/80 dark:bg-blue-950/70 border border-blue-300 dark:border-blue-800/80 text-blue-900 dark:text-blue-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-2xs">
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 uppercase tracking-wider font-mono font-bold">Native:</span>
                    <span>{nativeName}</span>
                  </div>
                )}

                {preferredOrOtherName && preferredOrOtherName !== nativeName && (
                  <span className="text-xs text-slate-500 dark:text-slate-400 italic font-medium">
                    ({preferredOrOtherName})
                  </span>
                )}
              </div>

              {/* Headline Role & Plant */}
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 flex-wrap">
                <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5 text-blue-500" />
                  {employee.position?.name || "General Staff"}
                </span>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span className="font-medium text-slate-700 dark:text-slate-200">{employee.deptName}</span>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span className="text-slate-500 dark:text-slate-400">{employee.plantName}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 2. CARD SECTION (STRUCTURED KEY ATTRIBUTES & COMPENSATION)                */}
      {/* ========================================================================= */}
      <section aria-label="Key Employment Attributes" className="bg-slate-200/70 dark:bg-slate-950/80 border-2 border-slate-300/80 dark:border-slate-800/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-3.5 rounded-full bg-blue-500" />
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Employment Overview & Metrics
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 text-xs">
          {/* Card 1: Position & Grade (Blue accent) */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70 space-y-1 shadow-2xs hover:border-blue-400 dark:hover:border-blue-700 transition-colors">
            <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-bold text-[11px] uppercase tracking-wider">
              <Award className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Position & Grade</span>
            </div>
            <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
              {employee.position?.name || "General Worker"}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <span>Grade:</span>
              <span className="font-mono font-bold px-1.5 py-0.2 rounded bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                {employee.grade || "Standard"}
              </span>
            </div>
            <div className="text-[10px] text-slate-600 dark:text-slate-400 font-mono pt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Basic: <strong className="text-slate-900 dark:text-slate-200">{formatCurrency(employee.basicWageMonthly, employee.currency || "USD")}</strong></span>
              <span>OT: <strong className="text-slate-900 dark:text-slate-200">{formatCurrency(employee.overtimeBasicWageMonthly, employee.currency || "USD")}</strong></span>
              <span>PB: <strong className="text-slate-900 dark:text-slate-200">{formatCurrency(employee.positionBonus || 0, employee.currency || "USD")}</strong></span>
              <span>SB: <strong className="text-slate-900 dark:text-slate-200">{formatCurrency(employee.skillBonus || 0, employee.currency || "USD")}</strong></span>
            </div>
          </div>

          {/* Card 2: Department & Production Line (Emerald accent) */}
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-1 shadow-2xs hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors">
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold text-[11px] uppercase tracking-wider">
              <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Department & Line</span>
            </div>
            <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
              {employee.deptName || "—"}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1 truncate">
              <Layers className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">{employee.lineName || "Main Line"}</span>
            </div>
          </div>

          {/* Card 3: Active / Last Contract (Amber accent) */}
          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-1 shadow-2xs hover:border-amber-400 dark:hover:border-amber-700 transition-colors">
            <div className="flex items-center justify-between gap-1 text-amber-700 dark:text-amber-400 font-bold text-[11px] uppercase tracking-wider">
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Contract Detail</span>
              </div>
              {contractStatus && (
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase tracking-wider ${
                    contractStatus === "ACTIVE"
                      ? "bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                  }`}
                >
                  {contractStatus}
                </span>
              )}
            </div>
            <div className="font-bold text-slate-900 dark:text-slate-100 truncate" title={contractTitle}>
              {contractTitle}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5 truncate">
              <span className="font-mono">{contractPeriodText}</span>
              {contractDurationText && (
                <>
                  <span className="text-slate-400 dark:text-slate-600">•</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300">{contractDurationText}</span>
                </>
              )}
            </div>
          </div>

          {/* Card 4: Sex & Age (Purple accent) */}
          <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/70 space-y-1 shadow-2xs hover:border-purple-400 dark:hover:border-purple-700 transition-colors">
            <div className="flex items-center gap-1.5 text-purple-700 dark:text-purple-400 font-bold text-[11px] uppercase tracking-wider">
              <User className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>Sex & Age</span>
            </div>
            <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span>{genderLabel}</span>
              <span className="text-slate-400 dark:text-slate-600">•</span>
              <span className="font-mono font-bold text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-900 px-1.5 py-0.2 rounded border border-purple-200 dark:border-purple-800">
                {ageText}
              </span>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <span>DOB:</span>
              <span className="font-mono font-medium">{dobText}</span>
            </div>
          </div>

          {/* Card 5: Date Joined & Tenure (Cyan accent) */}
          <div className="p-3.5 rounded-xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/70 space-y-1 shadow-2xs hover:border-cyan-400 dark:hover:border-cyan-700 transition-colors">
            <div className="flex items-center gap-1.5 text-cyan-700 dark:text-cyan-400 font-bold text-[11px] uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              <span>Date Joined & Tenure</span>
            </div>
            <div className="font-bold text-slate-900 dark:text-slate-100 font-mono">
              {joinDateText}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <Clock className="w-3 h-3 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="font-bold text-cyan-800 dark:text-cyan-300">{tenureText} tenure</span>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 3. TAB SECTION (TAB NAVIGATION & TAB CONTENT)                             */}
      {/* ========================================================================= */}
      <section aria-label="Employee Detailed Modules" className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {/* Tab Navigation Bar */}
        <div className="flex items-center border-b border-slate-200 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-950/90 px-2 sm:px-3 pt-2 gap-1 overflow-x-auto">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs font-semibold whitespace-nowrap rounded-t-xl transition-all border-b-2 flex items-center gap-1.5 ${
                  isActive
                    ? `${themeConfig.textAccent} bg-white dark:bg-slate-900 border-current shadow-2xs font-bold border-t-2 border-t-blue-600 dark:border-t-blue-500`
                    : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/40"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content Area */}
        <div className="p-5 sm:p-6 bg-white dark:bg-slate-900">
          {activeTab === "pii" && <PersonalPiiTab employee={employee} />}
          {activeTab === "contract" && <ContractHistoryTab employee={employee} />}
          {activeTab === "comp" && <CompensationHistoryTab employee={employee} />}
          {activeTab === "bank" && <BankAccountsTab employee={employee} />}
          {activeTab === "org" && <OrgChartTab employee={employee} />}
          {activeTab === "disc" && <DisciplinaryRecordsTab employee={employee} />}
          {activeTab === "family" && <FamilyMembersTab employee={employee} />}
          {activeTab === "docs" && <DocumentVaultTab employee={employee} />}
          {activeTab === "education" && <EducationLicenseTab employee={employee} />}
        </div>
      </section>

      <TerminateModal employeeId={employee.id} employeeName={englishName} />
      <ReinstateModal employeeId={employee.id} employeeName={englishName} />
      <PiiErasureModal employeeId={employee.id} employeeName={englishName} />
    </div>
  );
}
