"use client";

import React, { useState, useRef, useEffect } from "react";
import { Clock, Lock, Moon, Coffee } from "lucide-react";
import type { DayShiftInfoDTO, ShiftTypeItemDTO } from "@/lib/api/types";

interface RosterShiftCellProps {
  shift?: DayShiftInfoDTO;
  date: string;
  employeeId?: string;
  shiftTypes: ShiftTypeItemDTO[];
  onUpdateShift: (shiftTypeId: string, otHours: number) => Promise<void>;
  disabled?: boolean;
}

export function RosterShiftCell({
  shift,
  date,
  shiftTypes,
  onUpdateShift,
  disabled = false,
}: RosterShiftCellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const isLocked = shift?.status === "LOCKED";
  const isDraft = shift?.status === "DRAFT";
  const isOff = shift?.is_off || shift?.shift_code === "OFF";
  const isNight = shift?.is_night;
  const isOT = (shift?.ot_hours ?? 0) > 0;

  // Visual badges based on shift code and type
  const getBadgeStyle = () => {
    if (!shift || !shift.shift_code) {
      return "border-dashed border-slate-300 dark:border-slate-600 text-slate-400 bg-transparent hover:border-blue-400";
    }
    if (isOff) {
      return "bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700";
    }
    if (shift.shift_code === "SUSP") {
      return "bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-300";
    }
    if (isNight || shift.shift_code.startsWith("C") || shift.shift_code.startsWith("NS")) {
      return "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800";
    }
    if (shift.shift_code.startsWith("B")) {
      return "bg-sky-100 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-800";
    }
    // Morning A1 / MS
    return "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800";
  };

  const handleSelectShift = async (st: ShiftTypeItemDTO) => {
    try {
      setIsUpdating(true);
      await onUpdateShift(st.id, shift?.ot_hours ?? 0);
      setIsOpen(false);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleOT = async (hours: number) => {
    if (!shift?.entry_id) return;
    const currentShiftType = shiftTypes.find((s) => s.code === shift.shift_code);
    if (!currentShiftType) return;
    try {
      setIsUpdating(true);
      await onUpdateShift(currentShiftType.id, hours);
      setIsOpen(false);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="relative flex justify-center items-center w-full min-h-[44px]">
      <button
        type="button"
        disabled={disabled || isLocked || isUpdating}
        onClick={() => !isLocked && setIsOpen(!isOpen)}
        className={`w-full py-1 px-1.5 rounded-lg text-xs font-semibold flex flex-col items-center justify-center transition-all shadow-sm ${getBadgeStyle()} ${
          isLocked ? "cursor-not-allowed opacity-80" : "cursor-pointer hover:shadow-md active:scale-95"
        }`}
        title={`${shift?.shift_name ?? "Unassigned"}${shift?.ot_hours ? ` (${shift.ot_hours}h OT)` : ""}`}
      >
        <div className="flex items-center gap-1">
          {isNight && <Moon className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />}
          {isOff && <Coffee className="w-3 h-3 text-slate-400" />}
          {isLocked && <Lock className="w-3 h-3 text-slate-400" />}
          <span>{shift?.shift_code || "—"}</span>
        </div>

        {isOT && (
          <span className="mt-0.5 px-1 py-0.2 bg-purple-200 dark:bg-purple-900/60 text-purple-800 dark:text-purple-300 rounded text-[10px] font-bold leading-tight">
            +{shift?.ot_hours}h OT
          </span>
        )}

        {isDraft && (
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 absolute top-1 right-1" title="Draft (Unpublished)" />
        )}
      </button>

      {/* Quick Shift Edit Popover */}
      {isOpen && (
        <div
          ref={popoverRef}
          className="absolute z-50 top-12 left-0 w-56 p-3 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wider">
            Assign Shift ({date})
          </div>

          <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
            {shiftTypes.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => handleSelectShift(st)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  shift?.shift_code === st.code
                    ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: st.color_hex || "#94A3B8" }}
                  />
                  <span>{st.code} - {st.name}</span>
                </div>
                <span className="text-[10px] text-slate-400">
                  {st.start_time ? `${st.start_time.slice(0, 5)}` : "Off"}
                </span>
              </button>
            ))}
          </div>

          {/* OT Adjustment Quick Buttons */}
          {shift && !isOff && (
            <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
                <Clock className="w-3 h-3 text-purple-500" />
                Overtime Extension
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[0, 1, 2, 4].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => handleToggleOT(hrs)}
                    className={`py-1 rounded text-xs font-medium border ${
                      (shift?.ot_hours ?? 0) === hrs
                        ? "bg-purple-600 text-white border-purple-600"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {hrs === 0 ? "None" : `+${hrs}h`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
