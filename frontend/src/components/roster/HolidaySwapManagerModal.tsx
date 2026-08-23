"use client";

import React, { useState } from "react";
import { Sun, X, Calendar } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useHolidays } from "@/hooks/useRoster";
import { useThemeConfig } from "@/hooks/useThemeConfig";

interface HolidaySwapManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast?: (msg: string) => void;
}

export function HolidaySwapManagerModal({
  isOpen,
  onClose,
  onSuccessToast,
}: HolidaySwapManagerModalProps) {
  const { themeConfig } = useThemeConfig();
  const [activeTab, setActiveTab] = useState<"calendar" | "swap">("calendar");
  const [scope, setScope] = useState<"PLANT" | "EMPLOYEE">("PLANT");
  const [originalDate, setOriginalDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [swappedDate, setSwappedDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [reason, setReason] = useState<string>("");

  const { data: holidays = [], isLoading } = useHolidays();

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const handleSubmitSwap = (e: React.FormEvent) => {
    e.preventDefault();
    onSuccessToast?.("Holiday substitution swap created successfully.");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col">
        {/* Banded Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Sun className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Holiday & Substitution Manager</h3>
              <p className="text-[10px] text-slate-400">View public holidays and schedule substitute working days.</p>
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

        {/* MOD-01 Underline Tabs */}
        <div className="flex items-center gap-6 px-5 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("calendar")}
            className={`py-3 border-b-2 transition-all ${
              activeTab === "calendar"
                ? `${themeConfig.borderAccent} ${themeConfig.textAccent} font-bold`
                : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            Holiday Calendar ({holidays.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("swap")}
            className={`py-3 border-b-2 transition-all ${
              activeTab === "swap"
                ? `${themeConfig.borderAccent} ${themeConfig.textAccent} font-bold`
                : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            Create Substitution Day
          </button>
        </div>

        {/* Tab 1: Official Holiday List */}
        {activeTab === "calendar" && (
          <div className="p-5 flex-1 overflow-y-auto space-y-2 text-xs">
            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : holidays.length === 0 ? (
              <div className="py-12 text-center">
                <div className="w-10 h-10 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-2">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="font-semibold text-xs text-slate-700 dark:text-slate-300">No statutory holidays registered</div>
                <p className="text-[11px] text-slate-400 mt-0.5">Statutory public holidays will appear here.</p>
              </div>
            ) : (
              holidays.map((h) => (
                <div
                  key={h.id}
                  className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center font-bold shrink-0">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-xs text-slate-900 dark:text-slate-100">{h.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {h.holiday_from} {h.holiday_from !== h.holiday_to && `to ${h.holiday_to}`}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      h.holiday_type === "NATIONAL"
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                    }`}
                  >
                    {h.holiday_type}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 2: Create Substitution Day */}
        {activeTab === "swap" && (
          <form onSubmit={handleSubmitSwap} className="p-5 space-y-3.5 text-xs flex-1 overflow-y-auto">
            <div>
              <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Substitution Scope
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScope("PLANT")}
                  className={`p-2.5 rounded-lg border font-semibold text-xs transition-all ${
                    scope === "PLANT"
                      ? `${themeConfig.borderAccent} ${themeConfig.bgSoft} ${themeConfig.textAccent} font-bold`
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  Factory / Plant Wide
                </button>
                <button
                  type="button"
                  onClick={() => setScope("EMPLOYEE")}
                  className={`p-2.5 rounded-lg border font-semibold text-xs transition-all ${
                    scope === "EMPLOYEE"
                      ? `${themeConfig.borderAccent} ${themeConfig.bgSoft} ${themeConfig.textAccent} font-bold`
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  Individual Worker
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Original Statutory Day Off
                </label>
                <input
                  type="date"
                  value={originalDate}
                  onChange={(e) => setOriginalDate(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Designated Working Day
                </label>
                <input
                  type="date"
                  value={swappedDate}
                  onChange={(e) => setSwappedDate(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Reason / Customer Demand Reference
              </label>
              <textarea
                rows={2}
                required
                placeholder="e.g. Surge in delivery order, swapping Saturday with Friday..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-4 py-1.5 font-semibold text-white ${themeConfig.bgButton} rounded-lg shadow-xs transition-all`}
              >
                Create Substitution
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
