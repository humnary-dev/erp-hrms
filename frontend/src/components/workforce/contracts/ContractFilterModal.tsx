"use client";

import React from "react";
import { X, RotateCcw, SlidersHorizontal, Check } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useEmploymentContractsQuery } from "@/hooks/useEmployeeSubResources";

export type ContractExpiryPeriodBucket =
  | "ALL"
  | "expired"
  | "expiring_30"
  | "expiring_60"
  | "expiring_90"
  | "custom";

export type ContractStartPeriodBucket =
  | "ALL"
  | "this_month"
  | "last_month"
  | "last_15_days"
  | "custom";

export type ContractStatusFilter = "" | "ACTIVE" | "EXPIRED" | "RENEWED" | "TERMINATED";

export interface ContractFilterValues {
  contractTypeId: string;
  status: ContractStatusFilter;
  startPeriod: ContractStartPeriodBucket;
  customStartFrom: string;
  customStartTo: string;
  expiryPeriod: ContractExpiryPeriodBucket;
  customExpiryFrom: string;
  customExpiryTo: string;
}

interface ContractFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: ContractFilterValues;
  onChange: (patch: Partial<ContractFilterValues>) => void;
  onReset: () => void;
}

const selectClass =
  "w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none";

const CONTRACT_STATUSES: Array<{ value: ContractStatusFilter; label: string }> = [
  { value: "", label: "Any status" },
  { value: "ACTIVE", label: "Active" },
  { value: "EXPIRED", label: "Expired" },
  { value: "RENEWED", label: "Renewed" },
  { value: "TERMINATED", label: "Terminated" },
];

export default function ContractFilterModal({
  isOpen,
  onClose,
  filters,
  onChange,
  onReset,
}: ContractFilterModalProps) {
  const { themeConfig } = useThemeConfig();
  const contractsQuery = useEmploymentContractsQuery();

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const { contractTypeId, status, startPeriod, customStartFrom, customStartTo, expiryPeriod, customExpiryFrom, customExpiryTo } = filters;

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
              Contract type
            </label>
            <select
              value={contractTypeId}
              onChange={(e) => onChange({ contractTypeId: e.target.value })}
              className={selectClass}
              disabled={contractsQuery.isLoading}
            >
              <option value="">Any contract type</option>
              {(contractsQuery.data ?? []).map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.name} ({ct.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => onChange({ status: e.target.value as ContractStatusFilter })}
              className={selectClass}
            >
              {CONTRACT_STATUSES.map((opt) => (
                <option key={opt.value || "ALL"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Start contract period
            </label>
            <select
              value={startPeriod}
              onChange={(e) => onChange({ startPeriod: e.target.value as ContractStartPeriodBucket })}
              className={selectClass}
            >
              <option value="ALL">Any start date</option>
              <option value="this_month">Started this month</option>
              <option value="last_month">Started last month</option>
              <option value="last_15_days">Started in last 15 days</option>
              <option value="custom">Custom start-date range</option>
            </select>
          </div>

          {startPeriod === "custom" && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Custom start-date range
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={customStartFrom}
                  onChange={(e) => onChange({ customStartFrom: e.target.value })}
                  className="flex-1 min-w-[120px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                  aria-label="Contract start date from"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customStartTo}
                  min={customStartFrom || undefined}
                  onChange={(e) => onChange({ customStartTo: e.target.value })}
                  className="flex-1 min-w-[120px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                  aria-label="Contract start date to"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Expired / expiry period
            </label>
            <select
              value={expiryPeriod}
              onChange={(e) => onChange({ expiryPeriod: e.target.value as ContractExpiryPeriodBucket })}
              className={selectClass}
            >
              <option value="ALL">All contracts (any end date)</option>
              <option value="expired">Expired (end date before today)</option>
              <option value="expiring_30">Expiring in 30 days</option>
              <option value="expiring_60">Expiring in 60 days</option>
              <option value="expiring_90">Expiring in 90 days</option>
              <option value="custom">Custom end-date range</option>
            </select>
          </div>

          {expiryPeriod === "custom" && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Custom end-date range
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={customExpiryFrom}
                  onChange={(e) => onChange({ customExpiryFrom: e.target.value })}
                  className="flex-1 min-w-[120px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                  aria-label="Contract end date from"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customExpiryTo}
                  min={customExpiryFrom || undefined}
                  onChange={(e) => onChange({ customExpiryTo: e.target.value })}
                  className="flex-1 min-w-[120px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
                  aria-label="Contract end date to"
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
