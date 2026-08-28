"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Award,
  Calendar,
  Download,
  FileSpreadsheet,
  Filter,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  useExportPositionCompensationBoardMutation,
  usePositionCompensationBoardQuery,
  useReportPositionCompensationBoardMutation,
} from "@/hooks/usePositionCompensationBoard";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { formatCurrency } from "@/lib/utils";
import { fetchGrades, fetchPositions, fetchSkills } from "@/lib/api/masterData";
import { workforceKeys } from "@/lib/api/queryKeys";
import PdfViewerModal from "@/components/ui/PdfViewerModal";
import { PositionCompensationBoardListItemDTO } from "@/lib/api/types";

type PeriodBucket = "current" | "this_month" | "last_month" | "last_15_days" | "all_history";

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  PROBATION: "Probation",
  SUSPENDED: "Suspended",
  TERMINATED: "Terminated",
};

const EXPORT_REASONS = [
  { value: "PAYROLL_PROCESSING", label: "Payroll Calculation & Bank Transfer" },
  { value: "MANAGEMENT_REPORTING", label: "Management Operational Reporting" },
  { value: "ROUTINE_AUDIT", label: "Routine Internal / External HR Audit" },
  { value: "OTHER", label: "Other / Custom Compliance Reason" },
];

function periodToRange(bucket: PeriodBucket): {
  effective_date_from?: string;
  effective_date_to?: string;
  current_only?: boolean;
} {
  const today = new Date();
  const yyyy = (d: Date) => d.toISOString().slice(0, 10);
  switch (bucket) {
    case "this_month":
      return {
        effective_date_from: yyyy(new Date(today.getFullYear(), today.getMonth(), 1)),
        effective_date_to: yyyy(today),
        current_only: false,
      };
    case "last_month": {
      const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const to = new Date(today.getFullYear(), today.getMonth(), 0);
      return { effective_date_from: yyyy(from), effective_date_to: yyyy(to), current_only: false };
    }
    case "last_15_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 14);
      return { effective_date_from: yyyy(from), effective_date_to: yyyy(today), current_only: false };
    }
    case "all_history":
      return { current_only: false };
    default:
      return { current_only: true };
  }
}

