"use client";

import React from "react";
import { X, RotateCcw, SlidersHorizontal, Check } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import type { ProductionLineDTO } from "@/lib/api/lines";

export type PeriodBucket = "ALL" | "this_month" | "last_month" | "last_15_days" | "custom";

export interface TransferFilterValues {
  sourceDepartmentId: string;
  sourceLineId: string;
  targetDepartmentId: string;
  targetLineId: string;
  periodFilter: PeriodBucket;
  customDateFrom: string;
  customDateTo: string;
}

interface TransferFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: TransferFilterValues;
  onChange: (patch: Partial<TransferFilterValues>) => void;
  onReset: () => void;
  flatDepts: { id: string; label: string }[];
  sourceLines: ProductionLineDTO[];
  sourceLinesLoading: boolean;
  targetLines: ProductionLineDTO[];
  targetLinesLoading: boolean;
}

const selectClass =
  "w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none";

export default function TransferFilterModal({
  isOpen,
  onClose,
  filters,
  onChange,
  onReset,
  flatDepts,
  sourceLines,
  sourceLinesLoading,
  targetLines,
  targetLinesLoading,
}: TransferFilterModalProps) {
  const { themeConfig } = useThemeConfig();

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const {
    sourceDepartmentId,
    sourceLineId,
    targetDepartmentId,
    targetLineId,
    periodFilter,
    customDateFrom,
    customDateTo,
  } = filters;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-[95vw] sm:w-[500px] max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className={`w-4 h-4 ${themeConfig.textAccent}`} />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Filters</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Source department
            </label>
            <select
              value={sourceDepartmentId}
              onChange={(e) => onChange({ sourceDepartmentId: e.target.value, sourceLineId: "" })}
              className={selectClass}
            >
              <option value="">Any source department</option>
              {flatDepts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Source production line
            </label>
            <select
              value={sourceLineId}
              onChange={(e) => onChange({ sourceLineId: e.target.value })}
              disabled={!sourceDepartmentId || sourceLinesLoading}
              className={selectClass}
            >
              <option value="">Any source line</option>
              {sourceLines.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Target department
            </label>
            <select
              value={targetDepartmentId}
              onChange={(e) => onChange({ targetDepartmentId: e.target.value, targetLineId: "" })}
              className={selectClass}
            >
              <option value="">Any target department</option>
              {flatDepts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Target production line
            </label>
            <select
              value={targetLineId}
              onChange={(e) => onChange({ targetLineId: e.target.value })}
              disabled={!targetDepartmentId || targetLinesLoading}
              className={selectClass}
            >
              <option value="">Any target line</option>
              {targetLines.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Transfer period
            </label>
            <select
              value={periodFilter}
              onChange={(e) => onChange({ periodFilter: e.target.value as PeriodBucket })}
              className={selectClass}
            >
              <option value="ALL">All periods</option>
              <option value="this_month">This month</option>
              <option value="last_month">Last month</option>
              <option value="last_15_days">Last 15 days</option>
              <option value="custom">Custom date range</option>
            </select>
          </div>

          {periodFilter === "custom" && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Custom date range
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={customDateFrom}
                  onChange={(e) => onChange({ customDateFrom: e.target.value })}
                  className="flex-1 min-w-[120px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                  aria-label="Transfer date from"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customDateTo}
                  min={customDateFrom || undefined}
                  onChange={(e) => onChange({ customDateTo: e.target.value })}
                  className="flex-1 min-w-[120px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                  aria-label="Transfer date to"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset all
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} shadow-xs transition-opacity`}
            >
              <Check className="w-3.5 h-3.5" />
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
