"use client";

import React, { useState } from "react";
import { X, UserX, AlertOctagon } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useTerminateEmployeeMutation } from "@/hooks/useEmployeeMutations";
import { useScrollLock } from "@/hooks/useScrollLock";

interface TerminateModalProps {
  employeeId: string;
  employeeName: string;
}

export default function TerminateModal({ employeeId, employeeName }: TerminateModalProps) {
  const { isTerminateModalOpen, setTerminateModalOpen } = useWorkforceStore();
  const [reason, setReason] = useState("");
  const [terminationType, setTerminationType] = useState<"RESIGNED" | "TERMINATED" | "ABANDONMENT">("TERMINATED");
  const [terminationDate, setTerminationDate] = useState(new Date().toISOString().slice(0, 10));
  const [noticeDate, setNoticeDate] = useState("");
  const [error, setError] = useState("");

  const terminateMutation = useTerminateEmployeeMutation();

  useScrollLock(isTerminateModalOpen);

  if (!isTerminateModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 20) {
      setError("Termination reason must be at least 20 characters long (backend MinTerminationReasonLength rule).");
      return;
    }
    setError("");

    terminateMutation.mutate(
      {
        employeeId,
        payload: {
          termination_reason: reason,
          termination_type: terminationType,
          termination_date: terminationDate,
          notice_date: noticeDate || undefined,
        },
      },
      {
        onSuccess: () => {
          setTerminateModalOpen(false);
          setReason("");
        },
        onError: (err) => {
          setError(err.message || "Failed to terminate employee.");
        },
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <UserX className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">Terminate Employment Contract</h3>
              <p className="text-[11px] text-slate-400">Employee: {employeeName}</p>
            </div>
          </div>
          <button
            onClick={() => setTerminateModalOpen(false)}
            className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3 bg-rose-950/40 border border-rose-800/40 rounded-lg flex items-start gap-2.5 text-xs text-rose-300">
            <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <p>
              Warning: Terminating an employee flags their status as <strong>TERMINATED</strong> and locks active payroll schedules. Reason must be audit-compliant (min 20 chars).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Termination Type</label>
              <select
                value={terminationType}
                onChange={(e) => setTerminationType(e.target.value as typeof terminationType)}
                className="w-full bg-slate-950 border border-slate-700 rounded-md p-2 text-xs text-slate-100"
              >
                <option value="TERMINATED">Terminated (Involuntary)</option>
                <option value="RESIGNED">Resigned (Voluntary)</option>
                <option value="ABANDONMENT">Abandonment</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Termination Date</label>
              <input
                type="date"
                required
                value={terminationDate}
                onChange={(e) => setTerminationDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-md p-2 text-xs text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Notice Date (optional)</label>
            <input
              type="date"
              value={noticeDate}
              onChange={(e) => setNoticeDate(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-md p-2 text-xs text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Termination Audit Reason (Min 20 characters)
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide detailed justification e.g. Mutual contract separation following end of project assignment..."
              className="w-full bg-slate-950 border border-slate-700 rounded-md p-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
            />
            <div className="flex justify-between text-[10px] mt-1">
              <span className={reason.length >= 20 ? "text-emerald-400 font-mono" : "text-rose-400 font-mono"}>
                {reason.length} / 20 min chars
              </span>
            </div>
            {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setTerminateModalOpen(false)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={terminateMutation.isPending || reason.length < 20}
              className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded text-xs font-semibold transition-colors flex items-center gap-1.5"
            >
              {terminateMutation.isPending ? "Processing..." : "Confirm Termination"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
