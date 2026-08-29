"use client";

import React, { useState } from "react";
import { Employee } from "@/types/workforce";
import { formatDate } from "@/lib/utils";
import { AlertOctagon, Plus, ShieldAlert, CheckCircle2, Loader2, AlertTriangle, Paperclip } from "lucide-react";
import { useIssueDisciplinaryRecordMutation } from "@/hooks/useEmployeeMutations";
import { useEmployeeDisciplinaryRecordsQuery, useDisciplinaryRecordDetailQuery } from "@/hooks/useEmployeeSubResources";
import { CreateDisciplinaryRecordRequest } from "@/lib/api/types";
import { formatLabel } from "@/lib/formatters";
import DisciplinaryRecordDetailModal from "../modals/DisciplinaryRecordDetailModal";
import DateInput from "@/components/ui/DateInput";

export default function DisciplinaryRecordsTab({ employee }: { employee: Employee }) {
  const { data, isLoading } = useEmployeeDisciplinaryRecordsQuery(employee.id);
  const issueDisciplinaryRecord = useIssueDisciplinaryRecordMutation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const recordDetail = useDisciplinaryRecordDetailQuery(
    employee.id,
    selectedRecordId
  );

  // Form State
  const [recordType, setRecordType] = useState<CreateDisciplinaryRecordRequest["record_type"]>("WRITTEN_WARNING");
  const [severity, setSeverity] = useState<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL">("MEDIUM");
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [violationSummary, setViolationSummary] = useState("");
  const [description, setDescription] = useState("");

  const records = data?.records ?? [];
  // The list endpoint already returns escalation_flagged computed server-side
  // (EscalationThresholdCount/EscalationLookbackMonths in disciplinary.go) — no need to
  // re-derive it client-side from raw records the way the Phase 6 mock-era version did.
  const isEscalationTriggered = data?.escalationFlagged ?? false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!violationSummary.trim()) return;
    if (!employee.deptId) return;

    issueDisciplinaryRecord.mutate(
      {
        employeeId: employee.id,
        payload: {
          department_id: employee.deptId,
          record_type: recordType,
          severity,
          incident_date: incidentDate,
          violation_summary: violationSummary,
          description: description || undefined,
        },
      },
      {
        onSuccess: () => {
          setIsModalOpen(false);
          setViolationSummary("");
          setDescription("");
        },
      }
    );
  };

  return (
    <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300">
      {/* Escalation Warning Banner */}
      {isEscalationTriggered && (
        <div className="p-3.5 bg-rose-950/60 border border-rose-800 rounded-lg flex items-start gap-3 text-xs text-rose-200">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-rose-300">Mandatory Escalation Triggered</h4>
            <p className="mt-0.5 text-[11px] text-rose-200/90">
              Server-computed escalation flag is active (3+ OPEN/UNDER_INVESTIGATION WRITTEN_WARNING-or-higher records within the last 12 months). Mandatory escalation panel review is required per <code className="font-mono bg-rose-900/60 px-1 rounded">disciplinary.go</code> rules.
            </p>
          </div>
        </div>
      )}

      {/* Violation Severity Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 text-center">
          <p className="text-[10px] text-slate-500 font-semibold uppercase">Verbal Warnings</p>
          <p className="text-lg font-bold text-slate-900 dark:text-slate-200">{records.filter((r) => r.type === "VERBAL_WARNING").length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 text-center">
          <p className="text-[10px] text-amber-500 font-semibold uppercase">Written Warnings</p>
          <p className="text-lg font-bold text-amber-400">{records.filter((r) => r.type === "WRITTEN_WARNING").length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 text-center">
          <p className="text-[10px] text-rose-500 font-semibold uppercase">Suspensions</p>
          <p className="text-lg font-bold text-rose-400">{records.filter((r) => r.type === "SUSPENSION").length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 text-center">
          <p className="text-[10px] text-purple-500 font-semibold uppercase">Termination Notices</p>
          <p className="text-lg font-bold text-purple-400">{records.filter((r) => r.type === "TERMINATION_NOTICE").length}</p>
        </div>
      </div>

      {/* Disciplinary Records List Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Disciplinary Incident History</h3>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold shadow transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Issue Disciplinary Notice
        </button>
      </div>

      {/* History Table */}
      {isLoading ? (
        <div className="p-6 text-center text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading disciplinary history…
        </div>
      ) : records.length > 0 ? (
        <div className="space-y-2">
          {records.map((rec) => {
            const needsScanToClose = (rec.type === "WRITTEN_WARNING" || rec.type === "SUSPENSION") && !rec.hasScan;
            return (
              <div
                key={rec.id}
                onClick={() => setSelectedRecordId(rec.id)}
                className="cursor-pointer bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2 hover:border-rose-300 dark:hover:border-rose-800 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertOctagon className="w-4 h-4 text-rose-400" />
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{rec.referenceNo}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      {formatLabel(rec.type)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                      {rec.severity} SEVERITY
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{formatDate(rec.incidentDate)}</span>
                </div>
                <p className="text-slate-900 dark:text-slate-200">{rec.description}</p>

                {needsScanToClose && (
                  <div className="flex items-center gap-2 p-2 bg-amber-950/40 border border-amber-800/40 rounded text-[10px] text-amber-300">
                    <Paperclip className="w-3 h-3 text-amber-400" />
                    <span>Closing this record requires attaching a signed disciplinary scan document.</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-amber-400 font-mono">STATUS: {formatLabel(rec.status)}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-6 text-center border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900/30 text-slate-500 dark:text-slate-400">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
          <p className="font-semibold text-slate-900 dark:text-slate-200">No Disciplinary Incidents Recorded</p>
          <p className="text-[10px] text-slate-500">Employee maintains a clean compliance safety record.</p>
        </div>
      )}

      {/* New Disciplinary Notice Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-rose-400">
                <ShieldAlert className="w-5 h-5" />
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">Issue Disciplinary Notice</h3>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Disciplinary Type</label>
                <select
                  value={recordType}
                  onChange={(e) => setRecordType(e.target.value as CreateDisciplinaryRecordRequest["record_type"])}
                  className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                >
                  <option value="VERBAL_WARNING">Verbal Warning</option>
                  <option value="WRITTEN_WARNING">Written Warning</option>
                  <option value="SHOW_CAUSE_NOTICE">Show Cause Notice</option>
                  <option value="SUSPENSION">Suspension Notice (Triggers Auto-Suspension)</option>
                  <option value="TERMINATION_NOTICE">Termination Notice</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Severity Level</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL")}
                  className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Incident Date</label>
                <DateInput
                  value={incidentDate}
                  onChange={(e) => setIncidentDate(e.target.value)}
                  className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Violation Summary</label>
                <input
                  type="text"
                  value={violationSummary}
                  onChange={(e) => setViolationSummary(e.target.value)}
                  placeholder="Short summary, e.g. Repeated tardiness beyond shift grace period"
                  className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Full Description (optional)</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detail the safety or operational policy violation..."
                  className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                />
              </div>
            </div>

            {!employee.deptId && (
              <p className="text-xs text-amber-400">This employee record has no department_id available — the create call will be blocked client-side.</p>
            )}
            {issueDisciplinaryRecord.isError && (
              <p className="text-xs text-rose-400">
                {issueDisciplinaryRecord.error instanceof Error ? issueDisciplinaryRecord.error.message : "Failed to submit notice."}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Cancel
              </button>
              <button
                type="submit"
                disabled={issueDisciplinaryRecord.isPending || !employee.deptId}
                className="px-4 py-1.5 rounded bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white font-semibold flex items-center gap-1.5"
              >
                {issueDisciplinaryRecord.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {issueDisciplinaryRecord.isPending ? "Submitting…" : "Submit Notice"}
              </button>
            </div>
          </form>
        </div>
      )}
      {selectedRecordId && (
        <DisciplinaryRecordDetailModal
          employeeId={employee.id}
          employee={employee}
          record={records.find((r) => r.id === selectedRecordId)!}
          detail={recordDetail.data}
          isOpen={!!selectedRecordId}
          onClose={() => setSelectedRecordId(null)}
        />
      )}
    </div>
  );
}
