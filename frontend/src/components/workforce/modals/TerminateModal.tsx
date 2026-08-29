"use client";

import React, { useState } from "react";
import { UserX, AlertOctagon } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useTerminateEmployeeMutation } from "@/hooks/useEmployeeMutations";
import Modal from "@/components/ui/Modal";
import DateInput from "@/components/ui/DateInput";

interface TerminateModalProps {
  employeeId: string;
  employeeName: string;
}

export default function TerminateModal({ employeeId, employeeName }: TerminateModalProps) {
  const { isTerminateModalOpen, setTerminateModalOpen } = useWorkforceStore();
  const [reason, setReason] = useState("");
  const [terminationType, setTerminationType] = useState<"RESIGNED" | "TERMINATED" | "ABANDONMENT" | "REDUNDANT">("TERMINATED");
  const [terminationDate, setTerminationDate] = useState(new Date().toISOString().slice(0, 10));
  const [noticeDate, setNoticeDate] = useState("");
  const [error, setError] = useState("");

  const terminateMutation = useTerminateEmployeeMutation();

  const handleClose = () => setTerminateModalOpen(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 10) {
      setError("Termination reason must be at least 10 characters long.");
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
    <Modal
      isOpen={isTerminateModalOpen}
      onClose={handleClose}
      title="Terminate Employment Contract"
      subtitle={`Employee: ${employeeName}`}
      icon={<UserX className="w-4 h-4" />}
      size="fit"
      footer={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={terminateMutation.isPending || reason.length < 10}
            className="px-4 py-1.5 rounded-lg font-semibold text-xs text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 transition-colors flex items-center gap-1.5 shadow-xs"
          >
            {terminateMutation.isPending ? "Processing..." : "Confirm Termination"}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div className="p-3 bg-rose-500/10 dark:bg-rose-950/40 border border-rose-500/30 dark:border-rose-800/40 rounded-lg flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertOctagon className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
          <p>
            Warning: Terminating an employee flags their status as <strong>TERMINATED</strong> and locks active payroll schedules. Reason must be audit-compliant (min 10 chars).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Termination Type</label>
            <select
              value={terminationType}
              onChange={(e) => setTerminationType(e.target.value as typeof terminationType)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500"
            >
              <option value="TERMINATED">Terminated (Involuntary)</option>
              <option value="RESIGNED">Resigned (Voluntary)</option>
              <option value="ABANDONMENT">Abandonment</option>
              <option value="REDUNDANT">Redundant</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Termination Date</label>
            <DateInput
              required
              value={terminationDate}
              onChange={(e) => setTerminationDate(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Notice Date (optional)</label>
          <DateInput
            value={noticeDate}
            onChange={(e) => setNoticeDate(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Termination Audit Reason (Min 10 characters)
          </label>
          <textarea
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Provide detailed justification e.g. Mutual contract separation following end of project assignment..."
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
          />
          <div className="flex justify-between text-[10px] mt-1">
            <span className={reason.length >= 10 ? "text-emerald-600 dark:text-emerald-400 font-mono" : "text-rose-600 dark:text-rose-400 font-mono"}>
              {reason.length} / 10 min chars
            </span>
          </div>
          {error && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{error}</p>}
        </div>
      </form>
    </Modal>
  );
}
