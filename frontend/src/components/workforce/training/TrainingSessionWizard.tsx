"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { flattenDepartmentTree, useDepartmentTreeQuery } from "@/hooks/useOrgStructure";
import {
  useAddTrainingParticipantsMutation,
  useCreateTrainingSessionMutation,
  useUpdateTrainingSessionMutation,
  useTrainingEligibleEmployeesQuery,
  useTrainingProgrammesQuery,
} from "@/hooks/useTraining";
import { fetchProductionLines } from "@/lib/api/lines";
import { fetchPositions } from "@/lib/api/masterData";
import { workforceKeys } from "@/lib/api/queryKeys";
import DateInput from "@/components/ui/DateInput";

interface TrainingSessionWizardProps {
  isOpen: boolean;
  onClose: () => void;
  presetEmployeeIds?: string[];
}

const selectClass =
  "w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none";

export default function TrainingSessionWizard({
  isOpen,
  onClose,
  presetEmployeeIds = [],
}: TrainingSessionWizardProps) {
  const { themeConfig } = useThemeConfig();
  useScrollLock(isOpen);

  const [step, setStep] = useState(1);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState("");

  const [programmeId, setProgrammeId] = useState("");
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [trainer, setTrainer] = useState("");
  const [description, setDescription] = useState("");

  const [departmentId, setDepartmentId] = useState("");
  const [lineId, setLineId] = useState("");
  const [positionId, setPositionId] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const programmesQuery = useTrainingProgrammesQuery();
  const createSession = useCreateTrainingSessionMutation();
  const updateSession = useUpdateTrainingSessionMutation();
  const addParticipants = useAddTrainingParticipantsMutation(sessionId ?? "");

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

  const eligibleQuery = useTrainingEligibleEmployeesQuery(
    sessionId,
    {
      page: 1,
      page_size: 200,
      search: employeeSearch || undefined,
      department_id: departmentId || undefined,
      line_id: lineId || undefined,
      position_id: positionId || undefined,
    },
    step === 2
  );

  const eligibleItems = eligibleQuery.data?.items ?? [];

  useEffect(() => {
    if (step === 2 && presetEmployeeIds.length > 0) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of presetEmployeeIds) next.add(id);
        return next;
      });
    }
  }, [step, presetEmployeeIds]);

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setSessionId(null);
      setSubmitError("");
      setProgrammeId("");
      setSessionDate(new Date().toISOString().slice(0, 10));
      setLocation("");
      setTrainer("");
      setDescription("");
      setDepartmentId("");
      setLineId("");
      setPositionId("");
      setEmployeeSearch("");
      setSelectedIds(new Set());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const canAdvanceStep1 = Boolean(programmeId && sessionDate);
  const canFinish = selectedIds.size > 0;

  const handleClose = () => {
    onClose();
  };

  const handleAdvanceToStep2 = async () => {
    setSubmitError("");
    if (sessionId) {
      try {
        await updateSession.mutateAsync({
          id: sessionId,
          data: {
            session_date: sessionDate,
            location: location.trim(),
            trainer: trainer.trim(),
            description: description.trim(),
          },
        });
        setStep(2);
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : "Failed to update session.");
      }
      return;
    }
    try {
      const session = await createSession.mutateAsync({
        programme_id: programmeId,
        session_date: sessionDate,
        location: location.trim() || undefined,
        trainer: trainer.trim() || undefined,
        description: description.trim() || undefined,
      });
      setSessionId(session.id);
      setStep(2);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to create session.");
    }
  };

  const handleFinish = async () => {
    if (!sessionId) return;
    setSubmitError("");
    try {
      await addParticipants.mutateAsync({ employee_ids: Array.from(selectedIds) });
      handleClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to enroll participants.");
    }
  };

  const toggleEmployee = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const emp of eligibleItems) next.add(emp.id);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-[95vw] sm:w-[720px] max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 shrink-0">
          <div className="flex items-center gap-2">
            <GraduationCap className={`w-4 h-4 ${themeConfig.textAccent}`} />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">New Training Session</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className={step === 1 ? themeConfig.textAccent : "text-slate-400"}>1. Session details</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className={step === 2 ? themeConfig.textAccent : "text-slate-400"}>2. Enroll employees</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {submitError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {submitError}
            </div>
          )}

          {step === 1 && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  Programme *
                </label>
                <select
                  value={programmeId}
                  onChange={(e) => setProgrammeId(e.target.value)}
                  disabled={programmesQuery.isLoading}
                  className={selectClass}
                >
                  <option value="">Select programme</option>
                  {(programmesQuery.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  Session date *
                </label>
                <DateInput
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Training room A"
                  className={selectClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  Trainer / Instructor
                </label>
                <input
                  type="text"
                  value={trainer}
                  onChange={(e) => setTrainer(e.target.value)}
                  placeholder="Name of trainer"
                  className={selectClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Optional notes about this session"
                  className={`${selectClass} resize-none`}
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                    Department
                  </label>
                  <select
                    value={departmentId}
                    onChange={(e) => {
                      setDepartmentId(e.target.value);
                      setLineId("");
                    }}
                    className={selectClass}
                  >
                    <option value="">Any department</option>
                    {flatDepts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                    Production line
                  </label>
                  <select
                    value={lineId}
                    onChange={(e) => setLineId(e.target.value)}
                    disabled={!departmentId || linesQuery.isLoading}
                    className={selectClass}
                  >
                    <option value="">Any line</option>
                    {lines.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                    Position
                  </label>
                  <select
                    value={positionId}
                    onChange={(e) => setPositionId(e.target.value)}
                    disabled={positionsQuery.isLoading}
                    className={selectClass}
                  >
                    <option value="">Any position</option>
                    {(positionsQuery.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="search"
                  value={employeeSearch}
                  onChange={(e) => setEmployeeSearch(e.target.value)}
                  placeholder="Search employees..."
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  disabled={eligibleItems.length === 0}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  Select all filtered ({eligibleItems.length})
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  disabled={selectedIds.size === 0}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  Clear selection ({selectedIds.size})
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden h-[320px]">
                {eligibleQuery.isLoading ? (
                  <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading employees...
                  </div>
                ) : eligibleItems.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 px-4">
                    No eligible employees match the current filters.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 h-full overflow-y-auto">
                    {eligibleItems.map((emp) => {
                      const checked = selectedIds.has(emp.id);
                      return (
                        <li key={emp.id}>
                          <label className="flex items-start gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleEmployee(emp.id)}
                              className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {emp.full_name}
                                {emp.preferred_name ? ` (${emp.preferred_name})` : ""}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {emp.emp_code}
                                {emp.department?.name ? ` · ${emp.department.name}` : ""}
                                {emp.line?.name ? ` · ${emp.line.name}` : ""}
                                {emp.position?.name ? ` · ${emp.position.name}` : ""}
                              </p>
                            </div>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 shrink-0">
          {step === 2 ? (
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={createSession.isPending || addParticipants.isPending}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 rounded-lg"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 rounded-lg"
            >
              Cancel
            </button>
          )}

          {step === 1 ? (
            <button
              type="button"
              onClick={handleAdvanceToStep2}
              disabled={!canAdvanceStep1 || createSession.isPending || updateSession.isPending}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} disabled:opacity-50`}
            >
              {createSession.isPending || updateSession.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : null}
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              disabled={!canFinish || addParticipants.isPending}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} disabled:opacity-50`}
            >
              {addParticipants.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UserCheck className="w-3.5 h-3.5" />
              )}
              Enroll {selectedIds.size} employee{selectedIds.size === 1 ? "" : "s"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
