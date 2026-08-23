"use client";

import React, { useState, useMemo } from "react";
import {
  useRosterGrid,
  useShiftTypes,
  useRosterConflicts,
  useCreateRosterEntry,
  useBulkAssignRoster,
  usePublishRoster,
} from "@/hooks/useRoster";
import { useDepartmentTreeQuery } from "@/hooks/useOrgStructure";
import { RosterToolbar } from "@/components/roster/RosterToolbar";
import { RosterGridTable } from "@/components/roster/RosterGridTable";
import { RosterConflictBanner } from "@/components/roster/RosterConflictBanner";
import { RosterPublishModal } from "@/components/roster/RosterPublishModal";
import { RosterBulkAssignModal } from "@/components/roster/RosterBulkAssignModal";
import StatusToast from "@/components/ui/StatusToast";

// Helper: Get Monday of the current week as YYYY-MM-DD
function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(date.setDate(diff));
}

function formatDate(d: Date): string {
  return d.toISOString().split("T")[0];
}

export default function RosterPage() {
  // Current active week state (defaults to current week Monday -> Sunday)
  const [currentMonday, setCurrentMonday] = useState<Date>(() => getMonday(new Date()));
  const [selectedDept, setSelectedDept] = useState<string>("");
  const [selectedShiftType, setSelectedShiftType] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "list" | "calendar">("grid");

  // Modals state
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isBulkAssignModalOpen, setIsBulkAssignModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Compute 7 days of active week
  const weekDays = useMemo(() => {
    const days = [];
    const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    for (let i = 0; i < 7; i++) {
      const d = new Date(currentMonday);
      d.setDate(currentMonday.getDate() + i);
      const isWeekend = i === 5 || i === 6; // Sat, Sun
      days.push({
        date: formatDate(d),
        dayName: dayNames[i],
        dayNumber: d.getDate(),
        isWeekend,
      });
    }
    return days;
  }, [currentMonday]);

  const dateFrom = weekDays[0].date;
  const dateTo = weekDays[6].date;

  // React Query data
  const { data: shiftTypes = [] } = useShiftTypes();
  const { data: deptTree = [] } = useDepartmentTreeQuery();
  const {
    data: gridData,
    isLoading: isGridLoading,
  } = useRosterGrid({
    date_from: dateFrom,
    date_to: dateTo,
    department_id: selectedDept || undefined,
    shift_type: selectedShiftType || undefined,
    page: 1,
    page_size: 100,
  });

  const { data: conflicts = [] } = useRosterConflicts({
    date_from: dateFrom,
    date_to: dateTo,
    department_id: selectedDept || undefined,
  });

  // Flatten department tree for select dropdown
  const departments = useMemo(() => {
    const list: Array<{ id: string; name: string }> = [];
    function walk(nodes: typeof deptTree) {
      for (const node of nodes) {
        list.push({ id: node.id, name: node.name });
        if (node.children && node.children.length > 0) {
          walk(node.children);
        }
      }
    }
    walk(deptTree);
    return list;
  }, [deptTree]);

  // Mutations
  const createEntryMutation = useCreateRosterEntry();
  const bulkAssignMutation = useBulkAssignRoster();
  const publishMutation = usePublishRoster();

  // Navigation handlers
  const handlePrevWeek = () => {
    const prev = new Date(currentMonday);
    prev.setDate(currentMonday.getDate() - 7);
    setCurrentMonday(prev);
  };

  const handleNextWeek = () => {
    const next = new Date(currentMonday);
    next.setDate(currentMonday.getDate() + 7);
    setCurrentMonday(next);
  };

  const handleToday = () => {
    setCurrentMonday(getMonday(new Date()));
  };

  // Update a single shift cell
  const handleUpdateShift = async (
    employeeId: string,
    date: string,
    shiftTypeId: string,
    otHours: number
  ) => {
    try {
      await createEntryMutation.mutateAsync({
        employee_id: employeeId,
        shift_date: date,
        shift_type_id: shiftTypeId,
        ot_hours: otHours,
      });
      setToastMessage({ text: "Shift updated successfully", type: "success" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update shift (CBA constraint violation)";
      setToastMessage({
        text: message,
        type: "error",
      });
    }
  };

  // Bulk assign shifts
  const handleConfirmBulkAssign = async (data: {
    employeeIds: string[];
    dateFrom: string;
    dateTo: string;
    shiftTypeId: string;
    offDayOfWeek?: number;
    allowNightStreakOverride: boolean;
  }) => {
    try {
      const res = await bulkAssignMutation.mutateAsync({
        employee_ids: data.employeeIds,
        date_from: data.dateFrom,
        date_to: data.dateTo,
        shift_type_id: data.shiftTypeId,
        off_day_of_week: data.offDayOfWeek,
        allow_night_streak_override: data.allowNightStreakOverride,
      });
      setToastMessage({
        text: `Bulk assigned pattern to ${res.created_count} shifts.`,
        type: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Bulk assign failed";
      setToastMessage({ text: message, type: "error" });
    }
  };

  // Publish week
  const handleConfirmPublish = async () => {
    try {
      const res = await publishMutation.mutateAsync({
        date_from: dateFrom,
        date_to: dateTo,
        department_id: selectedDept || undefined,
      });
      setIsPublishModalOpen(false);
      setToastMessage({
        text: `Successfully published ${res.published_count} shift assignments!`,
        type: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Publish failed";
      setToastMessage({ text: message, type: "error" });
    }
  };

  const employees = gridData?.employees || [];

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

      {/* Page Title & Stats Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Roster & Shift Management
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manufacturing weekly shift planner with automated Collective Bargaining Agreement (CBA) constraint validation.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-1.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="text-slate-400">Total Staff:</span>{" "}
            <span className="font-extrabold text-slate-900 dark:text-white">
              {gridData?.total_count ?? employees.length}
            </span>
          </div>
          <div className="px-3.5 py-1.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="text-slate-400">Active Shift Types:</span>{" "}
            <span className="font-extrabold text-blue-600 dark:text-blue-400">
              {shiftTypes.filter((s) => s.is_active).length}
            </span>
          </div>
        </div>
      </div>

      {/* Roster Controls Toolbar */}
      <RosterToolbar
        currentWeekStart={dateFrom}
        currentWeekEnd={dateTo}
        onPrevWeek={handlePrevWeek}
        onNextWeek={handleNextWeek}
        onToday={handleToday}
        departments={departments}
        selectedDepartment={selectedDept}
        onSelectDepartment={setSelectedDept}
        shiftTypes={shiftTypes}
        selectedShiftType={selectedShiftType}
        onSelectShiftType={setSelectedShiftType}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        onOpenBulkAssign={() => setIsBulkAssignModalOpen(true)}
        onOpenPublish={() => setIsPublishModalOpen(true)}
        isPublishing={publishMutation.isPending}
      />

      {/* Main Roster Matrix Table */}
      <RosterGridTable
        employees={employees}
        weekDays={weekDays}
        shiftTypes={shiftTypes}
        onUpdateShift={handleUpdateShift}
        isLoading={isGridLoading}
      />

      {/* Floating Conflict Alert Banner */}
      <RosterConflictBanner
        conflicts={conflicts}
        onReviewConflicts={() => setIsPublishModalOpen(true)}
        onPublishWeek={() => setIsPublishModalOpen(true)}
      />

      {/* Publish Modal */}
      <RosterPublishModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        onConfirmPublish={handleConfirmPublish}
        isPublishing={publishMutation.isPending}
        dateFrom={dateFrom}
        dateTo={dateTo}
        conflicts={conflicts}
        totalDraftCount={employees.length * 7}
      />

      {/* Bulk Assign Modal */}
      <RosterBulkAssignModal
        isOpen={isBulkAssignModalOpen}
        onClose={() => setIsBulkAssignModalOpen(false)}
        onConfirmBulkAssign={handleConfirmBulkAssign}
        isSubmitting={bulkAssignMutation.isPending}
        employees={employees}
        shiftTypes={shiftTypes}
        defaultDateFrom={dateFrom}
        defaultDateTo={dateTo}
      />
    </div>
  );
}
