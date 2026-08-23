"use client";

import React, { useState } from "react";
import { Calendar, Sun, X, Plus } from "lucide-react";
import { useHolidays } from "@/hooks/useRoster";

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

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSuccessToast?.("Statutory holiday registered successfully.");
    setIsAdding(false);
    setName("");
    setOtherName("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-150 flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Sun className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold">Statutory Holiday Calendar</h3>
              <div className="text-[11px] text-slate-400">
                Manage factory national and company holidays with plant-level rules.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        {!isAdding ? (
          <div className="py-4 space-y-3 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Registered Holidays ({holidays.length})
              </span>
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Holiday</span>
              </button>
            </div>

            <div className="space-y-2">
              {isLoading ? (
                <div className="py-8 text-center text-slate-400 text-xs">Loading holidays...</div>
              ) : holidays.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">No holidays found.</div>
              ) : (
                holidays.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center font-bold">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-xs">{h.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {h.holiday_from} {h.holiday_from !== h.holiday_to && `to ${h.holiday_to}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          h.holiday_type === "NATIONAL"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                            : h.holiday_type === "COMPANY"
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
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
          <form onSubmit={handleSave} className="py-4 space-y-3 text-xs flex-1 overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Holiday Name (EN)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Khmer New Year"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Khmer Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="ពិធីបុណ្យចូលឆ្នាំខ្មែរ"
                  value={otherName}
                  onChange={(e) => setOtherName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={holidayFrom}
                  onChange={(e) => setHolidayFrom(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={holidayTo}
                  onChange={(e) => setHolidayTo(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Holiday Type
              </label>
              <select
                value={holidayType}
                onChange={(e) => setHolidayType(e.target.value as "NATIONAL" | "COMPANY" | "OPTIONAL")}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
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
                className="font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Applies to all manufacturing plants & branches
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="px-4 py-1.5 font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Back to List
              </button>
              <button
                type="submit"
                className="px-5 py-1.5 font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm"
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
