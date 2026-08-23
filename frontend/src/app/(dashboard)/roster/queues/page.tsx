"use client";

import React, { useState } from "react";
import { Clock, ArrowLeftRight, Calendar, Plus } from "lucide-react";
import { OTAuthorizationQueue } from "@/components/roster/OTAuthorizationQueue";
import { ShiftSwapQueue } from "@/components/roster/ShiftSwapQueue";
import { ShiftSwapModal } from "@/components/roster/ShiftSwapModal";
import { HolidaySwapManagerModal } from "@/components/roster/HolidaySwapManagerModal";
import { useShiftTypes, useRosterGrid } from "@/hooks/useRoster";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import StatusToast from "@/components/ui/StatusToast";

export default function RosterQueuesPage() {
  const { themeConfig } = useThemeConfig();
  const [activeTab, setActiveTab] = useState<"ot" | "swaps">("ot");
  const [isSwapModalOpen, setIsSwapModalOpen] = useState(false);
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const { data: shiftTypes = [] } = useShiftTypes();

  // Helper date range for current week
  const today = new Date();
  const dateFrom = today.toISOString().split("T")[0];
  const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  const dateTo = nextWeek.toISOString().split("T")[0];

  const { data: gridData } = useRosterGrid({
    date_from: dateFrom,
    date_to: dateTo,
  });

  const employees = gridData?.employees || [];

  return (
    <div className="space-y-5">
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
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            Operational Queues & Shift Workflows
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Overtime pre-authorizations, peer-to-peer shift swap requests, and factory holiday substitutions.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsHolidayModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold transition-all"
          >
            <Calendar className="w-3.5 h-3.5 text-amber-500" />
            <span>Holiday Substitutions</span>
          </button>
          <button
            type="button"
            onClick={() => setIsSwapModalOpen(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 ${themeConfig.bgButton} active:scale-95 text-white rounded-lg text-xs font-semibold shadow-xs transition-all`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Shift Swap</span>
          </button>
        </div>
      </div>

      {/* MOD-01 Underline Navigation Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab("ot")}
          className={`flex items-center gap-2 py-3 border-b-2 transition-all ${
            activeTab === "ot"
              ? `${themeConfig.borderAccent} ${themeConfig.textAccent} font-bold`
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>OT Pre-Authorization Queue</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("swaps")}
          className={`flex items-center gap-2 py-3 border-b-2 transition-all ${
            activeTab === "swaps"
              ? `${themeConfig.borderAccent} ${themeConfig.textAccent} font-bold`
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Shift Swap / Trade Requests</span>
        </button>
      </div>

      {/* Active Queue Display */}
      {activeTab === "ot" && (
        <OTAuthorizationQueue
          onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
        />
      )}

      {activeTab === "swaps" && (
        <ShiftSwapQueue
          onOpenCreateSwap={() => setIsSwapModalOpen(true)}
          onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
        />
      )}

      {/* Modals */}
      <ShiftSwapModal
        isOpen={isSwapModalOpen}
        onClose={() => setIsSwapModalOpen(false)}
        employees={employees}
        shiftTypes={shiftTypes}
        onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
      />

      <HolidaySwapManagerModal
        isOpen={isHolidayModalOpen}
        onClose={() => setIsHolidayModalOpen(false)}
        onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
      />
    </div>
  );
}
