"use client";

import React, { useState } from "react";
import { Calendar, Clock, X } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { CBAConstraintGauge } from "./CBAConstraintGauge";
import type { ShiftTypeItemDTO, EmployeeRosterRowDTO } from "@/lib/api/types";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import DateInput from "@/components/ui/DateInput";

interface ShiftAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: EmployeeRosterRowDTO | null;
  shiftTypes: ShiftTypeItemDTO[];
  onSaveShift: (data: {
    employeeId: string;
    shiftDate: string;
    shiftTypeId: string;
    otHours?: number;
    otReason?: string;
    allowNightStreakOverride?: boolean;
  }) => Promise<void>;
  isSaving: boolean;
  defaultDate?: string;
}

export function ShiftAssignmentModal({
  isOpen,
  onClose,
  employee,
  shiftTypes,
  onSaveShift,
  isSaving,
  defaultDate = new Date().toISOString().split("T")[0],
}: ShiftAssignmentModalProps) {
  const { themeConfig } = useThemeConfig();
  const [shiftDate, setShiftDate] = useState<string>(defaultDate);
  const [selectedShiftTypeId, setSelectedShiftTypeId] = useState<string>(
    shiftTypes[0]?.id || ""
  );
  const [otHours, setOtHours] = useState<number>(0);
  const [otReason, setOtReason] = useState<string>("");
  const [allowOverride, setAllowOverride] = useState<boolean>(false);

  useScrollLock(isOpen);

  if (!isOpen || !employee) return null;

  const selectedShiftType = shiftTypes.find((s) => s.id === selectedShiftTypeId);
  const simulatedWeeklyOt = (employee.weekly_ot_used || 0) + (otHours || 0);
  const simulatedMonthlyOt = (employee.monthly_ot_used || 0) + (otHours || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShiftTypeId) return;

    await onSaveShift({
      employeeId: employee.employee_id,
      shiftDate,
      shiftTypeId: selectedShiftTypeId,
      otHours: otHours > 0 ? otHours : undefined,
      otReason: otReason.trim() ? otReason : undefined,
      allowNightStreakOverride: allowOverride,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col">
        {/* Banded Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} font-mono font-bold flex items-center justify-center text-xs`}>
              {employee.emp_code.slice(-3)}
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{employee.full_name}</h3>
              <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                <span>{employee.emp_code}</span>
                <span>•</span>
                <span>{employee.department_name || "Factory"}</span>
                <span>•</span>
                <span>{employee.position_name || "Staff"}</span>
              </div>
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

        {/* Content Layout: Form on Left, CBA Compliance Gauge on Right */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 p-5 flex-1 overflow-y-auto">
          {/* Left: Assignment Form (3 cols) */}
          <form id="shift-assignment-form" onSubmit={handleSubmit} className="md:col-span-3 space-y-4 text-xs">
            {/* Shift Date */}
            <div>
              <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-500" />
                Shift Date
              </label>
              <DateInput
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                required
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
              />
            </div>

            {/* Shift Type Selection */}
            <div>
              <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Shift Type
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {shiftTypes.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedShiftTypeId(st.id)}
                    className={`p-2.5 rounded-lg border text-left flex items-start gap-2.5 transition-all ${
                      selectedShiftTypeId === st.id
                        ? `${themeConfig.borderAccent} ${themeConfig.bgSoft} shadow-xs`
                        : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                      style={{ backgroundColor: st.color_hex || "#94A3B8" }}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                        {st.code} - {st.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {st.start_time ? `${st.start_time.slice(0, 5)} - ${st.end_time?.slice(0, 5)}` : "Rest Day"}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Overtime (if shift is not OFF) */}
            {selectedShiftType?.code !== "OFF" && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-purple-500" />
                    Additional Overtime (Hours)
                  </label>
                  <span className="font-mono font-bold text-xs text-purple-600 dark:text-purple-400">
                    +{otHours}h OT
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2, 3, 4].map((hrs) => (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => setOtHours(hrs)}
                      className={`flex-1 py-1 rounded-md font-mono font-bold text-xs border transition-all ${
                        otHours === hrs
                          ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                          : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                      }`}
                    >
                      {hrs === 0 ? "0h" : `+${hrs}h`}
                    </button>
                  ))}
                </div>

                {otHours > 0 && (
                  <div>
                    <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      OT Reason / Task Description
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Emergency batch completion"
                      value={otReason}
                      onChange={(e) => setOtReason(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-xs"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Night Streak Warning Override Toggle */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="allow-night-override"
                checked={allowOverride}
                onChange={(e) => setAllowOverride(e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
              />
              <label
                htmlFor="allow-night-override"
                className="text-[11px] text-slate-600 dark:text-slate-400 font-medium cursor-pointer"
              >
                Allow override for night shift streak warnings (with authorization)
              </label>
            </div>
          </form>

          {/* Right: Live CBA Constraint Gauge (2 cols) */}
          <div className="md:col-span-2">
            <CBAConstraintGauge
              weeklyOtHours={simulatedWeeklyOt}
              monthlyOtHours={simulatedMonthlyOt}
              restGapHours={14}
              consecutiveNightShifts={selectedShiftType?.night_shift_start ? 1 : 0}
              consecutiveWorkDays={1}
            />
          </div>
        </div>

        {/* Banded Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="shift-assignment-form"
            disabled={isSaving || !selectedShiftTypeId}
            className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg text-white ${themeConfig.bgButton} active:scale-95 disabled:opacity-50 shadow-xs transition-all`}
          >
            {isSaving ? "Saving..." : "Save Assignment"}
          </button>
        </div>
      </div>
    </div>
  );
}
