"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Calendar,
  Download,
  FileText,
  Filter,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  useEmployeeContractBoardQuery,
  useExportEmployeeContractBoardMutation,
  useReportEmployeeContractBoardMutation,
} from "@/hooks/useEmployeeContractsBoard";
import {
  useContractPrintMutation,
  useContractsPrintMergedMutation,
} from "@/hooks/useEmployeeSubResources";
import { workforceKeys } from "@/lib/api/queryKeys";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import PdfViewerModal from "@/components/ui/PdfViewerModal";
import ContractFilterModal, {
  type ContractFilterValues,
  type ContractExpiryPeriodBucket,
  type ContractStartPeriodBucket,
} from "./ContractFilterModal";

const EXPORT_REASONS = [
  { value: "ROUTINE_AUDIT", label: "Routine Internal / External HR Audit" },
  { value: "MANAGEMENT_REPORTING", label: "Management Operational & Contract Reporting" },
  { value: "COMPLIANCE_FILING", label: "Ministry of Labour / Statutory Compliance Filing" },
  { value: "OTHER", label: "Other / Custom Compliance Reason" },
];

function yyyy(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function contractToPeriodToRange(
  bucket: ContractExpiryPeriodBucket,
  customFrom?: string,
  customTo?: string
): { contract_to_from?: string; contract_to_to?: string } {
  const today = new Date();
  switch (bucket) {
    case "expired": {
      const yesterday = addDays(today, -1);
      return { contract_to_to: yyyy(yesterday) };
    }
    case "expiring_30":
      return { contract_to_from: yyyy(today), contract_to_to: yyyy(addDays(today, 30)) };
    case "expiring_60":
      return { contract_to_from: yyyy(today), contract_to_to: yyyy(addDays(today, 60)) };
    case "expiring_90":
      return { contract_to_from: yyyy(today), contract_to_to: yyyy(addDays(today, 90)) };
    case "custom":
      return {
        contract_to_from: customFrom || undefined,
        contract_to_to: customTo || undefined,
      };
    default:
      return {};
  }
}

function contractFromPeriodToRange(
  bucket: ContractStartPeriodBucket,
  customFrom?: string,
  customTo?: string
): { contract_from_from?: string; contract_from_to?: string } {
  const today = new Date();
  switch (bucket) {
    case "this_month":
      return {
        contract_from_from: yyyy(new Date(today.getFullYear(), today.getMonth(), 1)),
        contract_from_to: yyyy(today),
      };
    case "last_month": {
      const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const to = new Date(today.getFullYear(), today.getMonth(), 0);
      return { contract_from_from: yyyy(from), contract_from_to: yyyy(to) };
    }
    case "last_15_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 14);
      return { contract_from_from: yyyy(from), contract_from_to: yyyy(today) };
    }
    case "custom":
      return {
        contract_from_from: customFrom || undefined,
        contract_from_to: customTo || undefined,
      };
    default:
      return {};
  }
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function isPastEndDate(contractTo?: string): boolean {
  if (!contractTo) return false;
  const today = yyyy(new Date());
  return contractTo < today;
}

function statusBadgeCls(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30";
    case "EXPIRED":
      return "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30";
    case "RENEWED":
      return "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700";
    case "TERMINATED":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
    default:
      return "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700";
  }
}

