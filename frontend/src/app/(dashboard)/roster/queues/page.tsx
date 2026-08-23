"use client";

import React, { useState } from "react";
import { Clock, ArrowLeftRight, Calendar, Plus } from "lucide-react";
import { OTAuthorizationQueue } from "@/components/roster/OTAuthorizationQueue";
import { ShiftSwapQueue } from "@/components/roster/ShiftSwapQueue";
import { ShiftSwapModal } from "@/components/roster/ShiftSwapModal";
import { HolidaySwapManagerModal } from "@/components/roster/HolidaySwapManagerModal";
import { useShiftTypes, useRosterGrid } from "@/hooks/useRoster";
import StatusToast from "@/components/ui/StatusToast";

export default function RosterQueuesPage() {
  const [activeTab, setActiveTab] = useState<"ot" | "swaps" | "holidays">("ot");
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
            className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs font-bold transition-all"
          >
            <Calendar className="w-4 h-4 text-amber-600" />
            <span>Holiday Substitutions</span>
          </button>
          <button
            type="button"
            onClick={() => setIsSwapModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New Shift Swap</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveTab("ot")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all ${
            activeTab === "ot"
              ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>OT Pre-Authorization Queue</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("swaps")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all ${
            activeTab === "swaps"
              ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Shift Swap Approvals</span>
        </button>
      </div>

      {/* Active Tab View */}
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

      {/* Shift Swap Creation Modal */}
      <ShiftSwapModal
        isOpen={isSwapModalOpen}
        onClose={() => setIsSwapModalOpen(false)}
        employees={employees}
        shiftTypes={shiftTypes}
        onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
      />

      {/* Holiday Swap Manager Modal */}
      <HolidaySwapManagerModal
        isOpen={isHolidayModalOpen}
        onClose={() => setIsHolidayModalOpen(false)}
        onSuccessToast={(msg) => setToastMessage({ text: msg, type: "success" })}
      />
    </div>
  );
}
