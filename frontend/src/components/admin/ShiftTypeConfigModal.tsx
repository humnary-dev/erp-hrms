"use client";

import React, { useState } from "react";
import { Sliders, X, Plus } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createShiftType } from "@/lib/api/roster";
import { rosterKeys, useShiftTypes } from "@/hooks/useRoster";
import type { ShiftTypeCreateReq } from "@/lib/api/types";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";

interface ShiftTypeConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast?: (msg: string) => void;
}

export function ShiftTypeConfigModal({
  isOpen,
  onClose,
  onSuccessToast,
}: ShiftTypeConfigModalProps) {
  const { themeConfig } = useThemeConfig();
  const [isCreating, setIsCreating] = useState(false);
  const shiftId = "00000000-0000-0000-0000-000000000001";
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [otherName, setOtherName] = useState("");
  const [chineseName, setChineseName] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [nightStart, setNightStart] = useState("");
  const [lateGrace, setLateGrace] = useState(15);
  const earlyLeaveGrace = 0;
  const [shiftPremium, setShiftPremium] = useState(0);
  const [colorHex, setColorHex] = useState("#3B82F6");

  const queryClient = useQueryClient();
  const { data: shiftTypes = [] } = useShiftTypes();

  const createMutation = useMutation({
    mutationFn: (req: ShiftTypeCreateReq) => createShiftType(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.shiftTypes() });
      setIsCreating(false);
      onSuccessToast?.("Shift type created successfully.");
    },
  });

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name) return;

    // Combine otherName (Khmer / Chinese) or format trilingual
    const fullOtherName = chineseName ? `${otherName} / ${chineseName}`.trim() : otherName;

    await createMutation.mutateAsync({
      shift_id: shiftId || "00000000-0000-0000-0000-000000000001",
      code: code.toUpperCase(),
      name,
      other_name: fullOtherName || undefined,
      start_time: startTime ? `${startTime}:00` : undefined,
      end_time: endTime ? `${endTime}:00` : undefined,
      night_shift_start: nightStart ? `${nightStart}:00` : undefined,
      late_grace_minutes: Number(lateGrace),
      early_leave_grace_minutes: Number(earlyLeaveGrace),
      shift_premium: Number(shiftPremium),
      color_hex: colorHex,
      is_ot_eligible: true,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-[95vw] sm:w-[85vw] lg:w-[70vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col">
        {/* Banded Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} flex items-center justify-center font-bold`}>
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Shift Types & Segments</h3>
              <p className="text-[10px] text-slate-400">
                Define work schedules, night differential windows, and grace periods.
              </p>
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

        {/* Existing Shift Types List */}
        {!isCreating && (
          <div className="p-5 space-y-3 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Shifts ({shiftTypes.length})
              </span>
              <button
                type="button"
                onClick={() => setIsCreating(true)}
                className={`flex items-center gap-1.5 px-3 py-1.5 ${themeConfig.bgButton} text-white rounded-lg text-xs font-semibold shadow-xs transition-all`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Shift Type</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {shiftTypes.map((st) => (
                <div
                  key={st.id}
                  className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: st.color_hex || "#94A3B8" }}
                      />
                      <span className="font-mono font-bold text-xs">{st.code}</span>
                      <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">{st.name}</span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-200/50 dark:border-slate-700/50">
                    <span>
                      {st.start_time ? `${st.start_time.slice(0, 5)} - ${st.end_time?.slice(0, 5)}` : "Rest Day"}
                    </span>
                    <span>Grace: {st.late_grace_minutes}m</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Create Form */}
        {isCreating && (
          <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs flex-1 overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Shift Code (e.g. A1, NS-1)
                </label>
                <input
                  type="text"
                  required
                  placeholder="A1"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-mono font-bold uppercase text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Shift Name (EN)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Morning Shift"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Trilingual Labels: Khmer & Chinese */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Khmer Name (KH)
                </label>
                <input
                  type="text"
                  placeholder="វេនព្រឹក"
                  value={otherName}
                  onChange={(e) => setOtherName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Chinese Name (ZH)
                </label>
                <input
                  type="text"
                  placeholder="早班"
                  value={chineseName}
                  onChange={(e) => setChineseName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Badge Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="w-8 h-8 rounded-lg border-0 cursor-pointer p-0"
                  />
                  <span className="font-mono text-slate-500">{colorHex}</span>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Late Grace Minutes
                </label>
                <input
                  type="number"
                  value={lateGrace}
                  onChange={(e) => setLateGrace(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700">
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Night Window Start
                </label>
                <input
                  type="time"
                  value={nightStart}
                  onChange={(e) => setNightStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Shift Premium ($)
                </label>
                <input
                  type="number"
                  value={shiftPremium}
                  onChange={(e) => setShiftPremium(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Banded Form Footer */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-3.5 py-1.5 font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Back to List
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className={`px-4 py-1.5 font-semibold text-white ${themeConfig.bgButton} rounded-lg shadow-xs transition-all`}
              >
                {createMutation.isPending ? "Creating..." : "Save Shift Type"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
