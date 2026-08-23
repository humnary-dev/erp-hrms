"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Sliders,
  Save,
  RotateCcw,
  Search,
  CheckSquare,
  Square,
  ShieldCheck,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import {
  useNotificationRulesQuery,
  useSaveNotificationRulesMutation,
} from "@/hooks/useNotifications";

interface NotificationRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSavedToast?: (msg: string) => void;
}

const EVENT_LABELS: Record<string, { label: string; description: string }> = {
  EMPLOYEE_CREATED: {
    label: "New Employee Registered",
    description: "Fired when HR Assistant or Admin creates a new worker profile",
  },
  EMPLOYEE_UPDATED: {
    label: "Employee Profile Updated",
    description: "Fired when personal or core employment details are modified",
  },
  EMPLOYEE_POSITION_CHANGED: {
    label: "Position / Department Changed",
    description: "Fired on job transfers, promotions, and department line assignments",
  },
  EMPLOYEE_CODE_CHANGED: {
    label: "Employee Code Regenerated",
    description: "Fired when employee code is re-sequenced upon line transfers",
  },
  EMPLOYEE_TERMINATED: {
    label: "Employee Terminated",
    description: "Fired on resignation, contract end, dismissal, or retirement",
  },
  EMPLOYEE_REINSTATED: {
    label: "Employee Reinstated",
    description: "Fired when a previously terminated worker is reactivated",
  },
  BANK_ACCOUNT_CHANGED: {
    label: "Bank Account Changed",
    description: "Fired when payment bank details or split percentages are edited",
  },
  DISCIPLINARY_RECORD_CREATED: {
    label: "Disciplinary Record Created",
    description: "Fired when an incident or warning is filed against a worker",
  },
  DISCIPLINARY_RECORD_RESOLVED: {
    label: "Disciplinary Record Resolved",
    description: "Fired when a disciplinary record is closed with scan evidence",
  },
};

const ALL_ROLES = [
  { id: "HR_ADMIN", label: "HR Admin" },
  { id: "HR_OFFICER", label: "HR Officer" },
  { id: "PAYROLL_MANAGER", label: "Payroll Mgr" },
  { id: "SUPERVISOR", label: "Supervisor" },
  { id: "PLANT_MANAGER", label: "Plant Mgr" },
  { id: "EMPLOYEE", label: "Employee" },
  { id: "SYSTEM_ADMIN", label: "System Admin" },
];

