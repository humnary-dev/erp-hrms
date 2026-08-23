"use client";

import React from "react";
import { ShieldCheck, ShieldAlert, AlertTriangle, Clock, Moon, Calendar } from "lucide-react";

interface CBAConstraintGaugeProps {
  weeklyOtHours: number;
  monthlyOtHours: number;
  restGapHours?: number;
  consecutiveNightShifts?: number;
  consecutiveWorkDays?: number;
}

export function CBAConstraintGauge({
  weeklyOtHours = 0,
  monthlyOtHours = 0,
  restGapHours = 14,
  consecutiveNightShifts = 0,
  consecutiveWorkDays = 0,
}: CBAConstraintGaugeProps) {
  const weeklyOtPercent = Math.min(100, (weeklyOtHours / 8.0) * 100);
  const monthlyOtPercent = Math.min(100, (monthlyOtHours / 24.0) * 100);

  const isWeeklyOtViolated = weeklyOtHours > 8.0;
  const isMonthlyOtViolated = monthlyOtHours > 24.0;
  const isRestGapViolated = restGapHours < 11.0;
  const isNightStreakViolated = consecutiveNightShifts > 5;
  const isWorkStreakViolated = consecutiveWorkDays > 6;

  const hasAnyViolation =
    isWeeklyOtViolated ||
    isMonthlyOtViolated ||
    isRestGapViolated ||
    isNightStreakViolated ||
    isWorkStreakViolated;

  return (
    <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 space-y-4">
      {/* Header Status */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {hasAnyViolation ? (
            <ShieldAlert className="w-5 h-5 text-rose-500" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
          )}
          <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
            CBA Compliance Status
          </span>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
            hasAnyViolation
              ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-300"
              : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300"
          }`}
        >
          {hasAnyViolation ? "Violations Detected" : "100% Compliant"}
        </span>
      </div>

      {/* Gauges Grid */}
      <div className="space-y-3 text-xs">
        {/* Weekly Overtime Gauge (Cap: 8h) */}
        <div>
          <div className="flex justify-between items-center mb-1 text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-purple-500" />
              Weekly OT (Max 8.0h)
            </span>
            <span className={`font-bold ${isWeeklyOtViolated ? "text-rose-600 dark:text-rose-400" : ""}`}>
              {weeklyOtHours.toFixed(1)} / 8.0 hrs
            </span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isWeeklyOtViolated
                  ? "bg-rose-500"
                  : weeklyOtPercent > 75
                  ? "bg-amber-500"
                  : "bg-purple-600"
              }`}
              style={{ width: `${weeklyOtPercent}%` }}
            />
          </div>
        </div>

        {/* Monthly Overtime Gauge (Cap: 24h) */}
        <div>
          <div className="flex justify-between items-center mb-1 text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-blue-500" />
              Monthly OT (Max 24.0h)
            </span>
            <span className={`font-bold ${isMonthlyOtViolated ? "text-rose-600 dark:text-rose-400" : ""}`}>
              {monthlyOtHours.toFixed(1)} / 24.0 hrs
            </span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isMonthlyOtViolated
                  ? "bg-rose-500"
                  : monthlyOtPercent > 75
                  ? "bg-amber-500"
                  : "bg-blue-600"
              }`}
              style={{ width: `${monthlyOtPercent}%` }}
            />
          </div>
        </div>

        {/* Min Rest Gap Check (11h) */}
        <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
          <span className="text-slate-600 dark:text-slate-400">Min Rest Gap (≥ 11.0h)</span>
          <span
            className={`font-bold flex items-center gap-1 ${
              isRestGapViolated ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {isRestGapViolated ? (
              <>
                <AlertTriangle className="w-3 h-3 text-rose-500" />
                <span>{restGapHours.toFixed(1)}h (Violation)</span>
              </>
            ) : (
              <span>{restGapHours.toFixed(1)}h Pass</span>
            )}
          </span>
        </div>

        {/* Max Consecutive Night Shifts (5 max) */}
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <Moon className="w-3.5 h-3.5 text-indigo-400" />
            Night Streak (Max 5)
          </span>
          <span
            className={`font-bold ${
              isNightStreakViolated
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-700 dark:text-slate-200"
            }`}
          >
            {consecutiveNightShifts} / 5 nights
          </span>
        </div>

        {/* Max Consecutive Work Days (6 max) */}
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <Calendar className="w-3.5 h-3.5 text-amber-500" />
            Work Streak (Max 6)
          </span>
          <span
            className={`font-bold ${
              isWorkStreakViolated
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-700 dark:text-slate-200"
            }`}
          >
            {consecutiveWorkDays} / 6 days
          </span>
        </div>
      </div>
    </div>
  );
}
