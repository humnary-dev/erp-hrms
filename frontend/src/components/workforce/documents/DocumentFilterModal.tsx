"use client";

import React from "react";
import { X, RotateCcw, SlidersHorizontal, Check } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { ALL_DOCUMENT_TYPES } from "@/components/workforce/tabs/DocumentVaultTab";

export type ExpiryPeriodBucket =
  | "ALL"
  | "expired"
  | "expiring_30"
  | "expiring_60"
  | "expiring_90"
  | "custom";

export interface DocumentFilterValues {
  docType: string;
  expiryPeriod: ExpiryPeriodBucket;
  customExpiryFrom: string;
  customExpiryTo: string;
}

interface DocumentFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: DocumentFilterValues;
  onChange: (patch: Partial<DocumentFilterValues>) => void;
  onReset: () => void;
}

const selectClass =
  "w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none";

export default function DocumentFilterModal({
  isOpen,
  onClose,
  filters,
  onChange,
  onReset,
}: DocumentFilterModalProps) {
  const { themeConfig } = useThemeConfig();

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const { docType, expiryPeriod, customExpiryFrom, customExpiryTo } = filters;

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
              Document type
            </label>
            <select
              value={docType}
              onChange={(e) => onChange({ docType: e.target.value })}
              className={selectClass}
            >
              <option value="">Any document type</option>
              {ALL_DOCUMENT_TYPES.map((opt) => (
                <option key={opt.cat} value={opt.cat}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Expiry period
            </label>
            <select
              value={expiryPeriod}
              onChange={(e) => onChange({ expiryPeriod: e.target.value as ExpiryPeriodBucket })}
              className={selectClass}
            >
              <option value="ALL">All expiry-dated documents</option>
              <option value="expired">Expired</option>
              <option value="expiring_30">Expiring in 30 days</option>
              <option value="expiring_60">Expiring in 60 days</option>
              <option value="expiring_90">Expiring in 90 days</option>
              <option value="custom">Custom expiry range</option>
            </select>
          </div>

          {expiryPeriod === "custom" && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Custom expiry range
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={customExpiryFrom}
                  onChange={(e) => onChange({ customExpiryFrom: e.target.value })}
                  className="flex-1 min-w-[120px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                  aria-label="Expiry date from"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customExpiryTo}
                  min={customExpiryFrom || undefined}
                  onChange={(e) => onChange({ customExpiryTo: e.target.value })}
                  className="flex-1 min-w-[120px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                  aria-label="Expiry date to"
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
