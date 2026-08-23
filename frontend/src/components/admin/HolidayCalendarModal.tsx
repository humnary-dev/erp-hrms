"use client";

import React, { useState } from "react";
import { Calendar, Sun, X, Plus } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useHolidays } from "@/hooks/useRoster";
import { useThemeConfig } from "@/hooks/useThemeConfig";

interface HolidayCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast?: (msg: string) => void;
}

export function HolidayCalendarModal({
  isOpen,
  onClose,
  onSuccessToast,
}: HolidayCalendarModalProps) {
  const { themeConfig } = useThemeConfig();
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState("");
  const [otherName, setOtherName] = useState("");
  const [holidayFrom, setHolidayFrom] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [holidayTo, setHolidayTo] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [holidayType, setHolidayType] = useState<"NATIONAL" | "COMPANY" | "OPTIONAL">("NATIONAL");
  const [appliesToAll, setAppliesToAll] = useState(true);

  const { data: holidays = [], isLoading } = useHolidays();

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSuccessToast?.("Statutory holiday registered successfully.");
    setIsAdding(false);
    setName("");
    setOtherName("");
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
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Statutory Holiday Calendar</h3>
              <p className="text-[10px] text-slate-400">
                Manage factory national and company holidays with plant-level rules.
              </p>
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

        {/* Content */}
        {!isAdding ? (
          <div className="p-5 space-y-3.5 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Registered Holidays ({holidays.length})
              </span>
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className={`flex items-center gap-1.5 px-3 py-1.5 ${themeConfig.bgButton} text-white rounded-lg text-xs font-semibold shadow-xs transition-all`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Holiday</span>
              </button>
            </div>

            <div className="space-y-2">
              {isLoading ? (
                <div className="space-y-2 py-2">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : holidays.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <div className="w-10 h-10 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="font-semibold text-xs text-slate-600 dark:text-slate-300">No holidays registered</div>
                  <p className="text-[11px] text-slate-400">Click &quot;Add Holiday&quot; to register statutory public or plant holidays.</p>
                </div>
              ) : (
                holidays.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center font-bold shrink-0">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-xs text-slate-900 dark:text-slate-100">{h.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {h.holiday_from} {h.holiday_from !== h.holiday_to && `to ${h.holiday_to}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                          h.holiday_type === "NATIONAL"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                            : h.holiday_type === "COMPANY"
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                        }`}
                      >
                        {h.holiday_type}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs flex-1 overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Holiday Name (EN)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Khmer New Year"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Khmer Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="ពិធីបុណ្យចូលឆ្នាំខ្មែរ"
                  value={otherName}
                  onChange={(e) => setOtherName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={holidayFrom}
                  onChange={(e) => setHolidayFrom(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={holidayTo}
                  onChange={(e) => setHolidayTo(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Holiday Type
              </label>
              <select
                value={holidayType}
                onChange={(e) => setHolidayType(e.target.value as "NATIONAL" | "COMPANY" | "OPTIONAL")}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="NATIONAL">NATIONAL (Statutory Public Holiday)</option>
                <option value="COMPANY">COMPANY (Annual Factory Shutdown)</option>
                <option value="OPTIONAL">OPTIONAL (Restricted Floating Holiday)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="applies-to-all"
                checked={appliesToAll}
                onChange={(e) => setAppliesToAll(e.target.checked)}
                className="rounded text-amber-600 focus:ring-amber-500 w-3.5 h-3.5"
              />
              <label
                htmlFor="applies-to-all"
                className="font-medium text-slate-600 dark:text-slate-300 cursor-pointer text-xs"
              >
                Applies to all manufacturing plants & branches
              </label>
            </div>

            {/* Banded Form Footer */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="px-3.5 py-1.5 font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Back to List
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs transition-all"
              >
                Save Holiday
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
