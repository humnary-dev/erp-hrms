"use client";

import React, { useState } from "react";
import { Calendar } from "lucide-react";
import { RosterConflictReportScreen } from "@/components/roster/RosterConflictReportScreen";
import { ShiftAssignmentModal } from "@/components/roster/ShiftAssignmentModal";
import { useShiftTypes, useRosterGrid, useCreateRosterEntry } from "@/hooks/useRoster";
import StatusToast from "@/components/ui/StatusToast";

export default function RosterConflictsPage() {
  const today = new Date();
  const dateFrom = today.toISOString().split("T")[0];
  const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  const dateTo = nextWeek.toISOString().split("T")[0];

  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(dateFrom);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const { data: shiftTypes = [] } = useShiftTypes();
  const { data: gridData } = useRosterGrid({
    date_from: dateFrom,
    date_to: dateTo,
  });

  const createEntryMutation = useCreateRosterEntry();

  const employees = gridData?.employees || [];
  const activeEmployee = employees.find((e) => e.employee_id === selectedEmpId) || null;

  const handleOpenAssign = (empId: string, date: string) => {
    setSelectedEmpId(empId);
    setSelectedDate(date);
  };

  const handleSaveShift = async (data: {
    employeeId: string;
    shiftDate: string;
    shiftTypeId: string;
    otHours?: number;
    otReason?: string;
    allowNightStreakOverride?: boolean;
  }) => {
    try {
      await createEntryMutation.mutateAsync({
        employee_id: data.employeeId,
        shift_date: data.shiftDate,
        shift_type_id: data.shiftTypeId,
        ot_hours: data.otHours,
        ot_reason: data.otReason,
        allow_night_streak_override: data.allowNightStreakOverride,
      });
      setToastMessage({ text: "Conflict resolved successfully!", type: "success" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update shift";
      setToastMessage({ text: message, type: "error" });
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 max-w-[1600px] mx-auto pb-24">
      {/* Toast Notification */}
      {toastMessage && (
        <StatusToast
          message={toastMessage.text}
          variant={toastMessage.type}
          onDismiss={() => setToastMessage(null)}
        />
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            CBA Constraint & Conflict Report
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real-time compliance monitoring for statutory overtime caps, minimum rest gaps, and unassigned staff.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl text-blue-700 dark:text-blue-300 font-bold text-xs">
            <Calendar className="w-4 h-4 text-blue-500" />
            <span>Active Range: {dateFrom} – {dateTo}</span>
          </div>
        </div>
      </div>

      {/* Conflicts Screen Component */}
      <RosterConflictReportScreen
        dateFrom={dateFrom}
        dateTo={dateTo}
        departmentId={undefined}
        onOpenAssignModal={handleOpenAssign}
      />

      {/* Resolution Modal */}
      {activeEmployee && (
        <ShiftAssignmentModal
          isOpen={Boolean(selectedEmpId)}
          onClose={() => setSelectedEmpId(null)}
          employee={activeEmployee}
          shiftTypes={shiftTypes}
          onSaveShift={handleSaveShift}
          isSaving={createEntryMutation.isPending}
          defaultDate={selectedDate}
        />
      )}
    </div>
  );
}
