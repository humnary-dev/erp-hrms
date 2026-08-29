"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  Download,
  FileSpreadsheet,
  Filter,
  Printer,
  RefreshCw,
  Search,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import {
  useExportTerminationsMutation,
  useReportTerminationsMutation,
  useTerminationsQuery,
} from "@/hooks/useTerminations";
import { useReinstateEmployeeMutation } from "@/hooks/useEmployeeMutations";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { TerminationListItemDTO } from "@/lib/api/types";
import PdfViewerModal from "@/components/ui/PdfViewerModal";
import DateInput from "@/components/ui/DateInput";

type PeriodBucket =
  | "ALL"
  | "this_month"
  | "last_month"
  | "last_5_days"
  | "last_10_days"
  | "last_15_days"
  | "custom";

const TERMINATION_TYPE_LABELS: Record<string, string> = {
  RESIGNED: "Resigned",
  TERMINATED: "Terminated",
  ABANDONMENT: "Abandonment",
  REDUNDANT: "Redundant",
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  PROBATION: "Probation",
  SUSPENDED: "Suspended",
};

const EXPORT_REASONS = [
  { value: "ROUTINE_AUDIT", label: "Routine Internal / External HR Audit" },
  { value: "MANAGEMENT_REPORTING", label: "Management Operational & Attrition Reporting" },
  { value: "COMPLIANCE_FILING", label: "Ministry of Labour / Statutory Compliance Filing" },
  { value: "OTHER", label: "Other / Custom Compliance Reason" },
];

