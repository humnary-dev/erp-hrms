"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Calendar,
  Download,
  FileSpreadsheet,
  Filter,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  useDisciplinaryBoardQuery,
  useExportDisciplinaryBoardMutation,
  useReportDisciplinaryBoardMutation,
} from "@/hooks/useDisciplinaryBoard";
import { useDepartmentTreeQuery, flattenDepartmentTree } from "@/hooks/useOrgStructure";
import { fetchProductionLines } from "@/lib/api/lines";
import { fetchPositions } from "@/lib/api/masterData";
import { workforceKeys } from "@/lib/api/queryKeys";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { formatLabel } from "@/lib/formatters";
import PdfViewerModal from "@/components/ui/PdfViewerModal";

type PeriodBucket = "ALL" | "this_month" | "last_month" | "last_15_days" | "custom";

const RECORD_TYPE_OPTIONS = [
  "VERBAL_WARNING",
  "WRITTEN_WARNING",
  "SHOW_CAUSE_NOTICE",
  "SUSPENSION",
  "TERMINATION_NOTICE",
] as const;

const SEVERITY_OPTIONS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

const STATUS_OPTIONS = ["OPEN", "UNDER_INVESTIGATION", "CLOSED", "APPEALED", "RESCINDED"] as const;

const EXPORT_REASONS = [
  { value: "ROUTINE_AUDIT", label: "Routine Internal / External HR Audit" },
  { value: "MANAGEMENT_REPORTING", label: "Management Operational & Conduct Reporting" },
  { value: "COMPLIANCE_FILING", label: "Ministry of Labour / Statutory Compliance Filing" },
  { value: "OTHER", label: "Other / Custom Compliance Reason" },
];

