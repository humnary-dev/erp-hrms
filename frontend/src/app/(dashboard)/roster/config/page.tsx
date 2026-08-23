"use client";

import React, { useState } from "react";
import { Sliders, Calendar } from "lucide-react";
import { ShiftTypeConfigModal } from "@/components/admin/ShiftTypeConfigModal";
import { HolidayCalendarModal } from "@/components/admin/HolidayCalendarModal";
import { useShiftTypes, useHolidays } from "@/hooks/useRoster";
import StatusToast from "@/components/ui/StatusToast";

export default function RosterConfigPage() {
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const { data: shiftTypes = [] } = useShiftTypes();
  const { data: holidays = [] } = useHolidays();

  return (
    <div className="flex-1 p-6 space-y-6 max-w-[1600px] mx-auto pb-24">
      {/* Toast Notification */}
      {toastMessage && (
        <StatusToast
          message={toastMessage.text}
          variant={toastMessage.type}
          onDismiss={() => setToastMessage(null)}
        />
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Shift & Holiday Configuration
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configure shift type segments, working hour windows, grace periods, and national statutory holidays.
          </p>
        </div>
      </div>

      {/* Grid of Config Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Shift Types Config Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                <Sliders className="w-5 h-5" />
              </div>
              <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300">
                {shiftTypes.length} Configured
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-4">
              Shift Types & Segments
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Define standard rotating shifts (Morning, Afternoon, Night), start/end times, night differential thresholds, and grace periods.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">
              e.g. A1 (08:00 - 17:00), C3 (20:00 - 04:00)
            </span>
            <button
              type="button"
              onClick={() => setIsShiftModalOpen(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
            >
              Manage Shifts
            </button>
          </div>
        </div>

        {/* Holiday Calendar Config Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                <Calendar className="w-5 h-5" />
              </div>
              <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300">
                {holidays.length} Holidays
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-4">
              Statutory Holiday Calendar
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Maintain Cambodian government national holidays and factory company shutdown periods with plant-level rules.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">
              National, Company, and Optional Holidays
            </span>
            <button
              type="button"
              onClick={() => setIsHolidayModalOpen(true)}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
            >
              Manage Calendar
            </button>
          </div>
        </div>
      </div>

      {/* Shift Type Modal */}
      <ShiftTypeConfigModal
        isOpen={isShiftModalOpen}
        onClose={() => setIsShiftModalOpen(false)}
        onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
      />

      {/* Holiday Calendar Modal */}
      <HolidayCalendarModal
        isOpen={isHolidayModalOpen}
        onClose={() => setIsHolidayModalOpen(false)}
        onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
      />
    </div>
  );
}
