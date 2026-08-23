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
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-5">
      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500">Total Flagged Issues</div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
              {conflicts.length}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 flex items-center justify-center font-bold">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>

        <div className="p-4 bg-rose-50/60 dark:bg-rose-950/30 rounded-xl border border-rose-200 dark:border-rose-800/60 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
              Hard Violations (Blocking)
            </div>
            <div className="text-xl font-extrabold text-rose-800 dark:text-rose-300 mt-0.5">
              {hardCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 flex items-center justify-center font-bold">
            <ShieldAlert className="w-4 h-4" />
          </div>
        </div>

        <div className="p-4 bg-amber-50/60 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/60 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              Warnings & Unassigned
            </div>
            <div className="text-xl font-extrabold text-amber-800 dark:text-amber-300 mt-0.5">
              {warningCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 flex items-center justify-center font-bold">
            <UserX className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search employee, badge, or violation type..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
          />
        </div>

        {/* Severity Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
          {[
            { label: "All Issues", val: "" },
            { label: "Hard Violations", val: "HARD" },
            { label: "Warnings", val: "WARNING" },
          ].map((item) => (
            <button
              key={item.val}
              type="button"
              onClick={() => setSeverityFilter(item.val)}
              className={`px-3 py-1 rounded-lg transition-all ${
                severityFilter === item.val
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Issues List */}
      <div className="space-y-2.5">
        {isLoading ? (
          <div className="py-12 text-center text-slate-400 text-xs font-semibold">
            Analyzing weekly roster compliance...
          </div>
        ) : filteredConflicts.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-500" />
            <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
              No Roster Conflicts Found
            </div>
            <p className="text-xs text-slate-400 max-w-sm">
              All employee shifts meet statutory CBA rules for weekly OT limits, rest gaps, and staffing thresholds.
            </p>
          </div>
        ) : (
          filteredConflicts.map((c, idx) => {
            const isHard = c.severity === "HARD";
            return (
              <div
                key={idx}
                className={`p-3.5 rounded-xl border transition-all flex flex-wrap items-center justify-between gap-3 ${
                  isHard
                    ? "bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/60"
                    : "bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/60"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isHard
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300"
                    }`}
                  >
                    {isHard ? <ShieldAlert className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                        {c.full_name || "Factory Roster"}
                      </span>
                      {c.emp_code && (
                        <span className="text-[10px] text-slate-400 font-mono">
                          ({c.emp_code})
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.2 rounded text-[9px] font-extrabold uppercase ${
                          isHard
                            ? "bg-rose-200 text-rose-800 dark:bg-rose-900 dark:text-rose-200"
                            : "bg-amber-200 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
                        }`}
                      >
                        {c.rule_code || c.type}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {c.description}
                    </p>
                    <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                      <Calendar className="w-3 h-3" />
                      <span>Affected Date: {c.date}</span>
                    </div>
                  </div>
                </div>

                {/* 1-Click Action */}
                {c.employee_id && onOpenAssignModal && (
                  <button
                    type="button"
                    onClick={() => onOpenAssignModal(c.employee_id!, c.date)}
                    className="px-3.5 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold shadow-sm transition-all shrink-0"
                  >
                    Resolve Shift
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