export default function NotificationRulesModal({
  isOpen,
  onClose,
  onSavedToast,
}: NotificationRulesModalProps) {
  const { themeConfig } = useThemeConfig();

  const { data: rulesData, isLoading } = useNotificationRulesQuery();
  const saveMutation = useSaveNotificationRulesMutation();

  useScrollLock(isOpen);

  // Matrix state: { [eventName]: { [role]: boolean } }
  const [matrix, setMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const [search, setSearch] = useState("");

  const availableEvents = rulesData?.available_events || Object.keys(EVENT_LABELS);

  useEffect(() => {
    if (rulesData?.rules) {
      const initial: Record<string, Record<string, boolean>> = {};
      availableEvents.forEach((ev) => {
        initial[ev] = {};
        ALL_ROLES.forEach((r) => {
          initial[ev][r.id] = false;
        });
      });

      rulesData.rules.forEach((rule) => {
        if (!initial[rule.event_name]) {
          initial[rule.event_name] = {};
        }
        initial[rule.event_name][rule.role] = rule.is_active;
      });

      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMatrix(initial);
    }
  }, [rulesData, availableEvents]);

  const filteredEvents = useMemo(() => {
    return availableEvents.filter((ev) => {
      const info = EVENT_LABELS[ev] || { label: ev, description: "" };
      const term = search.toLowerCase();
      return (
        info.label.toLowerCase().includes(term) ||
        info.description.toLowerCase().includes(term) ||
        ev.toLowerCase().includes(term)
      );
    });
  }, [availableEvents, search]);

  if (!isOpen) return null;

  const handleToggle = (eventName: string, role: string) => {
    setMatrix((prev) => ({
      ...prev,
      [eventName]: {
        ...(prev[eventName] || {}),
        [role]: !prev[eventName]?.[role],
      },
    }));
  };

  const handleToggleEventAllRoles = (eventName: string) => {
    const currentEventRoles = matrix[eventName] || {};
    const allChecked = ALL_ROLES.every((r) => currentEventRoles[r.id]);
    const updated: Record<string, boolean> = {};
    ALL_ROLES.forEach((r) => {
      updated[r.id] = !allChecked;
    });
    setMatrix((prev) => ({
      ...prev,
      [eventName]: updated,
    }));
  };

  const handleResetDefaults = () => {
    const defaults: Record<string, Record<string, boolean>> = {};
    availableEvents.forEach((ev) => {
      defaults[ev] = {};
      ALL_ROLES.forEach((r) => {
        defaults[ev][r.id] = false;
      });
    });

    // Default seeded mappings
    if (defaults.EMPLOYEE_CREATED) defaults.EMPLOYEE_CREATED.HR_ADMIN = true;
    if (defaults.EMPLOYEE_UPDATED) defaults.EMPLOYEE_UPDATED.HR_ADMIN = true;
    if (defaults.EMPLOYEE_POSITION_CHANGED) defaults.EMPLOYEE_POSITION_CHANGED.HR_ADMIN = true;
    if (defaults.EMPLOYEE_CODE_CHANGED) defaults.EMPLOYEE_CODE_CHANGED.HR_ADMIN = true;
    if (defaults.EMPLOYEE_TERMINATED) {
      defaults.EMPLOYEE_TERMINATED.HR_ADMIN = true;
      defaults.EMPLOYEE_TERMINATED.PAYROLL_MANAGER = true;
    }
    if (defaults.EMPLOYEE_REINSTATED) defaults.EMPLOYEE_REINSTATED.HR_ADMIN = true;
    if (defaults.BANK_ACCOUNT_CHANGED) defaults.BANK_ACCOUNT_CHANGED.PAYROLL_MANAGER = true;
    if (defaults.DISCIPLINARY_RECORD_CREATED) defaults.DISCIPLINARY_RECORD_CREATED.HR_ADMIN = true;
    if (defaults.DISCIPLINARY_RECORD_RESOLVED) defaults.DISCIPLINARY_RECORD_RESOLVED.HR_ADMIN = true;

    setMatrix(defaults);
  };

  const handleSave = () => {
    const payload: Array<{ event_name: string; role: string; is_active: boolean }> = [];
    Object.entries(matrix).forEach(([eventName, roleMap]) => {
      Object.entries(roleMap).forEach(([role, isActive]) => {
        payload.push({
          event_name: eventName,
          role,
          is_active: isActive,
        });
      });
    });

    saveMutation.mutate(
      { rules: payload },
      {
        onSuccess: () => {
          if (onSavedToast) onSavedToast("Saved notification routing rules successfully.");
          onClose();
        },
        onError: (err: unknown) => {
          const msg = err instanceof Error ? err.message : "Failed to save notification rules";
          if (onSavedToast) onSavedToast(msg);
        },
      }
    );
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[70vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] overflow-hidden shadow-2xl space-y-0 animate-in fade-in zoom-in-95 duration-150 flex flex-col">
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                Transaction Notification Routing Rules
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  Tenant Configurable
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure which roles receive in-app notifications for each business transaction.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Actions Bar */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50 flex items-center justify-between flex-wrap gap-2 text-xs shrink-0">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search transaction event..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-hidden focus:ring-1 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title="Reset matrix to standard factory defaults"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Matrix Table */}
        <div className="overflow-x-auto overflow-y-auto flex-1 max-h-[55vh]">
          {isLoading ? (
            <div className="p-12 text-center text-xs font-mono text-slate-400">
              Loading notification rules...
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-mono text-[10px] uppercase border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10">
                <tr>
                  <th className="p-3 min-w-[240px]">Transaction Event</th>
                  {ALL_ROLES.map((role) => (
                    <th key={role.id} className="p-3 text-center min-w-[85px]">
                      {role.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-slate-950/40">
                {filteredEvents.map((eventName) => {
                  const eventInfo = EVENT_LABELS[eventName] || {
                    label: eventName,
                    description: "Generic domain transaction event",
                  };
                  const eventRoles = matrix[eventName] || {};
                  const isAllChecked = ALL_ROLES.every((r) => eventRoles[r.id]);

                  return (
                    <tr
                      key={eventName}
                      className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                    >
                      <td className="p-3">
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleEventAllRoles(eventName)}
                            className="mt-0.5 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                            title="Toggle all roles for this event"
                          >
                            {isAllChecked ? (
                              <CheckSquare className="w-3.5 h-3.5 text-blue-500" />
                            ) : (
                              <Square className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                              {eventInfo.label}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                              {eventInfo.description}
                            </div>
                            <span className="font-mono text-[9px] text-slate-400 dark:text-slate-500 mt-0.5 inline-block">
                              {eventName}
                            </span>
                          </div>
                        </div>
                      </td>

                      {ALL_ROLES.map((role) => {
                        const isChecked = !!eventRoles[role.id];
                        return (
                          <td key={role.id} className="p-3 text-center align-middle">
                            <label className="inline-flex items-center justify-center p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggle(eventName, role.id)}
                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500/30 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                              />
                            </label>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Changes take effect immediately upon next transaction dispatch.</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saveMutation.isPending}
              className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50`}
            >
              {saveMutation.isPending ? (
                <span>Saving...</span>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Routing Rules</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
