"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Search,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { useOTRequests, useAuthorizeOT, useRejectOT } from "@/hooks/useRoster";
import type { OTRequestItemDTO } from "@/lib/api/types";

interface OTAuthorizationQueueProps {
  onSuccessToast?: (msg: string) => void;
}

export function OTAuthorizationQueue({ onSuccessToast }: OTAuthorizationQueueProps) {
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedRejectItem, setSelectedRejectItem] = useState<OTRequestItemDTO | null>(null);
  const [rejectReason, setRejectReason] = useState<string>("");

  const { data: otRequests = [], isLoading } = useOTRequests({
    status: statusFilter || undefined,
  });

  const authorizeMutation = useAuthorizeOT();
  const rejectMutation = useRejectOT();

  const filteredRequests = otRequests.filter(
    (req) =>
      req.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.emp_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.department_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAuthorize = async (req: OTRequestItemDTO) => {
    try {
      await authorizeMutation.mutateAsync({ id: req.entry_id });
      onSuccessToast?.(`Authorized +${req.ot_hours}h OT for ${req.full_name}`);
    } catch {
      // Error handled by query / toast
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRejectItem) return;
    try {
      await rejectMutation.mutateAsync({
        id: selectedRejectItem.entry_id,
        reason: rejectReason || "Overtime request rejected by supervisor",
      });
      setSelectedRejectItem(null);
      setRejectReason("");
      onSuccessToast?.(`Rejected OT request for ${selectedRejectItem.full_name}`);
    } catch {
      // Error handled
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
      {/* Toolbar Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search employee, badge, or department..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium"
            />
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
          {["PENDING", "AUTHORIZED", "REJECTED", ""].map((st) => (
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
              {st === "" ? "All Status" : st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold">
              <th className="py-3 px-4">Employee</th>
              <th className="py-3 px-3">Date & Shift</th>
              <th className="py-3 px-3">Requested OT</th>
              <th className="py-3 px-3">Weekly / Monthly Cap</th>
              <th className="py-3 px-3">Justification</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-semibold">
                  Loading OT requests...
                </td>
              </tr>
            ) : filteredRequests.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400">
                  No overtime authorization requests found.
                </td>
              </tr>
            ) : (
              filteredRequests.map((req) => {
                const isWeeklyExceeded = (req.weekly_ot_used || 0) + req.ot_hours > 8.0;
                return (
                  <tr
                    key={req.entry_id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                      <div>{req.full_name}</div>
                      <div className="text-[10px] text-slate-400 font-medium">
                        {req.emp_code} • {req.department_name || "Factory"}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {req.shift_date}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Shift: {req.shift_code}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-extrabold text-xs">
                        +{req.ot_hours}h OT
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        {isWeeklyExceeded ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                        )}
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          Wk: {req.weekly_ot_used || 0}h / 8h
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3 max-w-xs truncate text-slate-600 dark:text-slate-300">
                      {req.ot_reason || "Emergency line backlog extension"}
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          req.status === "AUTHORIZED"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : req.status === "REJECTED"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      {req.status === "PENDING" ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={authorizeMutation.isPending}
                            onClick={() => handleAuthorize(req)}
                            className="p-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 rounded-lg transition-colors"
                            title="Authorize OT"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedRejectItem(req)}
                            className="p-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 rounded-lg transition-colors"
                            title="Reject OT"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Reject Reason Modal */}
      {selectedRejectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-150">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              Reject Overtime Request
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Please provide a reason for rejecting the +{selectedRejectItem.ot_hours}h overtime request for{" "}
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {selectedRejectItem.full_name}
              </span>.
            </p>
            <form onSubmit={handleConfirmReject} className="space-y-4 text-xs">
              <textarea
                required
                rows={3}
                placeholder="e.g. Budget cap reached, or secondary line staff available..."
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
                  {rejectMutation.isPending ? "Rejecting..." : "Confirm Rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
