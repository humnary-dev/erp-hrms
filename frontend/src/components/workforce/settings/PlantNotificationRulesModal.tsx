"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Bell,
  Save,
  RotateCcw,
  Search,
  CheckSquare,
  Square,
  ShieldCheck,
} from "lucide-react";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import {
  usePlantNotificationRulesQuery,
  useSavePlantNotificationRulesMutation,
} from "@/hooks/usePlantNotificationRules";

interface PlantNotificationRulesModalProps {
  plantId: string;
  isOpen: boolean;
  onClose: () => void;
  onSavedToast?: (msg: string) => void;
}

const TYPE_LABELS: Record<string, { label: string; description: string }> = {
  DOCUMENT_EXPIRING: {
    label: "Document Expiring",
    description: "Notify when employee documents approach their expiry date",
  },
  EMPLOYEE_TERMINATED: {
    label: "Employee Terminated",
    description: "Notify immediately when a worker is terminated at this plant",
  },
  EMPLOYEE_CREATED: {
    label: "New Employee",
    description: "Notify immediately when a new employee is registered at this plant",
  },
  EMPLOYEE_JOIN_DATE_CHANGED: {
    label: "Join Date Changed",
    description: "Notify immediately when an employee's date of joined is updated",
  },
  EMPLOYEE_TRANSFERRED: {
    label: "Employee Transferred",
    description: "Notify immediately when an employee is transferred to another department or line",
  },
  POSITION_COMPENSATION_CHANGED: {
    label: "Position & Compensation Changed",
    description: "Notify on promotion, wage adjustment, restructure, or probation confirmation",
  },
  PROBATION_CONTRACT_EXPIRING: {
    label: "Probation Contract Expiring",
    description: "Notify before an active probation contract reaches its end date",
  },
  FDC_CONTRACT_EXPIRING: {
    label: "FDC Contract Expiring",
    description: "Notify before an active fixed-duration contract reaches its end date",
  },
  UDC_CONTRACT_EXPIRING: {
    label: "UDC Contract Expiring",
    description: "Notify before an active undetermined-duration contract reaches its end date",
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

type TimingState = Record<string, { timing_mode: "IMMEDIATE" | "DAYS_BEFORE"; days_before: string }>;

export default function PlantNotificationRulesModal({
  plantId,
  isOpen,
  onClose,
  onSavedToast,
}: PlantNotificationRulesModalProps) {
  const { themeConfig } = useThemeConfig();
  const { data: rulesData, isLoading } = usePlantNotificationRulesQuery(plantId, isOpen);
  const saveMutation = useSavePlantNotificationRulesMutation(plantId);

  useScrollLock(isOpen);

  const [matrix, setMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const [timing, setTiming] = useState<TimingState>({});
  const [search, setSearch] = useState("");

  const availableTypes = rulesData?.available_types || Object.keys(TYPE_LABELS);

  useEffect(() => {
    if (!rulesData) return;

    const initialMatrix: Record<string, Record<string, boolean>> = {};
    const initialTiming: TimingState = {};

    availableTypes.forEach((nt) => {
      initialMatrix[nt] = {};
      ALL_ROLES.forEach((r) => {
        initialMatrix[nt][r.id] = false;
      });
      initialTiming[nt] = { timing_mode: "IMMEDIATE", days_before: "45" };
    });

    rulesData.rules.forEach((rule) => {
      if (!initialMatrix[rule.notification_type]) {
        initialMatrix[rule.notification_type] = {};
      }
      initialMatrix[rule.notification_type][rule.role] = rule.is_active;
    });

    rulesData.timing.forEach((t) => {
      initialTiming[t.notification_type] = {
        timing_mode: t.timing_mode,
        days_before: String(t.days_before ?? 45),
      };
    });

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMatrix(initialMatrix);
    setTiming(initialTiming);
  }, [rulesData, availableTypes]);

  const filteredTypes = useMemo(() => {
    return availableTypes.filter((nt) => {
      const info = TYPE_LABELS[nt] || { label: nt, description: "" };
      const term = search.toLowerCase();
      return (
        info.label.toLowerCase().includes(term) ||
        info.description.toLowerCase().includes(term) ||
        nt.toLowerCase().includes(term)
      );
    });
  }, [availableTypes, search]);

  if (!isOpen) return null;

  const handleToggle = (notificationType: string, role: string) => {
    setMatrix((prev) => ({
      ...prev,
      [notificationType]: {
        ...(prev[notificationType] || {}),
        [role]: !prev[notificationType]?.[role],
      },
    }));
  };

  const handleToggleTypeAllRoles = (notificationType: string) => {
    const currentRoles = matrix[notificationType] || {};
    const allChecked = ALL_ROLES.every((r) => currentRoles[r.id]);
    const updated: Record<string, boolean> = {};
    ALL_ROLES.forEach((r) => {
      updated[r.id] = !allChecked;
    });
    setMatrix((prev) => ({ ...prev, [notificationType]: updated }));
  };

  const handleResetDefaults = () => {
    const defaults: Record<string, Record<string, boolean>> = {};
    const defaultTiming: TimingState = {};
    availableTypes.forEach((nt) => {
      defaults[nt] = {};
      ALL_ROLES.forEach((r) => {
        defaults[nt][r.id] = false;
      });
      if (nt === "DOCUMENT_EXPIRING") {
        defaultTiming[nt] = { timing_mode: "DAYS_BEFORE", days_before: "45" };
        defaults[nt].HR_ADMIN = true;
        defaults[nt].HR_OFFICER = true;
      } else if (
        nt === "PROBATION_CONTRACT_EXPIRING" ||
        nt === "FDC_CONTRACT_EXPIRING" ||
        nt === "UDC_CONTRACT_EXPIRING"
      ) {
        defaultTiming[nt] = { timing_mode: "DAYS_BEFORE", days_before: "15" };
        defaults[nt].HR_ADMIN = true;
        defaults[nt].HR_OFFICER = true;
      } else if (nt === "EMPLOYEE_TERMINATED") {
        defaultTiming[nt] = { timing_mode: "IMMEDIATE", days_before: "45" };
        defaults[nt].HR_ADMIN = true;
        defaults[nt].PAYROLL_MANAGER = true;
      } else if (nt === "EMPLOYEE_CREATED") {
        defaultTiming[nt] = { timing_mode: "IMMEDIATE", days_before: "45" };
        defaults[nt].HR_ADMIN = true;
        defaults[nt].HR_OFFICER = true;
      } else if (nt === "EMPLOYEE_JOIN_DATE_CHANGED") {
        defaultTiming[nt] = { timing_mode: "IMMEDIATE", days_before: "45" };
        defaults[nt].HR_ADMIN = true;
      } else if (nt === "EMPLOYEE_TRANSFERRED") {
        defaultTiming[nt] = { timing_mode: "IMMEDIATE", days_before: "45" };
        defaults[nt].HR_ADMIN = true;
        defaults[nt].HR_OFFICER = true;
      } else if (nt === "POSITION_COMPENSATION_CHANGED") {
        defaultTiming[nt] = { timing_mode: "IMMEDIATE", days_before: "45" };
        defaults[nt].HR_ADMIN = true;
      } else {
        defaultTiming[nt] = { timing_mode: "IMMEDIATE", days_before: "45" };
      }
    });
    setMatrix(defaults);
    setTiming(defaultTiming);
  };

  const handleSave = () => {
    const timingPayload = availableTypes.map((nt) => {
      const t = timing[nt] || { timing_mode: "IMMEDIATE" as const, days_before: "45" };
      return {
        notification_type: nt,
        timing_mode: t.timing_mode,
        days_before:
          t.timing_mode === "DAYS_BEFORE" ? Number(t.days_before) || 45 : null,
      };
    });

    const rulesPayload: Array<{ notification_type: string; role: string; is_active: boolean }> = [];
    Object.entries(matrix).forEach(([notificationType, roleMap]) => {
      Object.entries(roleMap).forEach(([role, isActive]) => {
        rulesPayload.push({ notification_type: notificationType, role, is_active: isActive });
      });
    });

    saveMutation.mutate(
      { timing: timingPayload, rules: rulesPayload },
      {
        onSuccess: () => {
          if (onSavedToast) onSavedToast("Saved plant notification settings.");
          onClose();
        },
        onError: (err: unknown) => {
          const msg = err instanceof Error ? err.message : "Failed to save notification settings";
          if (onSavedToast) onSavedToast(msg);
        },
      }
    );
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] overflow-hidden shadow-2xl flex flex-col">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                Plant Notification Settings
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                  Plant-scoped
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure timing and recipient roles per notification type for this plant.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50 flex items-center justify-between flex-wrap gap-2 text-xs shrink-0">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search notification type..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-hidden focus:ring-1 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>

        <div className="overflow-x-auto overflow-y-auto flex-1">
          {isLoading ? (
            <div className="p-12 text-center text-xs font-mono text-slate-400">Loading...</div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-mono text-[10px] uppercase border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10">
                <tr>
                  <th className="p-3 min-w-[260px]">Notification Type</th>
                  <th className="p-3 min-w-[160px]">Timing</th>
                  {ALL_ROLES.map((role) => (
                    <th key={role.id} className="p-3 text-center min-w-[85px]">
                      {role.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredTypes.map((notificationType) => {
                  const info = TYPE_LABELS[notificationType] || { label: notificationType, description: "" };
                  const typeRoles = matrix[notificationType] || {};
                  const isAllChecked = ALL_ROLES.every((r) => typeRoles[r.id]);
                  const t = timing[notificationType] || { timing_mode: "IMMEDIATE", days_before: "45" };

                  return (
                    <tr key={notificationType} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                      <td className="p-3">
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleTypeAllRoles(notificationType)}
                            className="mt-0.5 text-slate-400 hover:text-blue-600"
                          >
                            {isAllChecked ? (
                              <CheckSquare className="w-3.5 h-3.5 text-blue-500" />
                            ) : (
                              <Square className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">{info.label}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{info.description}</div>
                            <span className="font-mono text-[9px] text-slate-400">{notificationType}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 align-top">
                        <select
                          value={t.timing_mode}
                          onChange={(e) =>
                            setTiming((prev) => ({
                              ...prev,
                              [notificationType]: {
                                ...t,
                                timing_mode: e.target.value as "IMMEDIATE" | "DAYS_BEFORE",
                              },
                            }))
                          }
                          className="w-full mb-1.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          <option value="IMMEDIATE">Immediate</option>
                          <option value="DAYS_BEFORE">Days before</option>
                        </select>
                        {t.timing_mode === "DAYS_BEFORE" && (
                          <input
                            type="number"
                            min={1}
                            max={365}
                            value={t.days_before}
                            onChange={(e) =>
                              setTiming((prev) => ({
                                ...prev,
                                [notificationType]: { ...t, days_before: e.target.value },
                              }))
                            }
                            className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                            placeholder="Days"
                          />
                        )}
                      </td>
                      {ALL_ROLES.map((role) => (
                        <td key={role.id} className="p-3 text-center align-middle">
                          <input
                            type="checkbox"
                            checked={!!typeRoles[role.id]}
                            onChange={() => handleToggle(notificationType, role.id)}
                            className="w-4 h-4 rounded text-blue-600 border-slate-300 dark:border-slate-700"
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Scheduled types run once daily via the notify-scheduler worker.</span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saveMutation.isPending}
              className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} flex items-center gap-1.5 disabled:opacity-50`}
            >
              <Save className="w-3.5 h-3.5" />
              {saveMutation.isPending ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
