"use client";

import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Send,
  Users,
  Filter,
} from "lucide-react";
import type { ShiftTypeItemDTO } from "@/lib/api/types";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import SearchableSelect from "@/components/ui/SearchableSelect";

interface RosterToolbarProps {
  currentWeekStart: string; // "YYYY-MM-DD"
  currentWeekEnd: string;   // "YYYY-MM-DD"
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onToday: () => void;
  departments: Array<{ id: string; name: string }>;
  selectedDepartment: string;
  onSelectDepartment: (deptId: string) => void;
  shiftTypes: ShiftTypeItemDTO[];
  selectedShiftType: string;
  onSelectShiftType: (code: string) => void;
  viewMode?: "grid" | "list" | "calendar";
  onChangeViewMode?: (mode: "grid" | "list" | "calendar") => void;
  onOpenBulkAssign: () => void;
  onOpenPublish: () => void;
  isPublishing?: boolean;
}

export function RosterToolbar({
  currentWeekStart,
  currentWeekEnd,
  onPrevWeek,
  onNextWeek,
  onToday,
  departments,
  selectedDepartment,
  onSelectDepartment,
  shiftTypes,
  selectedShiftType,
  onSelectShiftType,
  onOpenBulkAssign,
  onOpenPublish,
  isPublishing = false,
}: RosterToolbarProps) {
  const { themeConfig } = useThemeConfig();

  // Format week range label: e.g. "21 Jul – 27 Jul 2026"
  const formatWeekRange = () => {
    try {
      const d1 = new Date(currentWeekStart);
      const d2 = new Date(currentWeekEnd);
      const opt: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
      return `${d1.toLocaleDateString("en-US", opt)} – ${d2.toLocaleDateString("en-US", { ...opt, year: "numeric" })}`;
    } catch {
      return `${currentWeekStart} to ${currentWeekEnd}`;
    }
  };

  const departmentOptions = [
    { id: "", label: "All Departments" },
    ...departments.map((d) => ({ id: d.id, label: d.name })),
  ];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-4">
      {/* Top Row: Week Switcher & Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Week navigation */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-1 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onPrevWeek}
              className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300 transition-colors"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToday}
              className="px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 rounded transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={onNextWeek}
              className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300 transition-colors"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border font-bold text-xs ${themeConfig.bgSoft} ${themeConfig.textAccent} ${themeConfig.borderAccent}`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{formatWeekRange()}</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenBulkAssign}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-lg border border-slate-200 dark:border-slate-700 transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-slate-500" />
            <span>Bulk Assign</span>
          </button>

          <button
            type="button"
            disabled={isPublishing}
            onClick={onOpenPublish}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 ${themeConfig.bgButton} active:scale-95 text-white font-semibold text-xs rounded-lg shadow-xs transition-all disabled:opacity-50`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isPublishing ? "Publishing..." : "Publish Roster"}</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Filters (Department & Shift Type Pills) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          {/* Department Select */}
          <div className="flex items-center gap-2 min-w-[200px]">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <div className="flex-1">
              <SearchableSelect
                options={departmentOptions}
                value={selectedDepartment}
                onChange={onSelectDepartment}
                placeholder="All Departments"
                className="text-xs"
              />
            </div>
          </div>

          {/* Shift Type Quick Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onSelectShiftType("")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                selectedShiftType === ""
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              All Shifts
            </button>
            {shiftTypes.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectShiftType(st.code)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  selectedShiftType === st.code
                    ? `${themeConfig.ringFocus} ring-2 bg-slate-100 dark:bg-slate-800`
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: st.color_hex || "#94A3B8" }}
                />
                <span>{st.code}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
