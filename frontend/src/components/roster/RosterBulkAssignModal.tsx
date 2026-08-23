"use client";

import React, { useState } from "react";
import { Users, X } from "lucide-react";
import type { ShiftTypeItemDTO, EmployeeRosterRowDTO } from "@/lib/api/types";

interface RosterBulkAssignModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmBulkAssign: (data: {
    employeeIds: string[];
    dateFrom: string;
    dateTo: string;
    shiftTypeId: string;
    offDayOfWeek?: number;
    allowNightStreakOverride: boolean;
  }) => Promise<void>;
  isSubmitting: boolean;
  employees: EmployeeRosterRowDTO[];
  shiftTypes: ShiftTypeItemDTO[];
  defaultDateFrom: string;
  defaultDateTo: string;
}

export function RosterBulkAssignModal({
  isOpen,
  onClose,
  onConfirmBulkAssign,
  isSubmitting,
  employees,
  shiftTypes,
  defaultDateFrom,
  defaultDateTo,
}: RosterBulkAssignModalProps) {
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>(employees.map((e) => e.employee_id));
  const [dateFrom, setDateFrom] = useState(defaultDateFrom);
  const [dateTo, setDateTo] = useState(defaultDateTo);
  const [selectedShiftTypeId, setSelectedShiftTypeId] = useState<string>(shiftTypes[0]?.id || "");
  const [offDay, setOffDay] = useState<number>(0); // 0 = Sunday
  const [allowOverride] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleToggleEmployee = (id: string) => {
    setSelectedEmpIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleAll = () => {
    if (selectedEmpIds.length === employees.length) {
      setSelectedEmpIds([]);
    } else {
      setSelectedEmpIds(employees.map((e) => e.employee_id));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEmpIds.length === 0 || !selectedShiftTypeId) return;
    await onConfirmBulkAssign({
      employeeIds: selectedEmpIds,
      dateFrom,
      dateTo,
      shiftTypeId: selectedShiftTypeId,
      offDayOfWeek: offDay,
      allowNightStreakOverride: allowOverride,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <Users className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold">Bulk Assign Shift Pattern</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-4 text-xs">
          {/* Shift Type Selection */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Target Shift Pattern
            </label>
            <select
              value={selectedShiftTypeId}
              onChange={(e) => setSelectedShiftTypeId(e.target.value)}
              required
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {shiftTypes.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.code} — {st.name} ({st.start_time ? `${st.start_time.slice(0, 5)} to ${st.end_time?.slice(0, 5)}` : "Rest Day"})
                </option>
              ))}
            </select>
          </div>

          {/* Date Range Selection */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium"
              />
            </div>
          </div>

          {/* Weekly Off Day */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Weekly Rest Day (Auto-assigns OFF)
            </label>
            <select
              value={offDay}
              onChange={(e) => setOffDay(Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium"
            >
              <option value={0}>Sunday</option>
              <option value={1}>Monday</option>
              <option value={2}>Tuesday</option>
              <option value={3}>Wednesday</option>
              <option value={4}>Thursday</option>
              <option value={5}>Friday</option>
              <option value={6}>Saturday</option>
            </select>
          </div>

          {/* Target Employees Selector */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-slate-700 dark:text-slate-300">
                Selected Employees ({selectedEmpIds.length} of {employees.length})
              </label>
              <button
                type="button"
                onClick={handleToggleAll}
                className="text-blue-600 dark:text-blue-400 hover:underline font-semibold text-[11px]"
              >
                {selectedEmpIds.length === employees.length ? "Deselect All" : "Select All"}
              </button>
            </div>
            <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 bg-slate-50/50 dark:bg-slate-800/50">
              {employees.map((emp) => {
                const isChecked = selectedEmpIds.includes(emp.employee_id);
                return (
                  <label
                    key={emp.employee_id}
                    className="flex items-center gap-2 p-1.5 hover:bg-white dark:hover:bg-slate-700/60 rounded-lg cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleEmployee(emp.employee_id)}
                      className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                    />
                    <span className="font-bold">{emp.emp_code}</span>
                    <span className="truncate text-slate-600 dark:text-slate-300">{emp.full_name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || selectedEmpIds.length === 0}
              className="flex items-center gap-1.5 px-4 py-2 font-bold rounded-xl text-white bg-blue-600 hover:bg-blue-700 active:scale-95 disabled:opacity-50 shadow-sm transition-all"
            >
              {isSubmitting ? "Assigning..." : `Apply to ${selectedEmpIds.length} Employee(s)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
