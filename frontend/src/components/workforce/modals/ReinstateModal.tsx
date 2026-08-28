"use client";

import React, { useState } from "react";
import { X, UserCheck, RefreshCw } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useReinstateEmployeeMutation } from "@/hooks/useEmployeeMutations";
import { useScrollLock } from "@/hooks/useScrollLock";

interface ReinstateModalProps {
  employeeId: string;
  employeeName: string;
}

export default function ReinstateModal({ employeeId, employeeName }: ReinstateModalProps) {
  const { isReinstateModalOpen, setReinstateModalOpen } = useWorkforceStore();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const reinstateMutation = useReinstateEmployeeMutation();

  useScrollLock(isReinstateModalOpen);

  if (!isReinstateModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Reinstatement justification is required.");
      return;
    }
    setError("");

    reinstateMutation.mutate(
      { employeeId, payload: { reason } },
      {
        onSuccess: () => {
          setReinstateModalOpen(false);
          setReason("");
        },
        onError: (err) => {
          setError(err.message || "Failed to reinstate employee.");
        },
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">Reinstate Employee Status</h3>
              <p className="text-[11px] text-slate-400">Employee: {employeeName}</p>
            </div>
          </div>
          <button
            onClick={() => setReinstateModalOpen(false)}
            className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3 bg-emerald-950/40 border border-emerald-800/40 rounded-lg flex items-start gap-2.5 text-xs text-emerald-300">
            <RefreshCw className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p>
              Reinstating removes the termination record and restores the employee to their status before termination (e.g. Active, Probation, or Suspended), reactivates biometric badge access, and enables payroll entitlement calculation.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Reinstatement Reason / Approval Reference
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Re-hired after appeal approval by HR Director (Ref #RE-2026-08)..."
              className="w-full bg-slate-950 border border-slate-700 rounded-md p-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setReinstateModalOpen(false)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reinstateMutation.isPending || !reason.trim()}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded text-xs font-semibold transition-colors flex items-center gap-1.5"
            >
              {reinstateMutation.isPending ? "Processing..." : "Confirm Reinstatement"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
