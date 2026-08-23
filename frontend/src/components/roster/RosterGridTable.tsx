"use client";

import React from "react";
import { User, ShieldAlert } from "lucide-react";
import { RosterShiftCell } from "./RosterShiftCell";
import type { EmployeeRosterRowDTO, ShiftTypeItemDTO } from "@/lib/api/types";

interface RosterGridTableProps {
  employees: EmployeeRosterRowDTO[];
  weekDays: Array<{ date: string; dayName: string; dayNumber: number; isWeekend: boolean }>;
  shiftTypes: ShiftTypeItemDTO[];
  onUpdateShift: (employeeId: string, date: string, shiftTypeId: string, otHours: number) => Promise<void>;
  isLoading?: boolean;
}

export function RosterGridTable({
  employees,
  weekDays,
  shiftTypes,
  onUpdateShift,
  isLoading = false,
}: RosterGridTableProps) {
  // Compute daily shift counts for footer
  const shiftCountsByDay: Record<string, Record<string, number>> = {};
  for (const day of weekDays) {
    shiftCountsByDay[day.date] = {};
    for (const st of shiftTypes) {
      shiftCountsByDay[day.date][st.code] = 0;
    }
  }

  for (const emp of employees) {
    for (const day of weekDays) {
      const shift = emp.shifts[day.date];
      if (shift && shift.shift_code) {
        if (shiftCountsByDay[day.date][shift.shift_code] !== undefined) {
          shiftCountsByDay[day.date][shift.shift_code]++;
        }
      }
    }
  }

  if (isLoading) {
    return (
      <div className="w-full h-72 flex flex-col items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
        <div className="text-xs font-semibold text-slate-500">Loading roster schedule...</div>
      </div>
    );
  }

  if (employees.length === 0) {
    return (
      <div className="w-full h-72 flex flex-col items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center">
        <User className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-2" />
        <div className="text-sm font-bold text-slate-700 dark:text-slate-300">No active employees found</div>
        <div className="text-xs text-slate-500 max-w-sm mt-1">
          Try clearing or broadening your department and plant filter parameters.
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          {/* Table Header */}
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800">
              {/* Sticky Employee Column */}
              <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800/90 py-3.5 px-4 font-bold text-slate-700 dark:text-slate-300 min-w-[220px] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                Employee Details
              </th>

              {/* 7 Days of the Week */}
              {weekDays.map((d) => (
                <th
                  key={d.date}
                  className={`py-3 px-2 text-center min-w-[95px] font-bold ${
                    d.isWeekend
                      ? "bg-slate-100/70 dark:bg-slate-800/40 text-amber-700 dark:text-amber-400"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <div className="uppercase text-[10px] tracking-wider text-slate-400">{d.dayName}</div>
                  <div className="text-sm font-extrabold mt-0.5">{d.dayNumber}</div>
                </th>
              ))}

              {/* Weekly OT Summary Column */}
              <th className="py-3 px-3 text-center min-w-[90px] font-bold text-slate-700 dark:text-slate-300">
                OT / Wk
              </th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {employees.map((emp) => {
              const otOverLimit = emp.weekly_ot_used > 8.0;

              return (
                <tr
                  key={emp.employee_id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group"
                >
                  {/* Sticky Employee Identity */}
                  <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/60 py-2.5 px-4 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center text-[10px] shrink-0">
                        {emp.emp_code.slice(-3)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-slate-100 truncate text-xs">
                          {emp.full_name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                          <span>{emp.emp_code}</span>
                          <span>•</span>
                          <span>{emp.department_name || "Factory"}</span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Day Shift Cells */}
                  {weekDays.map((d) => (
                    <td
                      key={d.date}
                      className={`p-1.5 text-center ${
                        d.isWeekend ? "bg-slate-50/50 dark:bg-slate-800/20" : ""
                      }`}
                    >
                      <RosterShiftCell
                        shift={emp.shifts[d.date]}
                        date={d.date}
                        employeeId={emp.employee_id}
                        shiftTypes={shiftTypes}
                        onUpdateShift={(shiftTypeId, otHours) =>
                          onUpdateShift(emp.employee_id, d.date, shiftTypeId, otHours)
                        }
                      />
                    </td>
                  ))}

                  {/* Weekly OT Summary Cell */}
                  <td className="py-2.5 px-3 text-center">
                    <div
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold ${
                        otOverLimit
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-300"
                          : emp.weekly_ot_used > 0
                          ? "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
                          : "text-slate-400"
                      }`}
                      title={otOverLimit ? "Exceeds 8.0h weekly OT cap!" : undefined}
                    >
                      {otOverLimit && <ShieldAlert className="w-3 h-3 text-rose-500 animate-pulse" />}
                      <span>{emp.weekly_ot_used ? `${emp.weekly_ot_used}h` : "—"}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>

          {/* Table Footer: Daily Headcount per Shift */}
          <tfoot>
            {shiftTypes
              .filter((st) => st.is_active && st.code !== "OFF")
              .slice(0, 3)
              .map((st) => (
                <tr
                  key={st.id}
                  className="bg-slate-50/90 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 font-semibold text-[11px]"
                >
                  <td className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-800 py-2 px-4 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] text-slate-600 dark:text-slate-400 flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: st.color_hex || "#94A3B8" }}
                    />
                    <span>{st.code} Headcount</span>
                  </td>
                  {weekDays.map((d) => (
                    <td key={d.date} className="py-2 px-2 text-center font-bold text-slate-700 dark:text-slate-300">
                      {shiftCountsByDay[d.date]?.[st.code] || 0}
                    </td>
                  ))}
                  <td className="text-center text-slate-400">—</td>
                </tr>
              ))}
          </tfoot>
        </table>
      </div>
    </div>
  );
}
