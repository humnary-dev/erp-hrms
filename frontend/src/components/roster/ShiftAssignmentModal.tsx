"use client";

import React, { useState } from "react";
import { Calendar, Clock, X } from "lucide-react";
import { CBAConstraintGauge } from "./CBAConstraintGauge";
import type { ShiftTypeItemDTO, EmployeeRosterRowDTO } from "@/lib/api/types";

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
  const [shiftDate, setShiftDate] = useState<string>(defaultDate);
  const [selectedShiftTypeId, setSelectedShiftTypeId] = useState<string>(
    shiftTypes[0]?.id || ""
  );
  const [otHours, setOtHours] = useState<number>(0);
  const [otReason, setOtReason] = useState<string>("");
  const [allowOverride, setAllowOverride] = useState<boolean>(false);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-150 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center text-xs">
              {employee.emp_code.slice(-3)}
            </div>
            <div>
              <h3 className="text-base font-bold">{employee.full_name}</h3>
              <div className="text-xs text-slate-400 flex items-center gap-2">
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
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Layout: Form on Left, CBA Compliance Gauge on Right */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 py-4">
          {/* Left: Assignment Form (3 cols) */}
          <form id="shift-assignment-form" onSubmit={handleSubmit} className="md:col-span-3 space-y-4 text-xs">
            {/* Shift Date */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-500" />
                Shift Date
              </label>
              <input
                type="date"
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium"
              />
            </div>

            {/* Shift Type Selection */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Shift Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {shiftTypes.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedShiftTypeId(st.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all ${
                      selectedShiftTypeId === st.id
                        ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 shadow-sm"
                        : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full mt-0.5 shrink-0"
                      style={{ backgroundColor: st.color_hex || "#94A3B8" }}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100">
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
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-purple-500" />
                    Additional Overtime (Hours)
                  </label>
                  <span className="font-extrabold text-purple-600 dark:text-purple-400">
                    +{otHours}h OT
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2, 3, 4].map((hrs) => (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => setOtHours(hrs)}
                      className={`flex-1 py-1.5 rounded-lg font-bold text-xs border transition-all ${
                        otHours === hrs
                          ? "bg-purple-600 text-white border-purple-600"
                          : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {hrs === 0 ? "0h" : `+${hrs}h`}
                    </button>
                  ))}
                </div>

                {otHours > 0 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      OT Reason / Task Description
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Line 2 emergency maintenance"
                      value={otReason}
                      onChange={(e) => setOtReason(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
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

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="shift-assignment-form"
            disabled={isSaving || !selectedShiftTypeId}
            className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-xl text-white bg-blue-600 hover:bg-blue-700 active:scale-95 disabled:opacity-50 shadow-sm transition-all"
          >
            {isSaving ? "Saving..." : "Save Assignment"}
          </button>
        </div>
      </div>
    </div>
  );
}