export default function PositionCompensationBoard() {
  const { themeConfig } = useThemeConfig();

  const [positionFilter, setPositionFilter] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [skillFilter, setSkillFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState<PeriodBucket>("current");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportReason, setExportReason] = useState("PAYROLL_PROCESSING");
  const [exportCustomReason, setExportCustomReason] = useState("");
  const [exportFormat, setExportFormat] = useState<"xlsx" | "csv">("xlsx");
  const [exportError, setExportError] = useState("");

  const [pdfModal, setPdfModal] = useState({
    isOpen: false,
    url: null as string | null,
    isLoading: false,
    errorMessage: null as string | null,
  });

  const periodRange = useMemo(() => periodToRange(periodFilter), [periodFilter]);

  const filterPayload = useMemo(
    () => ({
      page,
      page_size: 50,
      search: search || undefined,
      position_id: positionFilter || undefined,
      grade_id: gradeFilter || undefined,
      skill_id: skillFilter || undefined,
      ...periodRange,
    }),
    [page, search, positionFilter, gradeFilter, skillFilter, periodRange]
  );

  const boardQuery = usePositionCompensationBoardQuery(filterPayload);
  const exportMutation = useExportPositionCompensationBoardMutation();
  const reportMutation = useReportPositionCompensationBoardMutation();

  const positionsQuery = useQuery({
    queryKey: [...workforceKeys.all, "master", "positions"],
    queryFn: fetchPositions,
    staleTime: 5 * 60 * 1000,
  });
  const gradesQuery = useQuery({
    queryKey: workforceKeys.grades(),
    queryFn: fetchGrades,
    staleTime: 5 * 60 * 1000,
  });
  const skillsQuery = useQuery({
    queryKey: [...workforceKeys.all, "master", "skills"],
    queryFn: fetchSkills,
    staleTime: 5 * 60 * 1000,
  });

  const items = boardQuery.data?.items ?? [];
  const meta = boardQuery.data?.meta;

  const toggleSelect = (employeeId: string) => {
    setSelectedIds((prev) =>
      prev.includes(employeeId) ? prev.filter((id) => id !== employeeId) : [...prev, employeeId]
    );
  };

  const toggleSelectAll = () => {
    const pageIds = items.map((row) => row.employee_id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const buildActionPayload = () => ({
    employee_ids: selectedIds.length > 0 ? selectedIds : undefined,
    position_id: positionFilter || undefined,
    grade_id: gradeFilter || undefined,
    skill_id: skillFilter || undefined,
    ...periodRange,
  });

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
        ...buildActionPayload(),
      });
      if (res.url) {
        const link = document.createElement("a");
        link.href = res.url;
        link.setAttribute(
          "download",
          `position_compensation_${new Date().toISOString().slice(0, 10)}.${exportFormat}`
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
      const res = await reportMutation.mutateAsync(buildActionPayload());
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

  const currentCount = useMemo(() => items.filter((row) => row.is_current).length, [items]);

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Award className={`w-5 h-5 ${themeConfig.textAccent}`} />
            Position &amp; Compensation Board
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cross-employee position, grade, wage, and bonus overview with period and master-data filters.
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
          <button
            type="button"
            onClick={handleReport}
            disabled={reportMutation.isPending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Rows (page)", value: items.length, icon: Filter },
          { label: "Current assignments", value: currentCount, icon: Sparkles },
          { label: "Listed total", value: meta?.total ?? "—", icon: Award },
          { label: "Selected", value: selectedIds.length, icon: Calendar },
        ].map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 font-semibold">
                {label}
              </span>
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
            value={periodFilter}
            onChange={(e) => {
              setPeriodFilter(e.target.value as PeriodBucket);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
          >
            <option value="current">Current assignments</option>
            <option value="this_month">Effective this month</option>
            <option value="last_month">Effective last month</option>
            <option value="last_15_days">Effective last 15 days</option>
            <option value="all_history">All history</option>
          </select>

          <select
            value={positionFilter}
            onChange={(e) => {
              setPositionFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 min-w-[140px]"
          >
            <option value="">All positions</option>
            {(positionsQuery.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={gradeFilter}
            onChange={(e) => {
              setGradeFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 min-w-[120px]"
          >
            <option value="">All grades</option>
            {(gradesQuery.data ?? []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <select
            value={skillFilter}
            onChange={(e) => {
              setSkillFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 min-w-[120px]"
          >
            <option value="">All skills</option>
            {(skillsQuery.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {boardQuery.isError && (
          <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            Failed to load position &amp; compensation data. Check that the backend is running and migrations are up to date.
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/80 text-left text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">
                <th className="px-3 py-2.5 font-semibold w-8">
                  <input
                    type="checkbox"
                    checked={items.length > 0 && items.every((row) => selectedIds.includes(row.employee_id))}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300 dark:border-slate-600"
                  />
                </th>
                <th className="px-3 py-2.5 font-semibold">Employee</th>
                <th className="px-3 py-2.5 font-semibold">Department</th>
                <th className="px-3 py-2.5 font-semibold">Position</th>
                <th className="px-3 py-2.5 font-semibold">Grade</th>
                <th className="px-3 py-2.5 font-semibold">Skill</th>
                <th className="px-3 py-2.5 font-semibold">Effective</th>
                <th className="px-3 py-2.5 font-semibold">Basic Wage</th>
                <th className="px-3 py-2.5 font-semibold">Bonuses</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {boardQuery.isLoading ? (
                <tr>
                  <td colSpan={10} className="px-3 py-8 text-center text-slate-500">
                    Loading position &amp; compensation records...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-3 py-8 text-center text-slate-500">
                    No records match the current filters.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <BoardRow
                    key={row.id}
                    row={row}
                    selected={selectedIds.includes(row.employee_id)}
                    onToggle={() => toggleSelect(row.employee_id)}
                  />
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
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Export Board</h3>
                  <p className="text-[11px] text-slate-500">
                    {selectedIds.length > 0
                      ? `${selectedIds.length} selected employee(s)`
                      : "Current filter results"}
                  </p>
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
        onClose={() => setPdfModal((prev) => ({ ...prev, isOpen: false }))}
        url={pdfModal.url}
        title="Position & Compensation Report"
        subtitle={
          selectedIds.length > 0
            ? `Filtered report for ${selectedIds.length} selected employee(s)`
            : "Report for current board filters"
        }
        filename="position_compensation_report.pdf"
        isLoading={pdfModal.isLoading}
        errorMessage={pdfModal.errorMessage}
      />
    </div>
  );
}

function BoardRow({
  row,
  selected,
  onToggle,
}: {
  row: PositionCompensationBoardListItemDTO;
  selected: boolean;
  onToggle: () => void;
}) {
  const currency = row.currency || "USD";
  return (
    <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
      <td className="px-3 py-2.5">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          className="rounded border-slate-300 dark:border-slate-600"
        />
      </td>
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
        {row.plant?.name ? <div className="text-[10px] text-slate-400">{row.plant.name}</div> : null}
      </td>
      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200">{row.position?.name ?? "—"}</td>
      <td className="px-3 py-2.5">
        {row.grade?.name ? (
          <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            {row.grade.name}
          </span>
        ) : (
          "—"
        )}
      </td>
      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{row.skill?.name ?? "—"}</td>
      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 font-mono">
        {row.valid_from}
        {row.is_current ? (
          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">Current</div>
        ) : row.valid_to ? (
          <div className="text-[10px] text-slate-400">→ {row.valid_to}</div>
        ) : null}
      </td>
      <td className="px-3 py-2.5 font-mono text-slate-800 dark:text-slate-100">
        {formatCurrency(row.basic_wage_monthly, currency)}
      </td>
      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
        <div className="font-mono text-[10px]">Pos: {formatCurrency(row.position_bonus ?? 0, currency)}</div>
        <div className="font-mono text-[10px]">Skill: {formatCurrency(row.skill_bonus ?? 0, currency)}</div>
      </td>
      <td className="px-3 py-2.5">
        <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
          {STATUS_LABELS[row.employee_status] ?? row.employee_status}
        </span>
      </td>
    </tr>
  );
}
