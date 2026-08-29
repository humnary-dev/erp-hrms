"use client";

import React from "react";
import { X, RotateCcw, SlidersHorizontal, Check } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { formatLabel } from "@/lib/formatters";
import type { ProductionLineDTO } from "@/lib/api/lines";
import type { PositionDTO } from "@/lib/api/masterData";

export type PeriodBucket = "ALL" | "this_month" | "last_month" | "last_15_days" | "custom";

const RECORD_TYPE_OPTIONS = [
  "VERBAL_WARNING",
  "WRITTEN_WARNING",
  "SHOW_CAUSE_NOTICE",
  "SUSPENSION",
  "TERMINATION_NOTICE",
] as const;

const SEVERITY_OPTIONS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

const STATUS_OPTIONS = ["OPEN", "UNDER_INVESTIGATION", "CLOSED", "APPEALED", "RESCINDED"] as const;

export interface DisciplinaryFilterValues {
  departmentId: string;
  lineId: string;
  positionId: string;
  recordTypeFilter: string;
  severityFilter: string;
  statusFilter: string;
  periodFilter: PeriodBucket;
  customDateFrom: string;
  customDateTo: string;
}

interface DisciplinaryFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: DisciplinaryFilterValues;
  onChange: (patch: Partial<DisciplinaryFilterValues>) => void;
  onReset: () => void;
  flatDepts: { id: string; label: string }[];
  lines: ProductionLineDTO[];
  linesLoading: boolean;
  positions: PositionDTO[];
  positionsLoading: boolean;
}

const selectClass =
  "w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none";

export default function DisciplinaryFilterModal({
  isOpen,
  onClose,
  filters,
  onChange,
  onReset,
  flatDepts,
  lines,
  linesLoading,
  positions,
  positionsLoading,
}: DisciplinaryFilterModalProps) {
  const { themeConfig } = useThemeConfig();

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const {
    departmentId,
    lineId,
    positionId,
    recordTypeFilter,
    severityFilter,
    statusFilter,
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
              Department
            </label>
            <select
              value={departmentId}
              onChange={(e) => onChange({ departmentId: e.target.value, lineId: "" })}
              className={selectClass}
            >
              <option value="">Any department</option>
              {flatDepts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Production line
            </label>
            <select
              value={lineId}
              onChange={(e) => onChange({ lineId: e.target.value })}
              disabled={!departmentId || linesLoading}
              className={selectClass}
            >
              <option value="">Any line</option>
              {lines.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Position
            </label>
            <select
              value={positionId}
              onChange={(e) => onChange({ positionId: e.target.value })}
              disabled={positionsLoading}
              className={selectClass}
            >
              <option value="">Any position</option>
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Record type
            </label>
            <select
              value={recordTypeFilter}
              onChange={(e) => onChange({ recordTypeFilter: e.target.value })}
              className={selectClass}
            >
              <option value="">Any record type</option>
              {RECORD_TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {formatLabel(t)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Severity
            </label>
            <select
              value={severityFilter}
              onChange={(e) => onChange({ severityFilter: e.target.value })}
              className={selectClass}
            >
              <option value="">Any severity</option>
              {SEVERITY_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {formatLabel(s)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => onChange({ statusFilter: e.target.value })}
              className={selectClass}
            >
              <option value="">Any status</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {formatLabel(s)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Incident period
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
                  aria-label="Incident date from"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customDateTo}
                  min={customDateFrom || undefined}
                  onChange={(e) => onChange({ customDateTo: e.target.value })}
                  className="flex-1 min-w-[120px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                  aria-label="Incident date to"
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
