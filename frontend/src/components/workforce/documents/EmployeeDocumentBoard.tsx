"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  useEmployeeDocumentBoardQuery,
  useExportEmployeeDocumentBoardMutation,
  useReportEmployeeDocumentBoardMutation,
} from "@/hooks/useEmployeeDocumentBoard";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import PdfViewerModal from "@/components/ui/PdfViewerModal";
import { ALL_DOCUMENT_TYPES } from "@/components/workforce/tabs/DocumentVaultTab";
import DocumentFilterModal, {
  type DocumentFilterValues,
  type ExpiryPeriodBucket,
} from "./DocumentFilterModal";

const EXPORT_REASONS = [
  { value: "ROUTINE_AUDIT", label: "Routine Internal / External HR Audit" },
  { value: "COMPLIANCE_FILING", label: "Ministry of Labour / Statutory Compliance Filing" },
  { value: "DOCUMENT_RENEWAL", label: "Document Renewal & Expiry Follow-up" },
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

function expiryPeriodToRange(
  bucket: ExpiryPeriodBucket,
  customFrom?: string,
  customTo?: string
): { expiry_date_from?: string; expiry_date_to?: string } {
  const today = new Date();
  switch (bucket) {
    case "expired": {
      const yesterday = addDays(today, -1);
      return { expiry_date_to: yyyy(yesterday) };
    }
    case "expiring_30":
      return { expiry_date_from: yyyy(today), expiry_date_to: yyyy(addDays(today, 30)) };
    case "expiring_60":
      return { expiry_date_from: yyyy(today), expiry_date_to: yyyy(addDays(today, 60)) };
    case "expiring_90":
      return { expiry_date_from: yyyy(today), expiry_date_to: yyyy(addDays(today, 90)) };
    case "custom":
      return {
        expiry_date_from: customFrom || undefined,
        expiry_date_to: customTo || undefined,
      };
    default:
      return {};
  }
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function docTypeLabel(docType: string): string {
  return ALL_DOCUMENT_TYPES.find((t) => t.cat === docType)?.name ?? docType.replace(/_/g, " ");
}

function isExpired(expiryDate?: string): boolean {
  if (!expiryDate) return false;
  const today = yyyy(new Date());
  return expiryDate < today;
}

export default function EmployeeDocumentBoard() {
  const { themeConfig } = useThemeConfig();
  const role = useUserRole();
  const searchParams = useSearchParams();
  const deepLinkExpiryFrom = searchParams.get("expiry_from") || "";
  const deepLinkExpiryTo = searchParams.get("expiry_to") || "";
  const canExport = hasPermission(role, "employee-documents:export");
  const canReport = hasPermission(role, "employee-documents:report");

  const [docType, setDocType] = useState("");
  const [expiryPeriod, setExpiryPeriod] = useState<ExpiryPeriodBucket>(
    deepLinkExpiryFrom || deepLinkExpiryTo ? "custom" : "ALL"
  );
  const [customExpiryFrom, setCustomExpiryFrom] = useState(deepLinkExpiryFrom);
  const [customExpiryTo, setCustomExpiryTo] = useState(deepLinkExpiryTo);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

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

  const expiryRange = useMemo(
    () => expiryPeriodToRange(expiryPeriod, customExpiryFrom, customExpiryTo),
    [expiryPeriod, customExpiryFrom, customExpiryTo]
  );

  const filterPayload = useMemo(
    () => ({
      search: search || undefined,
      doc_type: docType || undefined,
      ...expiryRange,
    }),
    [search, docType, expiryRange]
  );

  const boardQuery = useEmployeeDocumentBoardQuery({
    page,
    page_size: 50,
    ...filterPayload,
  });

  const exportMutation = useExportEmployeeDocumentBoardMutation();
  const reportMutation = useReportEmployeeDocumentBoardMutation();

  const items = boardQuery.data?.items ?? [];
  const meta = boardQuery.data?.meta;

  const expiryRangeSummary = useMemo(() => {
    const { expiry_date_from: from, expiry_date_to: to } = expiryRange;
    if (from && to) return `Expiry ${formatDateLabel(from)} – ${formatDateLabel(to)}`;
    if (from) return `Expiring from ${formatDateLabel(from)}`;
    if (to) return `Expired before ${formatDateLabel(to)}`;
    return null;
  }, [expiryRange]);

  const activeFiltersCount =
    (docType !== "" ? 1 : 0) + (expiryPeriod !== "ALL" ? 1 : 0);

  const handleFilterChange = (patch: Partial<DocumentFilterValues>) => {
    if ("docType" in patch) setDocType(patch.docType ?? "");
    if ("expiryPeriod" in patch) setExpiryPeriod(patch.expiryPeriod ?? "ALL");
    if ("customExpiryFrom" in patch) setCustomExpiryFrom(patch.customExpiryFrom ?? "");
    if ("customExpiryTo" in patch) setCustomExpiryTo(patch.customExpiryTo ?? "");
    setPage(1);
  };

  const handleResetFilters = () => {
    setDocType("");
    setExpiryPeriod("ALL");
    setCustomExpiryFrom("");
    setCustomExpiryTo("");
    setPage(1);
  };

  const handleExport = async () => {
    setExportError("");
    const reasonCode =
      exportReason === "OTHER"
        ? exportCustomReason.trim() || "OTHER"
        : exportReason;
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

  const expiringSoonCount = items.filter(
    (row) => row.expiry_date && !isExpired(row.expiry_date)
  ).length;
  const expiredCount = items.filter((row) => isExpired(row.expiry_date)).length;

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileText className={`w-5 h-5 ${themeConfig.textAccent}`} />
            Employee Document Board
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cross-employee expiry tracking — only documents with an expiry date appear here. Filter by type and expiry period, export or generate compliance reports.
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

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "On page", value: items.length, icon: FileText },
          { label: "Listed total", value: meta?.total ?? "—", icon: Filter },
          { label: "Expiring (page)", value: expiringSoonCount, icon: Calendar },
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
              placeholder="Search name, employee ID, doc no..."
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
            Failed to load documents. Check that the backend is running and migrations are up to date.
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/80 text-left text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">
                <th className="px-3 py-2.5 font-semibold">Employee</th>
                <th className="px-3 py-2.5 font-semibold">Document</th>
                <th className="px-3 py-2.5 font-semibold">Doc No</th>
                <th className="px-3 py-2.5 font-semibold">Issued</th>
                <th className="px-3 py-2.5 font-semibold">Expiry</th>
                <th className="px-3 py-2.5 font-semibold">Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {boardQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                    Loading documents...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                    No documents match the current filters.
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
                      {row.department?.name && (
                        <div className="text-[10px] text-slate-400">{row.department.name}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{row.doc_label}</div>
                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {docTypeLabel(row.doc_type)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">{row.doc_no || "—"}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">{row.issued_date || "—"}</td>
                    <td className="px-3 py-2.5">
                      {row.expiry_date ? (
                        <span
                          className={`font-mono ${
                            isExpired(row.expiry_date)
                              ? "text-rose-600 dark:text-rose-400 font-semibold"
                              : "text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {row.expiry_date}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {row.is_verified ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Yes</span>
                      ) : (
                        <span className="text-slate-400">No</span>
                      )}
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

      <DocumentFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        filters={{ docType, expiryPeriod, customExpiryFrom, customExpiryTo }}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {isExportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                Export Documents
              </h2>
              <button type="button" onClick={() => setIsExportOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Export uses the current filters ({meta?.total ?? 0} rows). A reason is required for audit.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Reason</label>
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
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Format</label>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as "xlsx" | "csv")}
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              >
                <option value="xlsx">Excel (.xlsx)</option>
                <option value="csv">CSV</option>
              </select>
            </div>
            {exportError && <p className="text-xs text-rose-600">{exportError}</p>}
            <div className="flex justify-end gap-2 pt-2">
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
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} disabled:opacity-50`}
              >
                {exportMutation.isPending ? "Exporting..." : "Export"}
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
        filename={`employee_documents_report_${new Date().toISOString().slice(0, 10)}.pdf`}
      />
    </div>
  );
}
