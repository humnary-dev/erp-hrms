"use client";

import React, { useState } from "react";
import { Users, X } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import type { ShiftTypeItemDTO, EmployeeRosterRowDTO } from "@/lib/api/types";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import SearchableSelect from "@/components/ui/SearchableSelect";
import DateInput from "@/components/ui/DateInput";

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
  const { themeConfig } = useThemeConfig();
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>(employees.map((e) => e.employee_id));
  const [dateFrom, setDateFrom] = useState(defaultDateFrom);
  const [dateTo, setDateTo] = useState(defaultDateTo);
  const [selectedShiftTypeId, setSelectedShiftTypeId] = useState<string>(shiftTypes[0]?.id || "");
  const [offDay, setOffDay] = useState<number>(0); // 0 = Sunday
  const [allowOverride] = useState<boolean>(false);

  useScrollLock(isOpen);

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

  const shiftOptions = shiftTypes.map((st) => ({
    id: st.id,
    label: `${st.code} — ${st.name}`,
    sublabel: st.start_time ? `${st.start_time.slice(0, 5)} - ${st.end_time?.slice(0, 5)}` : "Rest Day",
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col">
        {/* Banded Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} flex items-center justify-center font-bold`}>
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Bulk Assign Shift Pattern</h3>
              <p className="text-[10px] text-slate-400">Assign rotating schedules to multiple employees at once.</p>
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Shift Type Selection via SearchableSelect */}
          <div>
            <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Target Shift Pattern
            </label>
            <SearchableSelect
              options={shiftOptions}
              value={selectedShiftTypeId}
              onChange={setSelectedShiftTypeId}
              placeholder="Select shift pattern..."
            />
          </div>

          {/* Date Range Selection */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Start Date
              </label>
              <DateInput
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                required
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                End Date
              </label>
              <DateInput
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                required
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Weekly Off Day */}
          <div>
            <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Weekly Rest Day (Auto-assigns OFF)
            </label>
            <select
              value={offDay}
              onChange={(e) => setOffDay(Number(e.target.value))}
              className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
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
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Selected Employees ({selectedEmpIds.length} of {employees.length})
              </label>
              <button
                type="button"
                onClick={handleToggleAll}
                className={`${themeConfig.textAccent} hover:underline font-semibold text-[11px]`}
              >
                {selectedEmpIds.length === employees.length ? "Deselect All" : "Select All"}
              </button>
            </div>
            <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg p-2 space-y-1 bg-slate-50/50 dark:bg-slate-800/50">
              {employees.map((emp) => {
                const isChecked = selectedEmpIds.includes(emp.employee_id);
                return (
                  <label
                    key={emp.employee_id}
                    className="flex items-center gap-2 p-1.5 hover:bg-white dark:hover:bg-slate-700/60 rounded-md cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleEmployee(emp.employee_id)}
                      className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                    />
                    <span className="font-mono font-bold text-xs">{emp.emp_code}</span>
                    <span className="truncate text-slate-600 dark:text-slate-300">{emp.full_name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Banded Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || selectedEmpIds.length === 0}
              className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg text-white ${themeConfig.bgButton} active:scale-95 disabled:opacity-50 shadow-xs transition-all`}
            >
              {isSubmitting ? "Assigning..." : `Apply to ${selectedEmpIds.length} Employee(s)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
