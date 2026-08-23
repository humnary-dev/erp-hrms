"use client";

import React from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import type { RosterConflictDTO } from "@/lib/api/types";

interface RosterConflictBannerProps {
  conflicts: RosterConflictDTO[];
  onReviewConflicts: () => void;
  onPublishWeek: () => void;
}

export function RosterConflictBanner({
  conflicts,
  onReviewConflicts,
  onPublishWeek,
}: RosterConflictBannerProps) {
  if (conflicts.length === 0) {
    return null;
  }

  const cbaViolations = conflicts.filter((c) => c.type === "CBA_VIOLATION" || c.severity === "HARD");
  const unassigned = conflicts.filter((c) => c.type === "UNASSIGNED");

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-3xl bg-slate-900/95 dark:bg-slate-950/95 text-white backdrop-blur-md px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700/60 flex flex-wrap items-center justify-between gap-4 animate-in fade-in slide-in-from-bottom-4 duration-200">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
          <AlertTriangle className="w-4 h-4" />
        </div>
        <div>
          <div className="text-xs font-bold text-slate-100 flex items-center gap-2">
            <span>Roster Conflicts Detected</span>
            <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px]">
              {conflicts.length} Total
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-3">
            {cbaViolations.length > 0 && (
              <span>⚠ {cbaViolations.length} constraint violation(s)</span>
            )}
            {unassigned.length > 0 && (
              <span>• {unassigned.length} unassigned employee(s)</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onReviewConflicts}
          className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl border border-slate-700 transition-colors"
        >
          Review Details
        </button>
        <button
          type="button"
          onClick={onPublishWeek}
          className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5"
        >
          <span>Publish Anyway</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
