"use client";

import React from "react";
import { CodeHistoryRecord } from "@/types/workforce";
import { History, CheckCircle, RefreshCw } from "lucide-react";
import { formatLabel } from "@/lib/formatters";

interface CodeHistoryPanelProps {
  history?: CodeHistoryRecord[];
  currentCode: string;
}

export default function CodeHistoryPanel({ history = [], currentCode }: CodeHistoryPanelProps) {
  const displayHistory = history.length > 0
    ? history
    : [
        {
          id: "initial-1",
          empCode: currentCode,
          validFrom: "2024-01-15",
          validTo: null,
          changeReason: "INITIAL_ASSIGN" as const,
        },
      ];

  return (
    <div className="space-y-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
          <History className="w-4 h-4 text-blue-500 dark:text-blue-400" />
          <span>Employee Code & Badge Assignment History</span>
        </h4>
        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">empcode_regen.go</span>
      </div>

      <div className="space-y-2">
        {displayHistory.map((item) => {
          const isInitial = item.changeReason === "INITIAL_ASSIGN";
          return (
            <div key={item.id} className="p-3 bg-white dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800/80 rounded-md flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <div className={`w-7 h-7 rounded flex items-center justify-center ${isInitial ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"}`}>
                  {isInitial ? <CheckCircle className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
                </div>
                <div>
                  <p className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm">{item.empCode}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    Valid: {item.validFrom} → {item.validTo ? item.validTo : "Present"}
                  </p>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${isInitial ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30" : "bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/30"}`}>
                {formatLabel(item.changeReason)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
