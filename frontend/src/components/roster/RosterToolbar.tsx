"use client";

import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Send,
  Users,
  Grid,
  List,
  Filter,
} from "lucide-react";
import type { ShiftTypeItemDTO } from "@/lib/api/types";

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
  viewMode: "grid" | "list" | "calendar";
  onChangeViewMode: (mode: "grid" | "list" | "calendar") => void;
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
  viewMode,
  onChangeViewMode,
  onOpenBulkAssign,
  onOpenPublish,
  isPublishing = false,
}: RosterToolbarProps) {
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

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-4">
      {/* Top Row: Week Switcher & Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Week navigation */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onPrevWeek}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToday}
              className="px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={onNextWeek}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl text-blue-700 dark:text-blue-300 font-bold text-sm">
            <Calendar className="w-4 h-4 text-blue-500" />
            <span>{formatWeekRange()}</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {/* View mode toggle */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => onChangeViewMode("grid")}
              className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                viewMode === "grid"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <Grid className="w-4 h-4" />
              <span className="hidden sm:inline">Grid</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode("list")}
              className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                viewMode === "list"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenBulkAssign}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs rounded-xl border border-slate-200 dark:border-slate-700 transition-colors"
          >
            <Users className="w-4 h-4 text-slate-500" />
            <span>Bulk Assign</span>
          </button>

          <button
            type="button"
            disabled={isPublishing}
            onClick={onOpenPublish}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-semibold text-xs rounded-xl shadow-sm transition-all"
          >
            <Send className="w-4 h-4" />
            <span>Publish Roster</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Filters (Department & Shift Type Pills) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          {/* Department Select */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={selectedDepartment}
              onChange={(e) => onSelectDepartment(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Shift Type Quick Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onSelectShiftType("")}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                selectedShiftType === ""
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
              }`}
            >
              All Shifts
            </button>
            {shiftTypes.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectShiftType(st.code)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  selectedShiftType === st.code
                    ? "ring-2 ring-blue-500 font-bold"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
                }`}
                style={{
                  backgroundColor: selectedShiftType === st.code ? `${st.color_hex}25` : undefined,
                  color: selectedShiftType === st.code ? st.color_hex : undefined,
                }}
              >
                <span
                  className="w-2 h-2 rounded-full"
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
