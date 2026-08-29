"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  GraduationCap,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Trash2,
  UserX,
  Users,
  X,
} from "lucide-react";
import { useTrainingProgrammesQuery, useDeleteTrainingSessionMutation, usePrintTrainingSessionsMutation, useReportTrainingMutation, useTrainingSessionsQuery, useTrainingStatsQuery } from "@/hooks/useTraining";
import { useConfirm } from "@/hooks/useConfirmDialog";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { fetchPositions } from "@/lib/api/masterData";
import { fetchTrainingSessions } from "@/lib/api/training";
import { workforceKeys } from "@/lib/api/queryKeys";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { formatLabel } from "@/lib/formatters";
import TrainingFilterModal, {
  type PeriodBucket,
  type TrainingFilterValues,
} from "./TrainingFilterModal";
import TrainingProgrammeSettingsModal from "./TrainingProgrammeSettingsModal";
import TrainingSessionEditModal from "./TrainingSessionEditModal";
import TrainingSessionAttendanceModal from "./TrainingSessionAttendanceModal";
import TrainingSessionWizard from "./TrainingSessionWizard";
import { TrainingSessionListItemDTO } from "@/lib/api/types";
import PdfViewerModal from "@/components/ui/PdfViewerModal";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import type { LucideIcon } from "lucide-react";

type StatAccent = "slate" | "blue" | "violet" | "rose";

interface TrainingStatCardConfig {
  label: string;
  value: string | number;
  icon: LucideIcon;
  accent: StatAccent;
  clickable?: boolean;
  href?: string;
}

const STAT_ACCENT_STYLES: Record<
  StatAccent,
  { icon: string; label: string; border: string; bg: string; hoverBg: string }
> = {
  slate: {
    icon: "text-slate-500 dark:text-slate-400",
    label: "text-slate-500 dark:text-slate-400",
    border: "border-slate-200 dark:border-slate-800",
    bg: "bg-white dark:bg-slate-900/60",
    hoverBg: "",
  },
  blue: {
    icon: "text-blue-500 dark:text-blue-400",
    label: "text-blue-600 dark:text-blue-400",
    border: "border-slate-200 dark:border-slate-800",
    bg: "bg-white dark:bg-slate-900/60",
    hoverBg: "",
  },
  violet: {
    icon: "text-violet-500 dark:text-violet-400",
    label: "text-violet-600 dark:text-violet-400",
    border: "border-slate-200 dark:border-slate-800",
    bg: "bg-white dark:bg-slate-900/60",
    hoverBg: "",
  },
  rose: {
    icon: "text-rose-600 dark:text-rose-400",
    label: "text-rose-700 dark:text-rose-300",
    border: "border-rose-200 dark:border-rose-800",
    bg: "bg-rose-500/10 dark:bg-rose-950/40",
    hoverBg: "hover:bg-rose-500/15 dark:hover:bg-rose-950/60",
  },
};

