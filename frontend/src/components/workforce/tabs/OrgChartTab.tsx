"use client";

import React from "react";
import { Employee } from "@/types/workforce";
import { Users, UserCheck, GitCommit, ChevronRight } from "lucide-react";

export default function OrgChartTab({ employee }: { employee: Employee }) {
  return (
    <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300">
      {/* Supervisor Card */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Direct Supervisor</h3>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 font-bold">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{employee.supervisorName || "Unassigned Supervisor"}</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Plant Supervisor · Shift Operations</p>
            </div>
          </div>
          <button className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 font-medium">
            Reassign
          </button>
        </div>
      </div>

      {/* Organizational Reporting Matrix */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Line & Department Hierarchy</h3>
        <div className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 font-mono">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{employee.plantName}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{employee.deptName}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">{employee.lineName}</span>
          </div>
        </div>
      </div>

      {/* Lateral Line Peers */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Lateral Peers (Same Line & Shift)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded p-2.5 flex items-center justify-between">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-200">Binh Tran (EMP-00415)</p>
              <p className="text-[10px] text-slate-500">CNC Operator L1 · Morning Shift</p>
            </div>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">PEER</span>
          </div>
          <div className="bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded p-2.5 flex items-center justify-between">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-200">Anh Le (EMP-00413)</p>
              <p className="text-[10px] text-slate-500">QA Inspector L2 · Swing Shift</p>
            </div>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">PEER</span>
          </div>
        </div>
      </div>
    </div>
  );
}
