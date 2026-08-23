"use client";

import React from "react";
import { Send, AlertTriangle, CheckCircle2, X } from "lucide-react";
import type { RosterConflictDTO } from "@/lib/api/types";

interface RosterPublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmPublish: () => Promise<void>;
  isPublishing: boolean;
  dateFrom: string;
  dateTo: string;
  conflicts: RosterConflictDTO[];
  totalDraftCount: number;
}

export function RosterPublishModal({
  isOpen,
  onClose,
  onConfirmPublish,
  isPublishing,
  dateFrom,
  dateTo,
  conflicts,
  totalDraftCount,
}: RosterPublishModalProps) {
  if (!isOpen) return null;

  const hasHardViolations = conflicts.some((c) => c.severity === "HARD");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <Send className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold">Publish Roster Schedule</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-4 space-y-3">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            Publishing marks up to <span className="font-bold text-slate-900 dark:text-white">{totalDraftCount}</span> draft shift assignments between <span className="font-bold text-slate-900 dark:text-white">{dateFrom}</span> and{" "}
            <span className="font-bold text-slate-900 dark:text-white">{dateTo}</span> as <span className="font-bold text-blue-600">PUBLISHED</span>. Employees and Time & Attendance (MOD-03) will immediately see this live schedule.
          </div>

          {conflicts.length > 0 ? (
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl space-y-1.5">
              <div className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>{conflicts.length} Unresolved Conflict(s) in this Date Range</span>
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-400/90 leading-relaxed">
                {hasHardViolations
                  ? "Hard CBA constraint violations exist. Please resolve excessive overtime or rest gap conflicts before publishing."
                  : "Some employees remain unassigned or have minor warnings."}
              </p>
            </div>
          ) : (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl flex items-center gap-2 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>All 5 CBA constraints verified & passed.</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPublishing || hasHardViolations}
            onClick={onConfirmPublish}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl text-white shadow-sm transition-all ${
              hasHardViolations
                ? "bg-slate-400 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-700 active:scale-95"
            }`}
          >
            {isPublishing ? "Publishing..." : "Confirm & Publish"}
          </button>
        </div>
      </div>
    </div>
  );
}
