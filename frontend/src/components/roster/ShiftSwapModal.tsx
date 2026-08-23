"use client";

import React, { useState } from "react";
import { ArrowLeftRight, X, User } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useCreateSwap } from "@/hooks/useRoster";
import type { ShiftTypeItemDTO, EmployeeRosterRowDTO } from "@/lib/api/types";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import SearchableSelect from "@/components/ui/SearchableSelect";

interface ShiftSwapModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: EmployeeRosterRowDTO[];
  shiftTypes: ShiftTypeItemDTO[];
  onSuccessToast?: (msg: string) => void;
}

export function ShiftSwapModal({
  isOpen,
  onClose,
  employees,
  shiftTypes,
  onSuccessToast,
}: ShiftSwapModalProps) {
  const { themeConfig } = useThemeConfig();
  const [targetEmpId, setTargetEmpId] = useState<string>(employees[0]?.employee_id || "");
  const [requesterDate, setRequesterDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [targetDate, setTargetDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [requesterShiftId, setRequesterShiftId] = useState<string>(
    shiftTypes[0]?.id || ""
  );
  const [targetShiftId, setTargetShiftId] = useState<string>(
    shiftTypes[1]?.id || shiftTypes[0]?.id || ""
  );
  const [reason, setReason] = useState<string>("");

  const createSwapMutation = useCreateSwap();

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetEmpId || !requesterShiftId || !targetShiftId) return;

    try {
      await createSwapMutation.mutateAsync({
        target_id: targetEmpId,
        requester_date: requesterDate,
        target_date: targetDate,
        requester_shift_id: requesterShiftId,
        target_shift_id: targetShiftId,
        reason: reason.trim() || "Shift trade requested",
      });
      onSuccessToast?.("Shift swap request created successfully!");
      onClose();
    } catch {
      // Handled
    }
  };

  const employeeOptions = employees.map((emp) => ({
    id: emp.employee_id,
    label: `${emp.emp_code} — ${emp.full_name}`,
    sublabel: emp.department_name || "Factory",
  }));

  const shiftOptions = shiftTypes.map((st) => ({
    id: st.id,
    label: `${st.code} — ${st.name}`,
    sublabel: st.start_time ? `${st.start_time.slice(0, 5)} - ${st.end_time?.slice(0, 5)}` : "Rest Day",
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-[95vw] sm:w-[85vw] lg:w-[70vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col">
        {/* Banded Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} flex items-center justify-center font-bold`}>
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Request Shift Trade</h3>
              <p className="text-[10px] text-slate-400">Initiate a peer shift swap subject to supervisor approval.</p>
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
          {/* Target Peer Employee */}
          <div>
            <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-500" />
              Swap With Employee
            </label>
            <SearchableSelect
              options={employeeOptions}
              value={targetEmpId}
              onChange={setTargetEmpId}
              placeholder="Search peer employee..."
            />
          </div>

          {/* Requester's Shift to Give Away */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2">
            <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              1. Your Assigned Shift (To Give Away)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Your Shift Date
                </label>
                <input
                  type="date"
                  value={requesterDate}
                  onChange={(e) => setRequesterDate(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Your Current Shift
                </label>
                <SearchableSelect
                  options={shiftOptions}
                  value={requesterShiftId}
                  onChange={setRequesterShiftId}
                  placeholder="Select shift..."
                />
              </div>
            </div>
          </div>

          {/* Target Peer's Shift to Take Over */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2">
            <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              2. Peer&apos;s Shift (To Take Over)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Peer&apos;s Shift Date
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Target Shift Pattern
                </label>
                <SearchableSelect
                  options={shiftOptions}
                  value={targetShiftId}
                  onChange={setTargetShiftId}
                  placeholder="Select shift..."
                />
              </div>
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Swap Reason / Note
            </label>
            <input
              type="text"
              placeholder="e.g. Family appointment on Wednesday..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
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
              disabled={createSwapMutation.isPending}
              className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg text-white ${themeConfig.bgButton} active:scale-95 disabled:opacity-50 shadow-xs transition-all`}
            >
              {createSwapMutation.isPending ? "Creating Request..." : "Submit Swap Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
