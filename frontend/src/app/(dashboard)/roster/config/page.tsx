"use client";

import React, { useState } from "react";
import { Sliders, Calendar } from "lucide-react";
import { ShiftTypeConfigModal } from "@/components/admin/ShiftTypeConfigModal";
import { HolidayCalendarModal } from "@/components/admin/HolidayCalendarModal";
import { useShiftTypes, useHolidays } from "@/hooks/useRoster";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import StatusToast from "@/components/ui/StatusToast";

export default function RosterConfigPage() {
  const { themeConfig } = useThemeConfig();
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const { data: shiftTypes = [] } = useShiftTypes();
  const { data: holidays = [] } = useHolidays();

  return (
    <div className="space-y-5">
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
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            Shift & Holiday Configuration
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configure shift type segments, working hour windows, grace periods, and national statutory holidays.
          </p>
        </div>
      </div>

      {/* Grid of Config Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Shift Types Config Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <div className={`w-9 h-9 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} flex items-center justify-center font-bold`}>
                <Sliders className="w-4 h-4" />
              </div>
              <span className="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-md text-xs font-mono font-bold text-slate-600 dark:text-slate-300">
                {shiftTypes.length} Configured
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-3">
              Shift Types & Segments
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Define standard rotating shifts (Morning, Afternoon, Night), start/end times, night differential thresholds, and grace periods.
            </p>
          </div>

          <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-mono">
              e.g. A1 (08:00 - 17:00), NS-1 (20:00 - 04:00)
            </span>
            <button
              type="button"
              onClick={() => setIsShiftModalOpen(true)}
              className={`px-3.5 py-1.5 ${themeConfig.bgButton} active:scale-95 text-white text-xs font-semibold rounded-lg shadow-xs transition-all`}
            >
              Manage Shifts
            </button>
          </div>
        </div>

        {/* Holiday Calendar Config Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                <Calendar className="w-4 h-4" />
              </div>
              <span className="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-md text-xs font-mono font-bold text-slate-600 dark:text-slate-300">
                {holidays.length} Holidays
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-3">
              Statutory Holiday Calendar
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Maintain Cambodian government national holidays and factory company shutdown periods with plant-level rules.
            </p>
          </div>

          <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-mono">
              National, Company, and Optional Holidays
            </span>
            <button
              type="button"
              onClick={() => setIsHolidayModalOpen(true)}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-semibold rounded-lg shadow-xs transition-all"
            >
              Manage Holidays
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <ShiftTypeConfigModal
        isOpen={isShiftModalOpen}
        onClose={() => setIsShiftModalOpen(false)}
        onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
      />

      <HolidayCalendarModal
        isOpen={isHolidayModalOpen}
        onClose={() => setIsHolidayModalOpen(false)}
        onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
      />
    </div>
  );
}
