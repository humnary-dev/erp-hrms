"use client";

import React from "react";
import { Send, AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import type { RosterConflictDTO } from "@/lib/api/types";
import { useThemeConfig } from "@/hooks/useThemeConfig";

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
  const { themeConfig } = useThemeConfig();

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const hasHardViolations = conflicts.some((c) => c.severity === "HARD");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col">
        {/* Banded Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} flex items-center justify-center font-bold`}>
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Publish Roster Schedule</h3>
              <p className="text-[10px] text-slate-400">Lock and publish draft schedules to live operations.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Publishing marks up to <strong className="font-mono font-bold text-slate-900 dark:text-white">{totalDraftCount}</strong> draft shift assignments between <span className="font-semibold text-slate-900 dark:text-white">{dateFrom}</span> and{" "}
            <span className="font-semibold text-slate-900 dark:text-white">{dateTo}</span> as <span className={`font-bold ${themeConfig.textAccent}`}>PUBLISHED</span>. Employees and Time & Attendance (MOD-03) will immediately access this live schedule.
          </div>

          {conflicts.length > 0 ? (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg space-y-1">
              <div className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{conflicts.length} Unresolved Conflict(s)</span>
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-400/90 leading-relaxed">
                {hasHardViolations
                  ? "Hard CBA constraint violations exist. Please resolve excessive overtime or rest gap conflicts before publishing."
                  : "Some employees remain unassigned or have non-blocking warnings."}
              </p>
            </div>
          ) : (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg flex items-center gap-2 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>All 5 CBA statutory constraints verified & passed.</span>
            </div>
          )}
        </div>

        {/* Banded Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPublishing || hasHardViolations}
            onClick={onConfirmPublish}
            className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg text-white shadow-xs transition-all ${
              hasHardViolations
                ? "bg-slate-400 dark:bg-slate-700 cursor-not-allowed"
                : `${themeConfig.bgButton} active:scale-95`
            }`}
          >
            {isPublishing ? "Publishing..." : "Confirm & Publish"}
          </button>
        </div>
      </div>
    </div>
  );
}
