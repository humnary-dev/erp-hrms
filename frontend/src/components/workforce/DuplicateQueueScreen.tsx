"use client";

import React, { useEffect, useState } from "react";
import { Copy, X, Loader2, Check, Ban, AlertTriangle } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useDuplicateQueueQuery, useResolveDuplicateMutation } from "@/hooks/useDuplicates";

/**
 * Backend Phase 4 built `duplicate_queue` (GET /employees/duplicates, POST
 * /employees/duplicates/:id/resolve) with no frontend surface at all — this is that surface,
 * HR_ADMIN-only per backend/internal/consts/rbac.go's RoutePermissions. Reuses the hard-block vs.
 * soft-warning visual language AddEmployeeWizard's Step 1 already established for duplicate
 * detection (rose = hard/national-id match, amber = soft/mobile match).
 */
export default function DuplicateQueueScreen() {
  const { isDuplicateQueueOpen, setDuplicateQueueOpen } = useWorkforceStore();
  const [page, setPage] = useState(1);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const { data, isLoading, isError, error } = useDuplicateQueueQuery(page);
  const resolveMutation = useResolveDuplicateMutation();

  useEffect(() => {
    if (!isDuplicateQueueOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDuplicateQueueOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDuplicateQueueOpen, setDuplicateQueueOpen]);

  if (!isDuplicateQueueOpen) return null;

  const rows = data?.data ?? [];

  const resolve = (id: string, resolution: "MERGED" | "DISMISSED") => {
    resolveMutation.mutate({ id, resolution, notes: notesById[id] });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-3xl max-h-[85vh] overflow-hidden shadow-2xl flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Copy className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Duplicate Detection Queue</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">GET /employees/duplicates — HR_ADMIN only</p>
            </div>
          </div>
          <button
            onClick={() => setDuplicateQueueOpen(false)}
            className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-3 text-xs">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400 py-10">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading duplicate queue…
            </div>
          ) : isError ? (
            <p className="text-rose-600 dark:text-rose-400 text-center py-10">{error instanceof Error ? error.message : "Failed to load duplicate queue."}</p>
          ) : rows.length === 0 ? (
            <div className="text-center py-10 text-slate-500 dark:text-slate-400">
              <Check className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
              <p className="font-semibold text-slate-900 dark:text-slate-200">No unresolved duplicates</p>
            </div>
          ) : (
            rows.map((row) => {
              const isHard = row.match_type === "HARD" || row.match_type === "NATIONAL_ID";
              return (
                <div
                  key={row.id}
                  className={`p-3.5 rounded-lg border space-y-2 ${isHard ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/50" : "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40"}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className={`w-4 h-4 ${isHard ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}`} />
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${isHard ? "bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/30" : "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30"}`}>
                        {row.match_type}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">{row.status}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-500 font-mono">{row.created_at}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded p-2">
                      <p className="text-[9px] text-slate-500 dark:text-slate-500 uppercase">New Record</p>
                      <p className="font-semibold text-slate-900 dark:text-slate-200">{row.new_employee.name}</p>
                      <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">{row.new_employee.code ?? row.new_employee.id}</p>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded p-2">
                      <p className="text-[9px] text-slate-500 dark:text-slate-500 uppercase">Matched Existing Record</p>
                      <p className="font-semibold text-slate-900 dark:text-slate-200">{row.matched_employee.name}</p>
                      <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">{row.matched_employee.code ?? row.matched_employee.id}</p>
                    </div>
                  </div>

                  <input
                    type="text"
                    placeholder="Resolution notes (optional)"
                    value={notesById[row.id] ?? ""}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [row.id]: e.target.value }))}
                    className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-1.5 text-slate-900 dark:text-slate-200 text-[11px]"
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => resolve(row.id, "DISMISSED")}
                      disabled={resolveMutation.isPending}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 font-medium disabled:opacity-50"
                    >
                      <Ban className="w-3.5 h-3.5" /> Dismiss
                    </button>
                    <button
                      onClick={() => resolve(row.id, "MERGED")}
                      disabled={resolveMutation.isPending}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" /> Mark Merged
                    </button>
                  </div>
                </div>
              );
            })
          )}
          {resolveMutation.isError && (
            <p className="text-rose-600 dark:text-rose-400 text-center">
              {resolveMutation.error instanceof Error ? resolveMutation.error.message : "Failed to resolve duplicate."}
            </p>
          )}
        </div>

        {data && data.meta.total_pages > 1 && (
          <div className="px-6 py-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Page {data.meta.page} of {data.meta.total_pages}</span>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40">
                Prev
              </button>
              <button onClick={() => setPage((p) => (data.meta.total_pages > p ? p + 1 : p))} disabled={page >= data.meta.total_pages} className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40">
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
