"use client";

import React, { useState, useEffect } from "react";
import { X, Save, Clock } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import { fetchAttendanceSetting, updateAttendanceSetting } from "@/lib/api/settings";
import { AttendanceSettingDTO } from "@/lib/api/types";
import StatusToast from "@/components/ui/StatusToast";
import { useFlashStatus } from "@/hooks/useFlashStatus";

interface AttendanceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AttendanceSettingsModal({ isOpen, onClose }: AttendanceSettingsModalProps) {
  const { themeConfig } = useThemeConfig();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const { successMsg, errorMsg, flashSuccess, flashError, clearSuccess, clearError, clear } = useFlashStatus();

  useScrollLock(isOpen);

  const [attendanceData, setAttendanceData] = useState<AttendanceSettingDTO>({
    flexible_shift: false,
    compliance_flag_normal_day: true,
    compliance_flag_sunday: true,
    compliance_flag_holiday: true,
    employee_accommodations_can_calculate_overtime: false,
    second_day_becomes_first_if_month_starts_on_day_off_or_holiday: false,
    auto_clear_attendance_log_after_download: false,
    allowance_employee_used_annual_leave_over_annual_leave_balance: false,
  });

  const loadData = React.useCallback(async () => {
    setLoading(true);
    clear();
    try {
      const res = await fetchAttendanceSetting().catch(() => ({
        flexible_shift: false,
        compliance_flag_normal_day: true,
        compliance_flag_sunday: true,
        compliance_flag_holiday: true,
        employee_accommodations_can_calculate_overtime: false,
        second_day_becomes_first_if_month_starts_on_day_off_or_holiday: false,
        auto_clear_attendance_log_after_download: false,
        allowance_employee_used_annual_leave_over_annual_leave_balance: false,
      }));
      setAttendanceData(res);
    } catch {
      flashError("Failed to load attendance policy settings");
    } finally {
      setLoading(false);
    }
  }, [clear, flashError]);

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadData();
    }
  }, [isOpen, loadData]);

  const handleToggle = (key: keyof AttendanceSettingDTO) => {
    setAttendanceData((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    clear();

    try {
      await updateAttendanceSetting(attendanceData);
      flashSuccess("Attendance policy settings saved successfully!");
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save attendance policy settings";
      flashError(msg);
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const toggles: { key: keyof AttendanceSettingDTO; label: string; note?: string }[] = [
    { key: "flexible_shift", label: "Flexible Shift Assignment", note: "not yet enforced elsewhere in the system" },
    { key: "compliance_flag_normal_day", label: "Compliance Flag on Normal Working Days" },
    { key: "compliance_flag_sunday", label: "Compliance Flag on Sundays" },
    { key: "compliance_flag_holiday", label: "Compliance Flag on Public Holidays" },
    { key: "employee_accommodations_can_calculate_overtime", label: "Employee Accommodations Can Calculate Overtime" },
    { key: "second_day_becomes_first_if_month_starts_on_day_off_or_holiday", label: "Month Start Day-Off Rollover Adjustment", note: "not yet enforced elsewhere in the system" },
    { key: "auto_clear_attendance_log_after_download", label: "Auto Clear Attendance Log After Biometric Sync Download" },
    { key: "allowance_employee_used_annual_leave_over_annual_leave_balance", label: "Allow Negative Annual Leave Balance Calculation" },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="relative p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-xl ${themeConfig.bgSoft} ${themeConfig.textAccent}`}>
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Attendance Policy Settings</h2>
              <p className="text-xs text-slate-500">Shift compliance, overtime calculation rules & biometric parameters</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <StatusToast variant="success" message={successMsg} onDismiss={clearSuccess} />
          <StatusToast variant="error" message={errorMsg} onDismiss={clearError} />
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4 flex-1">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400 font-mono">Loading attendance parameters...</div>
          ) : (
            <div className="space-y-3">
              {toggles.map((t) => (
                <div
                  key={t.key}
                  onClick={() => handleToggle(t.key)}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{t.label}</div>
                    {t.note && <div className="text-[10px] text-amber-500 font-mono mt-0.5">Note: {t.note}</div>}
                  </div>
                  <div className={`w-10 h-5 rounded-full transition-colors relative ${attendanceData[t.key] ? themeConfig.bgButton : "bg-slate-300 dark:bg-slate-700"}`}>
                    <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${attendanceData[t.key] ? "translate-x-5" : "translate-x-0.5"}`} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-50`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Saving..." : "Save Parameters"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