function yyyy(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function sessionPeriodToRange(
  bucket: PeriodBucket,
  customFrom?: string,
  customTo?: string
): { session_date_from?: string; session_date_to?: string } {
  const today = new Date();
  switch (bucket) {
    case "this_month":
      return {
        session_date_from: yyyy(new Date(today.getFullYear(), today.getMonth(), 1)),
        session_date_to: yyyy(today),
      };
    case "last_month": {
      const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const to = new Date(today.getFullYear(), today.getMonth(), 0);
      return { session_date_from: yyyy(from), session_date_to: yyyy(to) };
    }
    case "last_15_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 14);
      return { session_date_from: yyyy(from), session_date_to: yyyy(today) };
    }
    case "custom":
      return {
        session_date_from: customFrom || undefined,
        session_date_to: customTo || undefined,
      };
    default:
      return {};
  }
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function openSessionFromDeepLink(
  session: TrainingSessionListItemDTO,
  setEditingSession: (s: TrainingSessionListItemDTO | null) => void,
  setAttendanceSession: (s: TrainingSessionListItemDTO | null) => void
) {
  if (session.status === "SCHEDULED") {
    setEditingSession(session);
  } else if (session.status === "COMPLETED") {
    setAttendanceSession(session);
  }
}

export default function TrainingBoard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deepLinkProgrammeId = searchParams.get("programmeId");
  const deepLinkSessionId = searchParams.get("sessionId");
  const { themeConfig } = useThemeConfig();
  const role = useUserRole();
  const trainingWizardOpen = useWorkforceStore((s) => s.trainingWizardOpen);
  const trainingWizardPresetEmployeeIds = useWorkforceStore((s) => s.trainingWizardPresetEmployeeIds);
  const clearTrainingWizardIntent = useWorkforceStore((s) => s.clearTrainingWizardIntent);
  const canReport = hasPermission(role, "training:report");
  const confirm = useConfirm();
  const deleteSession = useDeleteTrainingSessionMutation();
  const printSessions = usePrintTrainingSessionsMutation();
  const reportMutation = useReportTrainingMutation();
  const { data: stats } = useTrainingStatsQuery();

  useEffect(() => {
    if (trainingWizardOpen && trainingWizardPresetEmployeeIds.length > 0) {
      setWizardPresetEmployeeIds(trainingWizardPresetEmployeeIds);
      setIsWizardOpen(true);
      clearTrainingWizardIntent();
    }
  }, [trainingWizardOpen, trainingWizardPresetEmployeeIds, clearTrainingWizardIntent]);

  const statCards = useMemo<TrainingStatCardConfig[]>(
    () => [
      {
        label: "Total Training",
        value: stats?.total_sessions ?? "—",
        icon: GraduationCap,
        accent: "slate",
      },
      {
        label: "Scheduled",
        value: stats?.scheduled_sessions ?? "—",
        icon: CalendarClock,
        accent: "blue",
      },
      {
        label: "Programme",
        value: stats?.programme_count ?? "—",
        icon: BookOpen,
        accent: "violet",
      },
      {
        label: "Never Trained",
        value: stats?.never_trained_employees ?? "—",
        icon: UserX,
        accent: "rose",
        clickable: true,
        href: "/workforce/training/never-trained",
      },
    ],
    [stats]
  );

  const [programmeId, setProgrammeId] = useState("");
  const [positionId, setPositionId] = useState("");
  const [periodFilter, setPeriodFilter] = useState<PeriodBucket>("ALL");
  const [customDateFrom, setCustomDateFrom] = useState("");
  const [customDateTo, setCustomDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardPresetEmployeeIds, setWizardPresetEmployeeIds] = useState<string[]>([]);
  const [isProgrammeSettingsOpen, setIsProgrammeSettingsOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<TrainingSessionListItemDTO | null>(null);
  const [attendanceSession, setAttendanceSession] = useState<TrainingSessionListItemDTO | null>(null);
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [pdfModalState, setPdfModalState] = useState<{
    isOpen: boolean;
    url: string | null;
    title: string;
    subtitle: string;
    filename: string;
    isLoading: boolean;
    errorMessage?: string | null;
  }>({
    isOpen: false,
    url: null,
    title: "Training Schedule",
    subtitle: "",
    filename: "training_schedule.pdf",
    isLoading: false,
  });

  const programmesQuery = useTrainingProgrammesQuery();

  const deepLinkSessionQuery = useQuery({
    queryKey: [...workforceKeys.all, "training", "session-lookup", deepLinkSessionId],
    queryFn: async () => {
      if (!deepLinkSessionId) return null;
      let page = 1;
      while (page <= 20) {
        const result = await fetchTrainingSessions({ page, page_size: 200 });
        const found = result.items.find((session) => session.id === deepLinkSessionId);
        if (found) return found;
        if (!result.meta || page >= result.meta.total_pages) return null;
        page += 1;
      }
      return null;
    },
    enabled: Boolean(deepLinkSessionId),
    staleTime: 0,
  });

  // Deep-link from global search (?programmeId= / ?sessionId=)
  useEffect(() => {
    if (deepLinkProgrammeId) {
      setProgrammeId(deepLinkProgrammeId);
      setPage(1);
    }
  }, [deepLinkProgrammeId]);

  useEffect(() => {
    const session = deepLinkSessionQuery.data;
    if (!session) return;
    if (session.programme?.id) {
      setProgrammeId(session.programme.id);
      setPage(1);
    }
    openSessionFromDeepLink(session, setEditingSession, setAttendanceSession);
  }, [deepLinkSessionQuery.data]);

  const positionsQuery = useQuery({
    queryKey: [...workforceKeys.all, "master", "positions"],
    queryFn: fetchPositions,
    staleTime: 5 * 60 * 1000,
  });

  const periodRange = useMemo(
    () => sessionPeriodToRange(periodFilter, customDateFrom, customDateTo),
    [periodFilter, customDateFrom, customDateTo]
  );

  const filterPayload = useMemo(
    () => ({
      programme_id: programmeId || undefined,
      position_id: positionId || undefined,
      ...periodRange,
    }),
    [programmeId, positionId, periodRange]
  );

  const boardQuery = useTrainingSessionsQuery({ page, page_size: 50, ...filterPayload });

  const items = boardQuery.data?.items ?? [];
  const meta = boardQuery.data?.meta;

  const dateRangeSummary = useMemo(() => {
    const { session_date_from: from, session_date_to: to } = periodRange;
    if (from && to) return `${formatDateLabel(from)} – ${formatDateLabel(to)}`;
    if (from) return `From ${formatDateLabel(from)}`;
    if (to) return `Until ${formatDateLabel(to)}`;
    return null;
  }, [periodRange]);

  const activeFiltersCount =
    (programmeId !== "" ? 1 : 0) + (positionId !== "" ? 1 : 0) + (periodFilter !== "ALL" ? 1 : 0);

  const handleFilterChange = (patch: Partial<TrainingFilterValues>) => {
    if ("programmeId" in patch) setProgrammeId(patch.programmeId ?? "");
    if ("positionId" in patch) setPositionId(patch.positionId ?? "");
    if ("periodFilter" in patch) setPeriodFilter(patch.periodFilter ?? "ALL");
    if ("customDateFrom" in patch) setCustomDateFrom(patch.customDateFrom ?? "");
    if ("customDateTo" in patch) setCustomDateTo(patch.customDateTo ?? "");
    setPage(1);
  };

  const handleResetFilters = () => {
    setProgrammeId("");
    setPositionId("");
    setPeriodFilter("ALL");
    setCustomDateFrom("");
    setCustomDateTo("");
    setPage(1);
  };

  const selectedProgrammeName = programmesQuery.data?.find((p) => p.id === programmeId)?.name;
  const selectedPositionName = positionsQuery.data?.find((p) => p.id === positionId)?.name;

  const handleCancelSession = async (item: TrainingSessionListItemDTO) => {
    const ok = await confirm({
      title: "Cancel Training Session",
      message: `Cancel the session for "${item.programme?.name ?? "this programme"}" on ${formatDateLabel(item.session_date)}? Enrolled participants will be marked as cancelled. This cannot be undone.`,
      confirmLabel: "Cancel session",
      danger: true,
    });
    if (!ok) return;
    deleteSession.mutate(item.id);
  };

  const canManageSession = (status: string) => status === "SCHEDULED";

  const handleSelectAll = (checked: boolean) => {
    setSelectedSessionIds(checked ? items.map((item) => item.id) : []);
  };

  const handleToggleSession = (sessionId: string, checked: boolean) => {
    setSelectedSessionIds((prev) =>
      checked ? [...prev, sessionId] : prev.filter((id) => id !== sessionId)
    );
  };

  const handlePrintSessions = async () => {
    if (selectedSessionIds.length === 0) return;

    setPdfModalState({
      isOpen: true,
      url: null,
      title: "Schedule Report",
      subtitle: `${selectedSessionIds.length} selected session${selectedSessionIds.length === 1 ? "" : "s"}`,
      filename: "schedule_report.pdf",
      isLoading: true,
      errorMessage: null,
    });

    try {
      const result = await printSessions.mutateAsync(selectedSessionIds);
      setPdfModalState((prev) => ({
        ...prev,
        url: result.url,
        isLoading: false,
      }));
    } catch (err) {
      setPdfModalState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Failed to generate schedule report.",
      }));
    }
  };

  const handleReport = async () => {
    if (selectedSessionIds.length === 0) return;

    setPdfModalState({
      isOpen: true,
      url: null,
      title: "Training Report",
      subtitle: `${selectedSessionIds.length} selected session${selectedSessionIds.length === 1 ? "" : "s"}`,
      filename: "training_report.pdf",
      isLoading: true,
      errorMessage: null,
    });

    try {
      const result = await reportMutation.mutateAsync(selectedSessionIds);
      setPdfModalState((prev) => ({
        ...prev,
        url: result.url,
        isLoading: false,
      }));
    } catch (err) {
      setPdfModalState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Failed to generate training report.",
      }));
    }
  };

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <GraduationCap className={`w-5 h-5 ${themeConfig.textAccent}`} />
            Training Management
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Schedule training sessions and enroll employees by department, line, and position.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => setIsProgrammeSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            Programmes
          </button>
          <button
            type="button"
            onClick={() => setIsWizardOpen(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} shadow-xs`}
          >
            <Plus className="w-3.5 h-3.5" />
            Add new
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {statCards.map(({ label, value, icon: Icon, accent, clickable, href }) => {
          const styles = STAT_ACCENT_STYLES[accent];
          const className = [
            "rounded-xl border p-3 shadow-xs text-left transition-colors",
            styles.border,
            styles.bg,
            clickable ? `cursor-pointer ${styles.hoverBg}` : "",
          ]
            .filter(Boolean)
            .join(" ");

          const content = (
            <>
              <div className="flex items-center justify-between">
                <span className={`text-[10px] uppercase tracking-wide font-semibold ${styles.label}`}>
                  {label}
                </span>
                <Icon className={`w-3.5 h-3.5 ${styles.icon}`} />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">{value}</p>
            </>
          );

          if (clickable && href) {
            return (
              <button
                key={label}
                type="button"
                onClick={() => router.push(href)}
                className={className}
                aria-label={`${label}: ${value}. View employee list.`}
              >
                {content}
              </button>
            );
          }

          return (
            <div key={label} className={className}>
              {content}
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsFilterModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
            {activeFiltersCount > 0 && (
              <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${themeConfig.bgButton} text-white`}>
                {activeFiltersCount}
              </span>
            )}
          </button>
          <div className="flex flex-wrap items-center gap-2">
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
              onClick={handlePrintSessions}
              disabled={selectedSessionIds.length === 0 || printSessions.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Printer className="w-3.5 h-3.5" />
              Schedule Report ({selectedSessionIds.length})
            </button>
            {canReport && (
              <button
                type="button"
                onClick={handleReport}
                disabled={selectedSessionIds.length === 0 || reportMutation.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Printer className="w-3.5 h-3.5" />
                Training Report ({selectedSessionIds.length})
              </button>
            )}
          </div>
        </div>

        {(activeFiltersCount > 0 || dateRangeSummary) && (
          <div className="flex flex-wrap items-center gap-2">
            {selectedProgrammeName && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Programme: {selectedProgrammeName}
                <button type="button" onClick={() => setProgrammeId("")} aria-label="Clear programme filter">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {selectedPositionName && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Position: {selectedPositionName}
                <button type="button" onClick={() => setPositionId("")} aria-label="Clear position filter">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {dateRangeSummary && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Period: {dateRangeSummary}
              </span>
            )}
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-[10px] font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 underline"
              >
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {boardQuery.isError && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <p className="text-xs text-red-700 dark:text-red-300">
            {boardQuery.error instanceof Error ? boardQuery.error.message : "Failed to load training sessions."}
          </p>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={items.length > 0 && selectedSessionIds.length === items.length}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                    aria-label="Select all sessions on this page"
                  />
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Programme
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Location
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Trainer
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Participants
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {boardQuery.isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    Loading sessions...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    No training sessions found. Click &quot;Add new&quot; to schedule one.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedSessionIds.includes(item.id)}
                        onChange={(e) => handleToggleSession(item.id, e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                        aria-label={`Select session on ${formatDateLabel(item.session_date)}`}
                      />
                    </td>
                    <td className="px-4 py-3 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatDateLabel(item.session_date)}
                    </td>
                    <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                      {item.programme?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{item.location || "—"}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{item.trainer || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {formatLabel(item.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {item.participant_count}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {(item.status === "SCHEDULED" || item.status === "COMPLETED") && (
                        <button
                          type="button"
                          onClick={() => setAttendanceSession(item)}
                          className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                          title={
                            item.status === "COMPLETED"
                              ? "View attendance"
                              : "Review attendance"
                          }
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canManageSession(item.status) ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingSession(item)}
                            className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                            title="Edit session"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelSession(item)}
                            disabled={deleteSession.isPending}
                            className="p-1 text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                            title="Cancel session"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : item.status !== "COMPLETED" ? (
                        <span className="text-[10px] text-slate-400">—</span>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.total_pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Page {meta.page} of {meta.total_pages}
            </span>
            <button
              type="button"
              disabled={page >= meta.total_pages}
              onClick={() => setPage((p) => p + 1)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>

      <TrainingFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        filters={{
          programmeId,
          positionId,
          periodFilter,
          customDateFrom,
          customDateTo,
        }}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
        programmes={programmesQuery.data ?? []}
        programmesLoading={programmesQuery.isLoading}
        positions={positionsQuery.data ?? []}
        positionsLoading={positionsQuery.isLoading}
      />

      <TrainingSessionWizard
        isOpen={isWizardOpen}
        onClose={() => {
          setIsWizardOpen(false);
          setWizardPresetEmployeeIds([]);
        }}
        presetEmployeeIds={wizardPresetEmployeeIds}
      />

      <TrainingSessionEditModal session={editingSession} onClose={() => setEditingSession(null)} />

      <TrainingSessionAttendanceModal
        key={attendanceSession?.id ?? "closed"}
        session={attendanceSession}
        onClose={() => setAttendanceSession(null)}
      />

      <TrainingProgrammeSettingsModal
        isOpen={isProgrammeSettingsOpen}
        onClose={() => setIsProgrammeSettingsOpen(false)}
      />

      <PdfViewerModal
        isOpen={pdfModalState.isOpen}
        onClose={() => setPdfModalState((prev) => ({ ...prev, isOpen: false }))}
        url={pdfModalState.url}
        title={pdfModalState.title}
        subtitle={pdfModalState.subtitle}
        filename={pdfModalState.filename}
        isLoading={pdfModalState.isLoading}
        errorMessage={pdfModalState.errorMessage}
      />
    </div>
  );
}