function yyyy(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function terminationPeriodToRange(
  bucket: PeriodBucket,
  customFrom?: string,
  customTo?: string
): { termination_date_from?: string; termination_date_to?: string } {
  const today = new Date();
  switch (bucket) {
    case "this_month":
      return {
        termination_date_from: yyyy(new Date(today.getFullYear(), today.getMonth(), 1)),
        termination_date_to: yyyy(today),
      };
    case "last_month": {
      const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const to = new Date(today.getFullYear(), today.getMonth(), 0);
      return { termination_date_from: yyyy(from), termination_date_to: yyyy(to) };
    }
    case "last_5_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 4);
      return { termination_date_from: yyyy(from), termination_date_to: yyyy(today) };
    }
    case "last_10_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 9);
      return { termination_date_from: yyyy(from), termination_date_to: yyyy(today) };
    }
    case "last_15_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 14);
      return { termination_date_from: yyyy(from), termination_date_to: yyyy(today) };
    }
    case "custom":
      return {
        termination_date_from: customFrom || undefined,
        termination_date_to: customTo || undefined,
      };
    default:
      return {};
  }
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function TerminationBoard() {
  const { themeConfig } = useThemeConfig();
  const role = useUserRole();
  const searchParams = useSearchParams();
  const deepLinkPeriod = searchParams.get("period");
  const deepLinkFrom = searchParams.get("termination_from") || "";
  const deepLinkTo = searchParams.get("termination_to") || "";
  const canReinstate = hasPermission(role, "employees:reinstate");
  const canExport = hasPermission(role, "terminations:export");
  const canReport = hasPermission(role, "terminations:report");

  const [typeFilter, setTypeFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState<PeriodBucket>(
    deepLinkPeriod === "custom" || deepLinkFrom || deepLinkTo ? "custom" : "ALL"
  );
  const [customDateFrom, setCustomDateFrom] = useState(deepLinkFrom);
  const [customDateTo, setCustomDateTo] = useState(deepLinkTo);
  const [withoutNotice, setWithoutNotice] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportReason, setExportReason] = useState("ROUTINE_AUDIT");
  const [exportCustomReason, setExportCustomReason] = useState("");
  const [exportFormat, setExportFormat] = useState<"xlsx" | "csv">("xlsx");
  const [exportError, setExportError] = useState("");

  const [pdfModal, setPdfModal] = useState({
    isOpen: false,
    url: null as string | null,
    isLoading: false,
    errorMessage: null as string | null,
  });

  const [reinstateTarget, setReinstateTarget] = useState<TerminationListItemDTO | null>(null);
  const [reinstateReason, setReinstateReason] = useState("");
  const [reinstateError, setReinstateError] = useState("");

  const periodRange = useMemo(
    () => terminationPeriodToRange(periodFilter, customDateFrom, customDateTo),
    [periodFilter, customDateFrom, customDateTo]
  );

  const filterPayload = useMemo(
    () => ({
      search: search || undefined,
      termination_type: typeFilter || undefined,
      without_notice: withoutNotice || undefined,
      ...periodRange,
    }),
    [search, typeFilter, withoutNotice, periodRange]
  );

  const terminationsQuery = useTerminationsQuery({
    page,
    page_size: 50,
    ...filterPayload,
  });

  const exportMutation = useExportTerminationsMutation();
  const reportMutation = useReportTerminationsMutation();
  const reinstateMutation = useReinstateEmployeeMutation();

  const items = terminationsQuery.data?.items ?? [];
  const meta = terminationsQuery.data?.meta;
  const withoutNoticeCount = useMemo(
    () => items.filter((row) => !row.notice_date).length,
    [items]
  );

  const dateRangeSummary = useMemo(() => {
    const { termination_date_from: from, termination_date_to: to } = periodRange;
    if (from && to) return `${formatDateLabel(from)} – ${formatDateLabel(to)}`;
    if (from) return `From ${formatDateLabel(from)}`;
    if (to) return `Until ${formatDateLabel(to)}`;
    return null;
  }, [periodRange]);

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    const reason = exportReason === "OTHER" ? exportCustomReason.trim() : exportReason;
    if (!reason) {
      setExportError("A compliance reason is required for export.");
      return;
    }
    setExportError("");
    try {
      const res = await exportMutation.mutateAsync({
        reason_code: reason,
        format: exportFormat,
        ...filterPayload,
      });
      if (res.url) {
        const link = document.createElement("a");
        link.href = res.url;
        link.setAttribute(
          "download",
          `terminations_${new Date().toISOString().slice(0, 10)}.${exportFormat}`
        );
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      setIsExportOpen(false);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Export failed.");
    }
  };

  const handleReport = async () => {
    setPdfModal({ isOpen: true, url: null, isLoading: true, errorMessage: null });
    try {
      const res = await reportMutation.mutateAsync(filterPayload);
      setPdfModal({ isOpen: true, url: res.url, isLoading: false, errorMessage: null });
    } catch (err) {
      setPdfModal({
        isOpen: true,
        url: null,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Report generation failed.",
      });
    }
  };

  const handleReinstateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reinstateTarget) return;
    if (!reinstateReason.trim()) {
      setReinstateError("Reinstatement justification is required.");
      return;
    }
    setReinstateError("");
    reinstateMutation.mutate(
      { employeeId: reinstateTarget.employee_id, payload: { reason: reinstateReason } },
      {
        onSuccess: () => {
          setReinstateTarget(null);
          setReinstateReason("");
        },
        onError: (err) => setReinstateError(err.message || "Failed to reverse termination."),
      }
    );
  };

  const restoreLabel =
    reinstateTarget?.previous_status && STATUS_LABELS[reinstateTarget.previous_status]
      ? STATUS_LABELS[reinstateTarget.previous_status]
      : reinstateTarget?.previous_status || "Active";

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <UserX className={`w-5 h-5 ${themeConfig.textAccent}`} />
            Termination Board
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Review terminated employees, filter by type and period, and reverse terminations when appropriate.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => terminationsQuery.refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${terminationsQuery.isFetching ? "animate-spin" : ""}`} />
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
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Total (page)", value: items.length, icon: UserX },
          { label: "Without notice", value: withoutNoticeCount, icon: AlertCircle },
          { label: "Listed total", value: meta?.total ?? "—", icon: Filter },
          { label: "Page", value: meta ? `${meta.page} / ${meta.total_pages || 1}` : "—", icon: Calendar },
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
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, employee ID, badge..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-400 dark:focus:ring-slate-600"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
          >
            <option value="">All types</option>
            {Object.entries(TERMINATION_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={periodFilter}
            onChange={(e) => {
              setPeriodFilter(e.target.value as PeriodBucket);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All periods</option>
            <option value="this_month">This month</option>
            <option value="last_month">Last month</option>
            <option value="last_5_days">Last 5 days</option>
            <option value="last_10_days">Last 10 days</option>
            <option value="last_15_days">Last 15 days</option>
            <option value="custom">Custom date range</option>
          </select>

          {periodFilter === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <DateInput
                value={customDateFrom}
                onChange={(e) => {
                  setCustomDateFrom(e.target.value);
                  setPage(1);
                }}
                className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                aria-label="Termination date from"
              />
              <span className="text-xs text-slate-400">to</span>
              <DateInput
                value={customDateTo}
                min={customDateFrom || undefined}
                onChange={(e) => {
                  setCustomDateTo(e.target.value);
                  setPage(1);
                }}
                className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                aria-label="Termination date to"
              />
            </div>
          )}

          {dateRangeSummary && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
              <Calendar className="w-3 h-3" />
              {dateRangeSummary}
            </span>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={withoutNotice}
              onChange={(e) => {
                setWithoutNotice(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 dark:border-slate-600"
            />
            Without notice only
          </label>
        </div>

        {terminationsQuery.isError && (
          <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            Failed to load terminations. Check that the backend is running and migrations are up to date.
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/80 text-left text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">
                <th className="px-3 py-2.5 font-semibold">Employee</th>
                <th className="px-3 py-2.5 font-semibold">Department</th>
                <th className="px-3 py-2.5 font-semibold">Type</th>
                <th className="px-3 py-2.5 font-semibold">Termination date</th>
                <th className="px-3 py-2.5 font-semibold">Notice</th>
                <th className="px-3 py-2.5 font-semibold">Prior status</th>
                <th className="px-3 py-2.5 font-semibold">Reason</th>
                {canReinstate && <th className="px-3 py-2.5 font-semibold text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {terminationsQuery.isLoading ? (
                <tr>
                  <td colSpan={canReinstate ? 8 : 7} className="px-3 py-8 text-center text-slate-500">
                    Loading terminations...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={canReinstate ? 8 : 7} className="px-3 py-8 text-center text-slate-500">
                    No termination records match the current filters.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/workforce/employees/${row.employee_id}`}
                        className="font-semibold text-slate-900 dark:text-slate-100 hover:underline"
                      >
                        {row.full_name}
                      </Link>
                      <div className="text-[10px] text-slate-500 font-mono">{row.emp_code}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                      {row.department?.name ?? "—"}
                      {row.plant?.name ? (
                        <div className="text-[10px] text-slate-400">{row.plant.name}</div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                        {TERMINATION_TYPE_LABELS[row.termination_type] ?? row.termination_type}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200 font-mono">{row.termination_date}</td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                      {row.notice_date ? (
                        <span className="font-mono">{row.notice_date}</span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">No notice</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {STATUS_LABELS[row.previous_status] ?? (row.previous_status || "Active")}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 max-w-[220px] truncate" title={row.termination_reason}>
                      {row.termination_reason}
                    </td>
                    {canReinstate && (
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setReinstateTarget(row);
                            setReinstateReason("");
                            setReinstateError("");
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
                        >
                          <UserCheck className="w-3 h-3" />
                          Reverse
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.total_pages > 1 && (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-slate-500">
              Page {meta.page} of {meta.total_pages}
            </span>
            <button
              type="button"
              disabled={page >= meta.total_pages}
              onClick={() => setPage((p) => p + 1)}
              className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {isExportOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Export Terminations</h3>
                  <p className="text-[11px] text-slate-500">Current filter results</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExportOpen(false)}
                className="w-7 h-7 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExport} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Compliance reason
                </label>
                <select
                  value={exportReason}
                  onChange={(e) => setExportReason(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                >
                  {EXPORT_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              {exportReason === "OTHER" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Custom reason
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={exportCustomReason}
                    onChange={(e) => setExportCustomReason(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Format</label>
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as "xlsx" | "csv")}
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                >
                  <option value="xlsx">Excel (.xlsx)</option>
                  <option value="csv">CSV (.csv)</option>
                </select>
              </div>
              {exportError && <p className="text-xs text-rose-500">{exportError}</p>}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsExportOpen(false)}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={exportMutation.isPending}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded text-xs font-semibold"
                >
                  {exportMutation.isPending ? "Exporting..." : "Download"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PdfViewerModal
        isOpen={pdfModal.isOpen}
        onClose={() => setPdfModal({ isOpen: false, url: null, isLoading: false, errorMessage: null })}
        url={pdfModal.url}
        isLoading={pdfModal.isLoading}
        errorMessage={pdfModal.errorMessage}
        title="Termination Board Report"
        subtitle={
          dateRangeSummary
            ? `Filtered period: ${dateRangeSummary}`
            : "Report for current board filters"
        }
        filename={`terminations_report_${new Date().toISOString().slice(0, 10)}.pdf`}
      />

      {reinstateTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Reverse Termination</h3>
                  <p className="text-[11px] text-slate-500">{reinstateTarget.full_name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReinstateTarget(null)}
                className="w-7 h-7 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReinstateSubmit} className="p-5 space-y-4">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 rounded-lg flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                <RefreshCw className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <p>
                  This removes the termination record and restores the employee to{" "}
                  <strong>{restoreLabel}</strong> (their status before termination).
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Reinstatement reason / approval reference
                </label>
                <textarea
                  required
                  rows={3}
                  value={reinstateReason}
                  onChange={(e) => setReinstateReason(e.target.value)}
                  placeholder="e.g. Re-hired after appeal approval by HR Director..."
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                />
                {reinstateError && <p className="text-xs text-rose-500 mt-1">{reinstateError}</p>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setReinstateTarget(null)}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reinstateMutation.isPending || !reinstateReason.trim()}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded text-xs font-semibold"
                >
                  {reinstateMutation.isPending ? "Processing..." : "Confirm reversal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
