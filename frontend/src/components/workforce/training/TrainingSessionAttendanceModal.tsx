"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Save,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import {
  useCompleteTrainingSessionMutation,
  useTrainingParticipantsQuery,
  useUpdateTrainingParticipantsMutation,
} from "@/hooks/useTraining";
import { TrainingParticipantDTO, TrainingSessionListItemDTO } from "@/lib/api/types";
import { formatLabel } from "@/lib/formatters";

interface Props {
  session: TrainingSessionListItemDTO | null;
  onClose: () => void;
}

type AttendanceStatus = "ENROLLED" | "COMPLETED" | "ABSENT";

const ATTENDANCE_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: "ENROLLED", label: "Pending review" },
  { value: "COMPLETED", label: "Attended" },
  { value: "ABSENT", label: "Absent" },
];

function formatDateLabel(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function effectiveStatus(
  participant: TrainingParticipantDTO,
  overrides: Record<string, AttendanceStatus>
): AttendanceStatus {
  return overrides[participant.employee_id] ?? (participant.status as AttendanceStatus);
}

export default function TrainingSessionAttendanceModal({ session, onClose }: Props) {
  const { themeConfig } = useThemeConfig();
  useScrollLock(Boolean(session));

  const [search, setSearch] = useState("");
  const [statusOverrides, setStatusOverrides] = useState<Record<string, AttendanceStatus>>({});
  const [submitError, setSubmitError] = useState("");

  const sessionId = session?.id ?? null;
  const isReadOnly = session?.status === "COMPLETED" || session?.status === "CANCELLED";

  const participantsQuery = useTrainingParticipantsQuery(
    sessionId,
    { page: 1, page_size: 200, search: search || undefined },
    Boolean(session)
  );

  const updateParticipants = useUpdateTrainingParticipantsMutation(sessionId ?? "");
  const completeSession = useCompleteTrainingSessionMutation();

  const participants = participantsQuery.data?.items ?? [];

  const rows = useMemo(
    () =>
      participants.map((p) => ({
        participant: p,
        status: effectiveStatus(p, statusOverrides),
      })),
    [participants, statusOverrides]
  );

  const unreviewedCount = rows.filter(({ status }) => status === "ENROLLED").length;
  const hasPendingChanges = rows.some(
    ({ participant, status }) => status !== participant.status
  );

  const handleStatusChange = (employeeId: string, status: AttendanceStatus) => {
    if (isReadOnly) return;
    setStatusOverrides((prev) => ({ ...prev, [employeeId]: status }));
  };

  const handleMarkAllAttended = () => {
    if (isReadOnly || participants.length === 0) return;
    setStatusOverrides((prev) => {
      const next = { ...prev };
      for (const p of participants) {
        next[p.employee_id] = "COMPLETED";
      }
      return next;
    });
  };

  const handleSaveAttendance = async () => {
    if (!sessionId || isReadOnly) return;
    setSubmitError("");

    const changed = rows.filter(({ participant, status }) => status !== participant.status);
    if (changed.length === 0) return;

    try {
      await updateParticipants.mutateAsync({
        participants: changed.map(({ participant, status }) => ({
          employee_id: participant.employee_id,
          status,
        })),
      });
      setStatusOverrides({});
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to save attendance.");
    }
  };

  const handleComplete = async () => {
    if (!sessionId || isReadOnly) return;
    setSubmitError("");

    try {
      if (hasPendingChanges) {
        await updateParticipants.mutateAsync({
          participants: rows.map(({ participant, status }) => ({
            employee_id: participant.employee_id,
            status,
          })),
        });
        setStatusOverrides({});
      }
      await completeSession.mutateAsync(sessionId);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to complete training session.");
    }
  };

  const handleClose = () => {
    setSearch("");
    setStatusOverrides({});
    setSubmitError("");
    onClose();
  };

  if (!session) return null;

  const isBusy = updateParticipants.isPending || completeSession.isPending;
  const canComplete =
    !isReadOnly && participants.length > 0 && unreviewedCount === 0 && !isBusy;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-[95vw] sm:w-[720px] max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardCheck className={`w-4 h-4 shrink-0 ${themeConfig.textAccent}`} />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {isReadOnly ? "Training Attendance" : "Review Trainee Attendance"}
              </h2>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {session.programme?.name ?? "Session"} · {formatDateLabel(session.session_date)} ·{" "}
                {formatLabel(session.status)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {submitError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <p className="text-xs text-red-700 dark:text-red-300">{submitError}</p>
            </div>
          )}

          {!isReadOnly && unreviewedCount > 0 && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">
              {unreviewedCount} trainee{unreviewedCount === 1 ? "" : "s"} still pending review. Mark
              each as attended or absent before completing the session.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search trainees..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            {!isReadOnly && participants.length > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAttended}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                <UserCheck className="w-3.5 h-3.5" />
                Mark all attended
              </button>
            )}
          </div>

          {participantsQuery.isLoading ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Loading trainees...
            </div>
          ) : participantsQuery.isError ? (
            <div className="py-10 text-center text-xs text-red-600 dark:text-red-400">
              {participantsQuery.error instanceof Error
                ? participantsQuery.error.message
                : "Failed to load trainees."}
            </div>
          ) : participants.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No enrolled trainees for this session.
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Employee
                    </th>
                    <th className="px-3 py-2.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Department / Line
                    </th>
                    <th className="px-3 py-2.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-40">
                      Attendance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map(({ participant, status }) => (
                    <tr key={participant.employee_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {participant.full_name}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          {participant.emp_code}
                          {participant.position?.name ? ` · ${participant.position.name}` : ""}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                        {[participant.department?.name, participant.line?.name].filter(Boolean).join(" / ") ||
                          "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        {isReadOnly ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {formatLabel(status)}
                          </span>
                        ) : (
                          <select
                            value={status}
                            onChange={(e) =>
                              handleStatusChange(
                                participant.employee_id,
                                e.target.value as AttendanceStatus
                              )
                            }
                            disabled={isBusy}
                            className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-slate-900 dark:text-slate-100 disabled:opacity-50"
                          >
                            {ATTENDANCE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Close
          </button>

          {!isReadOnly && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveAttendance}
                disabled={!hasPendingChanges || isBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {updateParticipants.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save attendance
              </button>
              <button
                type="button"
                onClick={handleComplete}
                disabled={!canComplete}
                title={
                  unreviewedCount > 0
                    ? `${unreviewedCount} trainee(s) still pending review`
                    : participants.length === 0
                      ? "Add trainees before completing"
                      : undefined
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} shadow-xs disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {completeSession.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                Complete training
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
