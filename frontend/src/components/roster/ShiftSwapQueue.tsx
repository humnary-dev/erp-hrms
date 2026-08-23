"use client";

import React, { useState } from "react";
import {
  ArrowLeftRight,
  CheckCircle2,
  XCircle,
  Search,
} from "lucide-react";
import {
  useSwaps,
  useAcceptSwap,
  useApproveSwap,
  useRejectSwap,
} from "@/hooks/useRoster";
import type { SwapItemDTO } from "@/lib/api/types";

interface ShiftSwapQueueProps {
  onOpenCreateSwap?: () => void;
  onSuccessToast?: (msg: string) => void;
}

export function ShiftSwapQueue({
  onOpenCreateSwap,
  onSuccessToast,
}: ShiftSwapQueueProps) {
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
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search swap parties or reason..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            {["", "PENDING", "ACCEPTED", "APPROVED", "REJECTED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg transition-all ${
                  statusFilter === st
                    ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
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
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Request Swap</span>
            </button>
          )}
        </div>
      </div>

      {/* Swaps Table */}
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold">
              <th className="py-3 px-4">Requester & Shift</th>
              <th className="py-3 px-3 text-center">Trade</th>
              <th className="py-3 px-4">Target Peer & Shift</th>
              <th className="py-3 px-3">Reason</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400 font-semibold">
                  Loading shift swap requests...
                </td>
              </tr>
            ) : filteredSwaps.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400">
                  No shift swap requests found.
                </td>
              </tr>
            ) : (
              filteredSwaps.map((s) => (
                <tr
                  key={s.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {s.requester_name}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span>{s.requester_date}</span>
                      <span>•</span>
                      <span className="font-bold text-blue-600">{s.requester_shift_code}</span>
                    </div>
                  </td>

                  <td className="py-3 px-3 text-center text-slate-400">
                    <ArrowLeftRight className="w-4 h-4 mx-auto text-slate-400" />
                  </td>

                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {s.target_name || "Open Pool"}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span>{s.target_date}</span>
                      <span>•</span>
                      <span className="font-bold text-purple-600">{s.target_shift_code}</span>
                    </div>
                  </td>

                  <td className="py-3 px-3 max-w-xs truncate text-slate-600 dark:text-slate-300">
                    {s.reason || "Shift exchange"}
                  </td>

                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        s.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : s.status === "ACCEPTED"
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                          : s.status === "REJECTED"
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {s.status === "PENDING" && (
                        <button
                          type="button"
                          disabled={acceptMutation.isPending}
                          onClick={() => handleAccept(s)}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-bold transition-colors"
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
                        <span className="text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                          Swapped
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

      {/* Reject Modal */}
      {selectedRejectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-150">
            <h3 className="text-base font-bold mb-2">Reject Shift Swap</h3>
            <p className="text-xs text-slate-500 mb-3">
              Provide a reason for rejecting the shift trade between {selectedRejectItem.requester_name} and {selectedRejectItem.target_name || "target"}.
            </p>
            <form onSubmit={handleConfirmReject} className="space-y-4 text-xs">
              <textarea
                required
                rows={3}
                placeholder="e.g. Schedule conflict or staffing deficit..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRejectItem(null)}
                  className="px-3.5 py-1.5 font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rejectMutation.isPending}
                  className="px-4 py-1.5 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm"
                >
                  Confirm Reject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
