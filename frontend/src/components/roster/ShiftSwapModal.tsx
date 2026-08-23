"use client";

import React, { useState } from "react";
import { ArrowLeftRight, X, User } from "lucide-react";
import { useCreateSwap } from "@/hooks/useRoster";
import type { ShiftTypeItemDTO, EmployeeRosterRowDTO } from "@/lib/api/types";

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
      // Error handled
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold">Request Shift Swap</h3>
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
          {/* Target Peer Employee */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-500" />
              Swap With Employee
            </label>
            <select
              value={targetEmpId}
              onChange={(e) => setTargetEmpId(e.target.value)}
              required
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium"
            >
              {employees.map((emp) => (
                <option key={emp.employee_id} value={emp.employee_id}>
                  {emp.emp_code} - {emp.full_name} ({emp.department_name || "Factory"})
                </option>
              ))}
            </select>
          </div>

          {/* Dates & Shifts Matrix */}
          <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                My Shift Date
              </label>
              <input
                type="date"
                value={requesterDate}
                onChange={(e) => setRequesterDate(e.target.value)}
                required
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
              />
              <label className="block font-bold text-slate-700 dark:text-slate-300 mt-2 mb-1">
                My Current Shift
              </label>
              <select
                value={requesterShiftId}
                onChange={(e) => setRequesterShiftId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold"
              >
                {shiftTypes.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.code} - {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Target Shift Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                required
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
              />
              <label className="block font-bold text-slate-700 dark:text-slate-300 mt-2 mb-1">
                Proposed Shift
              </label>
              <select
                value={targetShiftId}
                onChange={(e) => setTargetShiftId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold"
              >
                {shiftTypes.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.code} - {st.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Swap Justification / Reason
            </label>
            <textarea
              rows={2}
              required
              placeholder="e.g. Family appointment on Wednesday..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createSwapMutation.isPending}
              className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-xl shadow-sm"
            >
              {createSwapMutation.isPending ? "Submitting..." : "Submit Swap Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
