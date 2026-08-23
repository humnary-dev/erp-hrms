"use client";

import React, { useState } from "react";
import { X, ShieldAlert, Lock } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useErasePiiMutation } from "@/hooks/useEmployeeMutations";
import { useScrollLock } from "@/hooks/useScrollLock";

interface PiiErasureModalProps {
  employeeId: string;
  employeeName: string;
}

export default function PiiErasureModal({ employeeId, employeeName }: PiiErasureModalProps) {
  const { isErasureModalOpen, setErasureModalOpen } = useWorkforceStore();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const erasePiiMutation = useErasePiiMutation();

  useScrollLock(isErasureModalOpen);

  if (!isErasureModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError("PII Erasure reason is required for audit trail Compliance.");
      return;
    }
    setError("");

    erasePiiMutation.mutate(
      { employeeId, reason },
      {
        onSuccess: () => {
          setErasureModalOpen(false);
          setReason("");
        },
        onError: (err) => {
          setError(err.message || "Failed to execute PII Erasure.");
        },
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">PII Right-to-Erasure Request</h3>
              <p className="text-[11px] text-slate-400">Employee: {employeeName}</p>
            </div>
          </div>
          <button
            onClick={() => setErasureModalOpen(false)}
            className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3 bg-amber-950/40 border border-amber-800/40 rounded-lg flex items-start gap-2.5 text-xs text-amber-300">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p>
              Executing Right-to-Erasure irreversible pseudonymizes National ID, Mobile, Emergency Contact, and Address into <strong>[ERASED]</strong> state while preserving statutory audit logs.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Statutory Compliance Erasure Reason
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. GDPR / Labor Law Article 14 Right to Erasure request fulfilled for terminated employee..."
              className="w-full bg-slate-950 border border-slate-700 rounded-md p-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
            {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setErasureModalOpen(false)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={erasePiiMutation.isPending || !reason.trim()}
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded text-xs font-semibold transition-colors flex items-center gap-1.5"
            >
              {erasePiiMutation.isPending ? "Executing..." : "Execute Erasure"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
