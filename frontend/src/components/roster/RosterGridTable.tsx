"use client";

import React from "react";
import { User, ShieldAlert, Loader2 } from "lucide-react";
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
      <div className="w-full h-72 flex flex-col items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <Loader2 className="w-6 h-6 text-slate-400 animate-spin mb-2" />
        <div className="text-xs font-semibold text-slate-500">Loading roster schedule...</div>
      </div>
    );
  }

  if (employees.length === 0) {
    return (
      <div className="w-full h-72 flex flex-col items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center">
        <div className="w-10 h-10 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-2">
          <User className="w-5 h-5" />
        </div>
        <div className="text-xs font-bold text-slate-700 dark:text-slate-300">No active employees found</div>
        <div className="text-[11px] text-slate-400 max-w-sm mt-0.5">
          Try clearing or broadening your department filter parameters.
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto relative">
        <table className="w-full border-collapse text-left text-xs">
          {/* Table Header */}
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              {/* Sticky Employee Column */}
              <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-950/90 py-3 px-4 font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 min-w-[220px] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)]">
                Employee Details
              </th>

              {/* 7 Days of the Week */}
              {weekDays.map((d) => (
                <th
                  key={d.date}
                  className={`py-2.5 px-2 text-center min-w-[95px] font-bold ${
                    d.isWeekend
                      ? "bg-amber-50/50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <div className="uppercase text-[10px] font-mono text-slate-400 tracking-wider">{d.dayName}</div>
                  <div className="text-xs font-bold mt-0.5">{d.dayNumber}</div>
                </th>
              ))}

              {/* Weekly OT Summary Column */}
              <th className="py-3 px-3 text-center min-w-[90px] font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
                  <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/60 py-2.5 px-4 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono font-bold flex items-center justify-center text-[10px] shrink-0">
                        {emp.emp_code.slice(-3)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 truncate text-xs">
                          {emp.full_name}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono truncate flex items-center gap-1.5 mt-0.5">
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
                      className={`p-1 text-center ${
                        d.isWeekend ? "bg-amber-50/20 dark:bg-amber-950/10" : ""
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
                  <td className="py-2 px-3 text-center">
                    <div
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                        otOverLimit
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                          : emp.weekly_ot_used > 0
                          ? "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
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
                  className="bg-slate-50/90 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 text-[11px]"
                >
                  <td className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-950 py-2 px-4 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)] text-slate-600 dark:text-slate-400 flex items-center gap-2 font-mono">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: st.color_hex || "#94A3B8" }}
                    />
                    <span>{st.code} Headcount</span>
                  </td>
                  {weekDays.map((d) => (
                    <td key={d.date} className="py-2 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                      {shiftCountsByDay[d.date]?.[st.code] || 0}
                    </td>
                  ))}
                  <td className="text-center text-slate-400 font-mono">—</td>
                </tr>
              ))}
          </tfoot>
        </table>
      </div>
    </div>
  );
}
