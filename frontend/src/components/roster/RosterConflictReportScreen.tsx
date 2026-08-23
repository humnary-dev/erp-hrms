"use client";

import React, { useState } from "react";
import {
  ShieldAlert,
  AlertTriangle,
  UserX,
  Search,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { useRosterConflicts } from "@/hooks/useRoster";
import { useThemeConfig } from "@/hooks/useThemeConfig";

interface RosterConflictReportScreenProps {
  dateFrom: string;
  dateTo: string;
  departmentId?: string;
  onOpenAssignModal?: (empId: string, date: string) => void;
}

export function RosterConflictReportScreen({
  dateFrom,
  dateTo,
  departmentId,
  onOpenAssignModal,
}: RosterConflictReportScreenProps) {
  const { themeConfig } = useThemeConfig();
  const [severityFilter, setSeverityFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const { data: conflicts = [], isLoading } = useRosterConflicts({
    date_from: dateFrom,
    date_to: dateTo,
    department_id: departmentId,
  });

  const filteredConflicts = conflicts.filter((c) => {
    const matchesSeverity = !severityFilter || c.severity === severityFilter;
    const matchesSearch =
      !searchQuery ||
      c.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.emp_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSeverity && matchesSearch;
  });

  const hardCount = conflicts.filter((c) => c.severity === "HARD").length;
  const warningCount = conflicts.filter((c) => c.severity === "WARNING").length;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-4">
      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500">Total Flagged Issues</div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-0.5">
              {conflicts.length}
            </div>
          </div>
          <div className={`w-8 h-8 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} flex items-center justify-center font-bold`}>
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 bg-rose-50/60 dark:bg-rose-950/30 rounded-lg border border-rose-200 dark:border-rose-800/60 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
              Hard Violations (Blocking)
            </div>
            <div className="text-xl font-bold font-mono text-rose-800 dark:text-rose-300 mt-0.5">
              {hardCount}
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-600 flex items-center justify-center font-bold">
            <ShieldAlert className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 bg-amber-50/60 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800/60 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Warnings & Unassigned
            </div>
            <div className="text-xl font-bold font-mono text-amber-800 dark:text-amber-300 mt-0.5">
              {warningCount}
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-600 flex items-center justify-center font-bold">
            <UserX className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search employee, badge, or violation type..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8.5 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
          {[
            { label: "All Conflicts", val: "" },
            { label: "Hard Only", val: "HARD" },
            { label: "Warnings", val: "WARNING" },
          ].map((item) => (
            <button
              key={item.val}
              type="button"
              onClick={() => setSeverityFilter(item.val)}
              className={`px-2.5 py-1 rounded-md transition-all ${
                severityFilter === item.val
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs font-bold"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conflicts Table */}
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-mono uppercase tracking-wider">
              <th className="py-2.5 px-3.5">Severity</th>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Employee</th>
              <th className="py-2.5 px-3">Constraint Rule</th>
              <th className="py-2.5 px-4">Conflict Description</th>
              <th className="py-2.5 px-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {isLoading ? (
              [1, 2, 3, 4].map((n) => (
                <tr key={n}>
                  <td colSpan={6} className="py-3 px-3.5">
                    <div className="h-5 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                  </td>
                </tr>
              ))
            ) : filteredConflicts.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <div className="w-10 h-10 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-2">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="font-semibold text-xs text-slate-700 dark:text-slate-300">
                    No active roster conflicts or violations detected
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    All schedule assignments comply with statutory labor constraints.
                  </p>
                </td>
              </tr>
            ) : (
              filteredConflicts.map((c, idx) => (
                <tr
                  key={`${c.type}-${c.employee_id || "none"}-${c.date}-${idx}`}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-2.5 px-3.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        c.severity === "HARD"
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                      }`}
                    >
                      {c.severity === "HARD" ? (
                        <ShieldAlert className="w-3 h-3 text-rose-600 dark:text-rose-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      <span>{c.severity}</span>
                    </span>
                  </td>

                  <td className="py-2.5 px-3 font-mono font-medium text-slate-800 dark:text-slate-200">
                    {c.date}
                  </td>

                  <td className="py-2.5 px-3">
                    {c.full_name ? (
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{c.full_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{c.emp_code}</div>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-mono text-[11px]">Unassigned Shift Slot</span>
                    )}
                  </td>

                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono font-bold text-[10px]">
                      {c.rule_code || c.type}
                    </span>
                  </td>

                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 max-w-sm">
                    {c.description}
                  </td>

                  <td className="py-2.5 px-3.5 text-right">
                    {c.employee_id && onOpenAssignModal && (
                      <button
                        type="button"
                        onClick={() => onOpenAssignModal(c.employee_id!, c.date)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 ${themeConfig.bgButton} text-white rounded-md text-xs font-semibold shadow-xs transition-all`}
                      >
                        <Calendar className="w-3 h-3" />
                        <span>Fix</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
