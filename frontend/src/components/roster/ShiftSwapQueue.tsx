"use client";

import React, { useState } from "react";
import {
  ArrowLeftRight,
  CheckCircle2,
  XCircle,
  Search,
  X,
} from "lucide-react";
import {
  useSwaps,
  useAcceptSwap,
  useApproveSwap,
  useRejectSwap,
} from "@/hooks/useRoster";
import type { SwapItemDTO } from "@/lib/api/types";
import { useThemeConfig } from "@/hooks/useThemeConfig";

interface ShiftSwapQueueProps {
  onOpenCreateSwap?: () => void;
  onSuccessToast?: (msg: string) => void;
}

export function ShiftSwapQueue({
  onOpenCreateSwap,
  onSuccessToast,
}: ShiftSwapQueueProps) {
  const { themeConfig } = useThemeConfig();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedRejectItem, setSelectedRejectItem] = useState<SwapItemDTO | null>(null);
  const [rejectReason, setRejectReason] = useState<string>("");

  const { data: swaps = [], isLoading } = useSwaps(statusFilter || undefined);
  const acceptMutation = useAcceptSwap();
  const approveMutation = useApproveSwap();
  const rejectMutation = useRejectSwap();

  const filteredSwaps = swaps.filter(
    (s) =>
      s.requester_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.target_name && s.target_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      s.reason?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAccept = async (s: SwapItemDTO) => {
    try {
      await acceptMutation.mutateAsync(s.id);
      onSuccessToast?.("Accepted shift swap request! Awaiting supervisor approval.");
    } catch {
      // Handled
    }
  };

  const handleApprove = async (s: SwapItemDTO) => {
    try {
      await approveMutation.mutateAsync(s.id);
      onSuccessToast?.("Approved shift swap! Roster entries updated atomically.");
    } catch {
      // Handled
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRejectItem) return;
    try {
      await rejectMutation.mutateAsync({
        id: selectedRejectItem.id,
        reason: rejectReason || "Rejected by supervisor",
      });
      setSelectedRejectItem(null);
      setRejectReason("");
      onSuccessToast?.("Shift swap rejected.");
    } catch {
      // Handled
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search swap parties or reason..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8.5 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            {["", "PENDING", "ACCEPTED", "APPROVED", "REJECTED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  statusFilter === st
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs font-bold"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
                }`}
              >
                {st === "" ? "All" : st}
              </button>
            ))}
          </div>

          {onOpenCreateSwap && (
            <button
              type="button"
              onClick={onOpenCreateSwap}
              className={`flex items-center gap-1.5 px-3 py-1.5 ${themeConfig.bgButton} text-white font-semibold text-xs rounded-lg shadow-xs transition-all`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Request Swap</span>
            </button>
          )}
        </div>
      </div>

      {/* Swaps Table */}
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-mono uppercase tracking-wider">
              <th className="py-2.5 px-3.5">Requester & Shift</th>
              <th className="py-2.5 px-3 text-center">Trade</th>
              <th className="py-2.5 px-3.5">Target Peer & Shift</th>
              <th className="py-2.5 px-3">Reason</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3.5 text-right">Actions</th>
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
            ) : filteredSwaps.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <div className="w-10 h-10 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-2">
                    <ArrowLeftRight className="w-5 h-5" />
                  </div>
                  <div className="font-semibold text-xs text-slate-700 dark:text-slate-300">No shift trade requests found</div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Click &quot;Request Swap&quot; to create a new peer exchange.</p>
                </td>
              </tr>
            ) : (
              filteredSwaps.map((s) => (
                <tr
                  key={s.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-2.5 px-3.5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {s.requester_name}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                      <span>{s.requester_date}</span>
                      <span>•</span>
                      <span className={`font-bold ${themeConfig.textAccent}`}>{s.requester_shift_code}</span>
                    </div>
                  </td>

                  <td className="py-2.5 px-3 text-center text-slate-400">
                    <ArrowLeftRight className="w-3.5 h-3.5 mx-auto text-slate-400" />
                  </td>

                  <td className="py-2.5 px-3.5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {s.target_name || "Open Pool"}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                      <span>{s.target_date}</span>
                      <span>•</span>
                      <span className="font-bold text-purple-600 dark:text-purple-400">{s.target_shift_code}</span>
                    </div>
                  </td>

                  <td className="py-2.5 px-3 max-w-xs truncate text-slate-600 dark:text-slate-300">
                    {s.reason || "Shift exchange"}
                  </td>

                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        s.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                          : s.status === "ACCEPTED"
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                          : s.status === "REJECTED"
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>

                  <td className="py-2.5 px-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {s.status === "PENDING" && (
                        <button
                          type="button"
                          disabled={acceptMutation.isPending}
                          onClick={() => handleAccept(s)}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 rounded-md text-xs font-semibold transition-colors"
                        >
                          Peer Accept
                        </button>
                      )}

                      {(s.status === "PENDING" || s.status === "ACCEPTED") && (
                        <>
                          <button
                            type="button"
                            disabled={approveMutation.isPending}
                            onClick={() => handleApprove(s)}
                            className="p-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-lg transition-colors"
                            title="Approve Swap"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedRejectItem(s)}
                            className="p-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 rounded-lg transition-colors"
                            title="Reject Swap"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      {s.status === "APPROVED" && (
                        <span className="text-emerald-600 dark:text-emerald-400 text-[10px] font-mono font-bold">
                          SWAPPED
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Standardized Banded Reject Modal */}
      {selectedRejectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                  <XCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Reject Shift Trade</h3>
                  <p className="text-[10px] text-slate-400">Specify reason for rejecting this peer exchange.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRejectItem(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="p-5 space-y-3.5 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                Reject trade between <strong className="text-slate-900 dark:text-slate-100">{selectedRejectItem.requester_name}</strong> and{" "}
                <strong className="text-slate-900 dark:text-slate-100">{selectedRejectItem.target_name || "peer"}</strong>.
              </p>
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Rejection Reason
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Staffing deficit or qualification conflict..."
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedRejectItem(null)}
                  className="px-3.5 py-1.5 font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rejectMutation.isPending}
                  className="px-4 py-1.5 font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition-all"
                >
                  {rejectMutation.isPending ? "Rejecting..." : "Confirm Reject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