function yyyy(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function incidentPeriodToRange(
  bucket: PeriodBucket,
  customFrom?: string,
  customTo?: string
): { incident_date_from?: string; incident_date_to?: string } {
  const today = new Date();
  switch (bucket) {
    case "this_month":
      return {
        incident_date_from: yyyy(new Date(today.getFullYear(), today.getMonth(), 1)),
        incident_date_to: yyyy(today),
      };
    case "last_month": {
      const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const to = new Date(today.getFullYear(), today.getMonth(), 0);
      return { incident_date_from: yyyy(from), incident_date_to: yyyy(to) };
    }
    case "last_15_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 14);
      return { incident_date_from: yyyy(from), incident_date_to: yyyy(today) };
    }
    case "custom":
      return {
        incident_date_from: customFrom || undefined,
        incident_date_to: customTo || undefined,
      };
    default:
      return {};
  }
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function DisciplinaryBoard() {
  const { themeConfig } = useThemeConfig();
  const role = useUserRole();
  const canExport = hasPermission(role, "disciplinary-board:export");
  const canReport = hasPermission(role, "disciplinary-board:report");

  const [periodFilter, setPeriodFilter] = useState<PeriodBucket>("ALL");
  const [customDateFrom, setCustomDateFrom] = useState("");
  const [customDateTo, setCustomDateTo] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [lineId, setLineId] = useState("");
  const [positionId, setPositionId] = useState("");
  const [recordTypeFilter, setRecordTypeFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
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

  const { data: deptTree } = useDepartmentTreeQuery();
  const flatDepts = useMemo(() => (deptTree ? flattenDepartmentTree(deptTree) : []), [deptTree]);

  const linesQuery = useQuery({
    queryKey: ["workforce", "org", "lines", departmentId],
    queryFn: () => fetchProductionLines(undefined, departmentId || undefined),
    enabled: departmentId !== "",
  });
  const lines = departmentId ? linesQuery.data ?? [] : [];

  const positionsQuery = useQuery({
    queryKey: [...workforceKeys.all, "master", "positions"],
    queryFn: fetchPositions,
    staleTime: 5 * 60 * 1000,
  });

  const periodRange = useMemo(
    () => incidentPeriodToRange(periodFilter, customDateFrom, customDateTo),
    [periodFilter, customDateFrom, customDateTo]
  );

  const filterPayload = useMemo(
    () => ({
      search: search || undefined,
      department_id: departmentId || undefined,
      line_id: lineId || undefined,
      position_id: positionId || undefined,
      record_type: recordTypeFilter || undefined,
      severity: severityFilter || undefined,
      status: statusFilter || undefined,
      ...periodRange,
    }),
    [search, departmentId, lineId, positionId, recordTypeFilter, severityFilter, statusFilter, periodRange]
  );

  const boardQuery = useDisciplinaryBoardQuery({
    page,
    page_size: 50,
    ...filterPayload,
  });

  const exportMutation = useExportDisciplinaryBoardMutation();
  const reportMutation = useReportDisciplinaryBoardMutation();

  const items = boardQuery.data?.items ?? [];
  const meta = boardQuery.data?.meta;

  const dateRangeSummary = useMemo(() => {
    const { incident_date_from: from, incident_date_to: to } = periodRange;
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
          `disciplinary_${new Date().toISOString().slice(0, 10)}.${exportFormat}`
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

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ShieldAlert className={`w-5 h-5 ${themeConfig.textAccent}`} />
            Disciplinary Board
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cross-employee disciplinary records filtered by incident period, department, line, and position.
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
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {[
          { label: "Total (page)", value: items.length, icon: ShieldAlert },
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
              placeholder="Search name, employee ID, reference, violation..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-400 dark:focus:ring-slate-600"
            />
          </div>

          <select
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setLineId("");
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
          >
            <option value="">Any department</option>
            {flatDepts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>

          <select
            value={lineId}
            onChange={(e) => {
              setLineId(e.target.value);
              setPage(1);
            }}
            disabled={!departmentId || linesQuery.isFetching}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50"
          >
            <option value="">Any line</option>
            {lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <select
            value={positionId}
            onChange={(e) => {
              setPositionId(e.target.value);
              setPage(1);
            }}
            disabled={positionsQuery.isFetching}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50"
          >
            <option value="">Any position</option>
            {(positionsQuery.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={recordTypeFilter}
            onChange={(e) => {
              setRecordTypeFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
          >
            <option value="">Any record type</option>
            {RECORD_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {formatLabel(t)}
              </option>
            ))}
          </select>

          <select
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
          >
            <option value="">Any severity</option>
            {SEVERITY_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {formatLabel(s)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
          >
            <option value="">Any status</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {formatLabel(s)}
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
            <option value="last_15_days">Last 15 days</option>
            <option value="custom">Custom date range</option>
          </select>

          {periodFilter === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={customDateFrom}
                onChange={(e) => {
                  setCustomDateFrom(e.target.value);
                  setPage(1);
                }}
                className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                aria-label="Incident date from"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customDateTo}
                min={customDateFrom || undefined}
                onChange={(e) => {
                  setCustomDateTo(e.target.value);
                  setPage(1);
                }}
                className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                aria-label="Incident date to"
              />
            </div>
          )}

          {dateRangeSummary && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
              <Calendar className="w-3 h-3" />
              {dateRangeSummary}
            </span>
          )}
        </div>

        {boardQuery.isError && (
          <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            Failed to load disciplinary records. Check that the backend is running and migrations are up to date.
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/80 text-left text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">
                <th className="px-3 py-2.5 font-semibold">Employee</th>
                <th className="px-3 py-2.5 font-semibold">Org placement</th>
                <th className="px-3 py-2.5 font-semibold">Reference</th>
                <th className="px-3 py-2.5 font-semibold">Type / Severity</th>
                <th className="px-3 py-2.5 font-semibold">Incident</th>
                <th className="px-3 py-2.5 font-semibold">Violation</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {boardQuery.isLoading ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                    Loading disciplinary records...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                    No disciplinary records match the current filters.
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
                      {row.line?.name ? (
                        <div className="text-[10px] text-slate-400">{row.line.name}</div>
                      ) : null}
                      {row.position?.name ? (
                        <div className="text-[10px] text-slate-400">{row.position.name}</div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-200">{row.reference_no}</td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                      <div>{formatLabel(row.record_type)}</div>
                      <div className="text-[10px] text-slate-400">{formatLabel(row.severity)}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-200">{row.incident_date}</td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 max-w-[220px] truncate" title={row.violation_summary}>
                      {row.violation_summary}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {formatLabel(row.status)}
                      </span>
                    </td>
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
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Export Disciplinary Records</h3>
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
        title="Disciplinary Board Report"
        subtitle={
          dateRangeSummary
            ? `Filtered period: ${dateRangeSummary}`
            : "Report for current board filters"
        }
        filename={`disciplinary_report_${new Date().toISOString().slice(0, 10)}.pdf`}
      />
    </div>
  );
}
