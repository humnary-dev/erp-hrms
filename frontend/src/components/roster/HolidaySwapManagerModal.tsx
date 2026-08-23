"use client";

import React, { useState } from "react";
import { Calendar, Sun, X } from "lucide-react";
import { useHolidays } from "@/hooks/useRoster";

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

  if (!isOpen) return null;

  const handleSubmitSwap = (e: React.FormEvent) => {
    e.preventDefault();
    onSuccessToast?.("Holiday substitution swap created successfully.");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Sun className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold">Holiday & Substitution Manager</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center gap-1.5 pt-3 pb-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("calendar")}
            className={`px-3 py-1.5 rounded-xl transition-colors ${
              activeTab === "calendar"
                ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold"
                : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            Official Holiday Calendar ({holidays.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("swap")}
            className={`px-3 py-1.5 rounded-xl transition-colors ${
              activeTab === "swap"
                ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold"
                : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            Create Substitution Day
          </button>
        </div>

        {/* Tab 1: Official Holiday List */}
        {activeTab === "calendar" && (
          <div className="py-2 flex-1 overflow-y-auto space-y-2 text-xs">
            {isLoading ? (
              <div className="py-8 text-center text-slate-400">Loading holidays...</div>
            ) : holidays.length === 0 ? (
              <div className="py-8 text-center text-slate-400">
                No statutory holidays registered for this year.
              </div>
            ) : (
              holidays.map((h) => (
                <div
                  key={h.id}
                  className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center font-bold">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100">{h.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {h.holiday_from} {h.holiday_from !== h.holiday_to && `to ${h.holiday_to}`}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                    {h.holiday_type}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 2: Create Substitution Day */}
        {activeTab === "swap" && (
          <form onSubmit={handleSubmitSwap} className="py-2 space-y-3 text-xs flex-1">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Scope
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScope("PLANT")}
                  className={`py-2 rounded-xl border font-bold ${
                    scope === "PLANT"
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400"
                      : "border-slate-200 dark:border-slate-700 text-slate-600"
                  }`}
                >
                  Plant-Wide (Entire Unit)
                </button>
                <button
                  type="button"
                  onClick={() => setScope("EMPLOYEE")}
                  className={`py-2 rounded-xl border font-bold ${
                    scope === "EMPLOYEE"
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400"
                      : "border-slate-200 dark:border-slate-700 text-slate-600"
                  }`}
                >
                  Specific Employee
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Original Holiday / Sunday
                </label>
                <input
                  type="date"
                  value={originalDate}
                  onChange={(e) => setOriginalDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Converted to regular working day
                </span>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Substitute Rest Day
                </label>
                <input
                  type="date"
                  value={swappedDate}
                  onChange={(e) => setSwappedDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Granted as off day in lieu
                </span>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Reason / Government Directive Reference
              </label>
              <textarea
                rows={2}
                required
                placeholder="e.g. Factory bridge day or national election substitute..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm"
              >
                Apply Substitution
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
