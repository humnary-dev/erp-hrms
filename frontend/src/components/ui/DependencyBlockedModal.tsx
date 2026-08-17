"use client";

import React from "react";
import { AlertTriangle, ShieldAlert, X, Layers, ArrowRight } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { THEME_CONFIGS } from "@/lib/theme";

export interface DependencyDetail {
  label: string;
  count: number;
}

export interface DependencyBlockedModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: string;
  details?: DependencyDetail[];
}

export default function DependencyBlockedModal({
  isOpen,
  onClose,
  title = "Cannot Delete Record",
  message,
  details = [],
}: DependencyBlockedModalProps) {
  const { theme } = useWorkforceStore();
  const themeConfig = THEME_CONFIGS[theme] || THEME_CONFIGS.blue;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-500 border border-amber-500/30">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h3>
              <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">Child Relationships Active</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-medium">{message}</p>

          {/* Breakdown List if available */}
          {details.length > 0 && (
            <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-400" /> Linked Child Entities
              </div>
              <div className="space-y-1.5">
                {details.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-800/80">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{item.label}</span>
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-rose-500/10 text-rose-500 border border-rose-500/20">
                      {item.count} {item.count === 1 ? "record" : "records"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Guidance Note */}
          <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-start gap-2.5 text-[11px] text-blue-600 dark:text-blue-300">
            <ShieldAlert className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
            <span>To delete this master item, please reassign or archive all linked child records first.</span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-end">
          <button
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-semibold text-white ${themeConfig.bgButton} shadow-md hover:opacity-90 transition-opacity flex items-center gap-1.5`}
          >
            Understood <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