export default function ContractListBoard() {
  const { themeConfig } = useThemeConfig();
  const role = useUserRole();
  const canExport = hasPermission(role, "employee-contracts:export");
  const canReport = hasPermission(role, "employee-contracts:report");
  // Mirrors rbac.go print routes: single = HR_ADMIN; merged = HR_ADMIN + SYSTEM_ADMIN.
  const canPrintSingleContract = role === "HR_ADMIN";
  const canPrintMergedContracts = role === "HR_ADMIN" || role === "SYSTEM_ADMIN";
  const canPrintEmploymentContract = canPrintSingleContract || canPrintMergedContracts;

  const [contractTypeId, setContractTypeId] = useState("");
  const [status, setStatus] = useState<ContractFilterValues["status"]>("ACTIVE");
  const [startPeriod, setStartPeriod] = useState<ContractStartPeriodBucket>("ALL");
  const [customStartFrom, setCustomStartFrom] = useState("");
  const [customStartTo, setCustomStartTo] = useState("");
  const [expiryPeriod, setExpiryPeriod] = useState<ContractExpiryPeriodBucket>("ALL");
  const [customExpiryFrom, setCustomExpiryFrom] = useState("");
  const [customExpiryTo, setCustomExpiryTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportReason, setExportReason] = useState("ROUTINE_AUDIT");
  const [exportCustomReason, setExportCustomReason] = useState("");
  const [exportFormat, setExportFormat] = useState<"xlsx" | "csv">("xlsx");
  const [exportError, setExportError] = useState("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isPrintingContract, setIsPrintingContract] = useState(false);

  const [pdfModal, setPdfModal] = useState({
    isOpen: false,
    url: null as string | null,
    isLoading: false,
    errorMessage: null as string | null,
  });

  const [employmentContractPdf, setEmploymentContractPdf] = useState({
    isOpen: false,
    url: null as string | null,
    title: "Employment Contract",
    subtitle: "",
    filename: "contract.pdf",
    isLoading: false,
    isMerged: false,
    errorMessage: null as string | null,
  });

  const queryClient = useQueryClient();
  const printMutation = useContractPrintMutation();
  const printMergedMutation = useContractsPrintMergedMutation();

  const expiryRange = useMemo(
    () => contractToPeriodToRange(expiryPeriod, customExpiryFrom, customExpiryTo),
    [expiryPeriod, customExpiryFrom, customExpiryTo]
  );

  const startRange = useMemo(
    () => contractFromPeriodToRange(startPeriod, customStartFrom, customStartTo),
    [startPeriod, customStartFrom, customStartTo]
  );

  const filterPayload = useMemo(
    () => ({
      search: search || undefined,
      contract_type_id: contractTypeId || undefined,
      status: status || undefined,
      ...startRange,
      ...expiryRange,
    }),
    [search, contractTypeId, status, startRange, expiryRange]
  );

  const boardQuery = useEmployeeContractBoardQuery({
    page,
    page_size: 50,
    ...filterPayload,
  });

  const exportMutation = useExportEmployeeContractBoardMutation();
  const reportMutation = useReportEmployeeContractBoardMutation();

  const items = boardQuery.data?.items ?? [];
  const meta = boardQuery.data?.meta;

  const expiryRangeSummary = useMemo(() => {
    const { contract_to_from: from, contract_to_to: to } = expiryRange;
    if (from && to) return `End date ${formatDateLabel(from)} – ${formatDateLabel(to)}`;
    if (from) return `Ending from ${formatDateLabel(from)}`;
    if (to) return `Ended before ${formatDateLabel(to)}`;
    return null;
  }, [expiryRange]);

  const startRangeSummary = useMemo(() => {
    const { contract_from_from: from, contract_from_to: to } = startRange;
    if (from && to) return `Start date ${formatDateLabel(from)} – ${formatDateLabel(to)}`;
    if (from) return `Starting from ${formatDateLabel(from)}`;
    if (to) return `Started before ${formatDateLabel(to)}`;
    return null;
  }, [startRange]);

  const activeFiltersCount =
    (contractTypeId !== "" ? 1 : 0) +
    (status !== "ACTIVE" ? 1 : 0) +
    (startPeriod !== "ALL" ? 1 : 0) +
    (expiryPeriod !== "ALL" ? 1 : 0);

  const handleFilterChange = (patch: Partial<ContractFilterValues>) => {
    if ("contractTypeId" in patch) setContractTypeId(patch.contractTypeId ?? "");
    if ("status" in patch) setStatus(patch.status ?? "");
    if ("startPeriod" in patch) setStartPeriod(patch.startPeriod ?? "ALL");
    if ("customStartFrom" in patch) setCustomStartFrom(patch.customStartFrom ?? "");
    if ("customStartTo" in patch) setCustomStartTo(patch.customStartTo ?? "");
    if ("expiryPeriod" in patch) setExpiryPeriod(patch.expiryPeriod ?? "ALL");
    if ("customExpiryFrom" in patch) setCustomExpiryFrom(patch.customExpiryFrom ?? "");
    if ("customExpiryTo" in patch) setCustomExpiryTo(patch.customExpiryTo ?? "");
    setPage(1);
  };

  const handleResetFilters = () => {
    setContractTypeId("");
    setStatus("ACTIVE");
    setStartPeriod("ALL");
    setCustomStartFrom("");
    setCustomStartTo("");
    setExpiryPeriod("ALL");
    setCustomExpiryFrom("");
    setCustomExpiryTo("");
    setPage(1);
  };

  const handleExport = async () => {
    setExportError("");
    const reasonCode =
      exportReason === "OTHER" ? exportCustomReason.trim() || "OTHER" : exportReason;
    if (!reasonCode) {
      setExportError("Please select or enter an export reason.");
      return;
    }
    try {
      const result = await exportMutation.mutateAsync({
        reason_code: reasonCode,
        format: exportFormat,
        ...filterPayload,
      });
      const w = window.open("", "_blank");
      if (w) w.location.href = result.url;
      setIsExportOpen(false);
    } catch {
      setExportError("Export failed. Check your connection and try again.");
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(items.map((row) => row.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (contractId: string) => {
    setSelectedIds((prev) =>
      prev.includes(contractId) ? prev.filter((id) => id !== contractId) : [...prev, contractId]
    );
  };

  const handlePrintEmploymentContract = async () => {
    if (selectedIds.length === 0) return;

    const selectedRows = items.filter((row) => selectedIds.includes(row.id));
    if (selectedRows.length === 0) return;

    const today = new Date().toISOString().slice(0, 10);
    const useSinglePrint = selectedRows.length === 1 && canPrintSingleContract;

    if (useSinglePrint) {
      const row = selectedRows[0];
      const contractTypeLabel = row.contract_type?.name ?? "Contract";
      const docTitle = `Employment Contract - ${row.emp_code}`;
      const docSubtitle = `${row.full_name} (${row.emp_code}) • ${contractTypeLabel}`;
      const filename = `Contract_${row.emp_code}_${row.contract_from}.pdf`;

      setEmploymentContractPdf({
        isOpen: true,
        url: null,
        title: docTitle,
        subtitle: docSubtitle,
        filename,
        isLoading: true,
        isMerged: false,
        errorMessage: null,
      });
      setIsPrintingContract(true);
      try {
        const result = await printMutation.mutateAsync({
          employeeId: row.employee_id,
          contractId: row.id,
          regenerate: false,
        });
        setEmploymentContractPdf((prev) => ({
          ...prev,
          url: result.url,
          isLoading: false,
          isMerged: result.merged,
        }));
        queryClient.invalidateQueries({ queryKey: workforceKeys.contracts(row.employee_id) });
      } catch (err) {
        setEmploymentContractPdf((prev) => ({
          ...prev,
          isLoading: false,
          errorMessage:
            err instanceof Error ? err.message : "Failed to generate the employment contract document.",
        }));
      } finally {
        setIsPrintingContract(false);
      }
      return;
    }

    if (!canPrintMergedContracts) return;

    const employeeIds = [...new Set(selectedRows.map((row) => row.employee_id))];
    const count = employeeIds.length;
    setEmploymentContractPdf({
      isOpen: true,
      url: null,
      title: `Employment Contracts (${count} Employee${count === 1 ? "" : "s"})`,
      subtitle: `${count} employee${count === 1 ? "" : "s"} selected • Merged PDF`,
      filename: `Employment_Contracts_Merged_${today}.pdf`,
      isLoading: true,
      isMerged: false,
      errorMessage: null,
    });
    setIsPrintingContract(true);
    try {
      const result = await printMergedMutation.mutateAsync(employeeIds);
      setEmploymentContractPdf((prev) => ({
        ...prev,
        url: result.url,
        isLoading: false,
        isMerged: true,
        subtitle: `${result.merged_employees} of ${result.total_employees} contracts merged${
          result.skipped_count > 0 ? ` (${result.skipped_count} skipped)` : ""
        }`,
      }));
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    } catch (err) {
      setEmploymentContractPdf((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage:
          err instanceof Error ? err.message : "Failed to generate the merged employment contract document.",
      }));
    } finally {
      setIsPrintingContract(false);
    }
  };

  const handleReport = async () => {
    setPdfModal({ isOpen: true, url: null, isLoading: true, errorMessage: null });
    try {
      const result = await reportMutation.mutateAsync(filterPayload);
      setPdfModal({ isOpen: true, url: result.url, isLoading: false, errorMessage: null });
    } catch {
      setPdfModal({
        isOpen: true,
        url: null,
        isLoading: false,
        errorMessage: "Report generation failed. Check your connection and try again.",
      });
    }
  };

  const activeCount = items.filter((row) => row.status === "ACTIVE").length;
  const expiredCount = items.filter(
    (row) => row.status === "EXPIRED" || (row.contract_to && isPastEndDate(row.contract_to))
  ).length;

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileText className={`w-5 h-5 ${themeConfig.textAccent}`} />
            Employee Contract List
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cross-employee signed contract history — filter by type, status, start/end dates; export or generate compliance reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => boardQuery.refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${boardQuery.isFetching ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {canExport && (
            <button
              type="button"
              onClick={() => {
                setExportError("");
                setIsExportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
          )}
          {canReport && (
            <button
              type="button"
              onClick={handleReport}
              disabled={reportMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              Report
            </button>
          )}
          {canPrintEmploymentContract && (
            <button
              type="button"
              onClick={handlePrintEmploymentContract}
              disabled={selectedIds.length === 0 || isPrintingContract}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPrintingContract ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileText className="w-3.5 h-3.5" />
              )}
              Print Employment Contract{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "On page", value: items.length, icon: FileText },
          { label: "Listed total", value: meta?.total ?? "—", icon: Filter },
          { label: "Active (page)", value: activeCount, icon: Calendar },
          { label: "Expired (page)", value: expiredCount, icon: AlertCircle },
        ].map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 font-semibold">{label}</span>
              <Icon className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">{value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-[30%] min-w-[180px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, employee ID, contract type..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-400 dark:focus:ring-slate-600"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsFilterModalOpen(true)}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
              activeFiltersCount > 0
                ? `${themeConfig.bgSoft} ${themeConfig.borderAccent} ${themeConfig.textAccent}`
                : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFiltersCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${themeConfig.bgButton} text-white`}
              >
                {activeFiltersCount}
              </span>
            )}
          </button>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 px-2 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 transition-colors"
            >
              <X className="w-3 h-3" />
              Reset Filters ({activeFiltersCount})
            </button>
          )}

          {startRangeSummary && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <Calendar className="w-3 h-3" />
              {startRangeSummary}
            </span>
          )}

          {expiryRangeSummary && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              <Calendar className="w-3 h-3" />
              {expiryRangeSummary}
            </span>
          )}
        </div>

        {boardQuery.isError && (
          <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            Failed to load contracts. Check that the backend is running and migrations are up to date.
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/80 text-left text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">
                {canPrintEmploymentContract && (
                  <th className="px-3 py-2.5 font-semibold w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === items.length && items.length > 0}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-violet-600 focus:ring-violet-500"
                      aria-label="Select all contracts on this page"
                    />
                  </th>
                )}
                <th className="px-3 py-2.5 font-semibold">Employee</th>
                <th className="px-3 py-2.5 font-semibold">Contract Type</th>
                <th className="px-3 py-2.5 font-semibold">From</th>
                <th className="px-3 py-2.5 font-semibold">To</th>
                <th className="px-3 py-2.5 font-semibold">Duration</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">Basic Salary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {boardQuery.isLoading ? (
                <tr>
                  <td colSpan={canPrintEmploymentContract ? 8 : 7} className="px-3 py-8 text-center text-slate-500">
                    Loading contracts...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={canPrintEmploymentContract ? 8 : 7} className="px-3 py-8 text-center text-slate-500">
                    No contracts match the current filters.
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const isSelected = selectedIds.includes(row.id);
                  return (
                  <tr
                    key={row.id}
                    className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                      isSelected ? "bg-violet-50/50 dark:bg-violet-950/20" : ""
                    }`}
                  >
                    {canPrintEmploymentContract && (
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(row.id)}
                          className="rounded border-slate-300 dark:border-slate-700 text-violet-600 focus:ring-violet-500"
                          aria-label={`Select contract for ${row.full_name}`}
                        />
                      </td>
                    )}
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/workforce/employees/${row.employee_id}`}
                        className="font-semibold text-slate-900 dark:text-slate-100 hover:underline"
                      >
                        {row.full_name}
                      </Link>
                      <div className="text-[10px] text-slate-500 font-mono">{row.emp_code}</div>
                      {row.department?.name && (
                        <div className="text-[10px] text-slate-400">{row.department.name}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {row.contract_type?.name ?? "—"}
                      </div>
                      {row.contract_type?.code && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {row.contract_type.code}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">{row.contract_from}</td>
                    <td className="px-3 py-2.5">
                      {row.contract_to ? (
                        <span
                          className={`font-mono ${
                            isPastEndDate(row.contract_to)
                              ? "text-rose-600 dark:text-rose-400 font-semibold"
                              : "text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {row.contract_to}
                        </span>
                      ) : (
                        <span className="text-slate-400">Open-ended</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">
                      {row.duration > 0 ? `${row.duration} mo` : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${statusBadgeCls(row.status)}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">
                      {row.basic_salary.toFixed(2)}
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.total_pages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500">
              Page {meta.page} of {meta.total_pages} ({meta.total} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= meta.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <ContractFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        filters={{
          contractTypeId,
          status,
          startPeriod,
          customStartFrom,
          customStartTo,
          expiryPeriod,
          customExpiryFrom,
          customExpiryTo,
        }}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {isExportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Export Contract List</h2>
              <button type="button" onClick={() => setIsExportOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Export reason</label>
              <select
                value={exportReason}
                onChange={(e) => setExportReason(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              >
                {EXPORT_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            {exportReason === "OTHER" && (
              <input
                type="text"
                value={exportCustomReason}
                onChange={(e) => setExportCustomReason(e.target.value)}
                placeholder="Describe the reason..."
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              />
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Format</label>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as "xlsx" | "csv")}
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              >
                <option value="xlsx">Excel (.xlsx)</option>
                <option value="csv">CSV (.csv)</option>
              </select>
            </div>
            {exportError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{exportError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsExportOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExport}
                disabled={exportMutation.isPending}
                className={`px-4 py-1.5 text-xs font-semibold text-white rounded-lg ${themeConfig.bgButton} disabled:opacity-50`}
              >
                {exportMutation.isPending ? "Exporting..." : "Download"}
              </button>
            </div>
          </div>
        </div>
      )}

      <PdfViewerModal
        isOpen={pdfModal.isOpen}
        onClose={() => setPdfModal({ isOpen: false, url: null, isLoading: false, errorMessage: null })}
        url={pdfModal.url}
        isLoading={pdfModal.isLoading}
        errorMessage={pdfModal.errorMessage}
        title="Employee Contract Board Report"
        filename={`employee_contracts_report_${new Date().toISOString().slice(0, 10)}.pdf`}
      />

      <PdfViewerModal
        isOpen={employmentContractPdf.isOpen}
        onClose={() =>
          setEmploymentContractPdf((prev) => ({
            ...prev,
            isOpen: false,
            url: null,
            isLoading: false,
            errorMessage: null,
          }))
        }
        url={employmentContractPdf.url}
        title={employmentContractPdf.title}
        subtitle={employmentContractPdf.subtitle}
        filename={employmentContractPdf.filename}
        isLoading={employmentContractPdf.isLoading}
        isMerged={employmentContractPdf.isMerged}
        errorMessage={employmentContractPdf.errorMessage}
      />
    </div>
  );
}
