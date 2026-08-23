"use client";

import React from "react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useGlobalAuditLogQuery } from "@/hooks/useAuditLog";
import { History, X, Loader2, ShieldAlert } from "lucide-react";
import { formatLabel } from "@/lib/formatters";

/**
 * Action vocabulary matches backend/internal/consts/audit.go's full set — Phase 6's mock only had
 * CREATE/UPDATE; the real backend also emits EMP_CODE_REGENERATE, DISCIPLINARY_RECORD_CREATE/
 * UPDATE, DISCIPLINARY_SCAN_UPLOAD, TERMINATE, REINSTATE, PII_ERASURE (the last of which the
 * frontend can never trigger itself — see employees.ts's eraseEmployeePii — but the backend action
 * constant still exists and a real erasure done another way would show up here).
 */
const ACTION_LABELS: Record<string, string> = {
  CREATE: "Record Created",
  UPDATE: "Field Updated",
  EMP_CODE_REGENERATE: "Employee Code Regenerated",
  DISCIPLINARY_RECORD_CREATE: "Disciplinary Record Issued",
  DISCIPLINARY_RECORD_UPDATE: "Disciplinary Record Updated",
  DISCIPLINARY_SCAN_UPLOAD: "Disciplinary Scan Uploaded",
  TERMINATE: "Employee Terminated",
  REINSTATE: "Employee Reinstated",
  PII_ERASURE: "PII Right-to-Erasure Executed",
};

const PII_FIELDS = new Set(["national_id", "mobile_primary", "mobile_secondary", "emergency_contact_mobile", "address_line1", "address_line2"]);

export default function AuditLogDrawer() {
  const { isAuditDrawerOpen, setIsAuditDrawerOpen } = useWorkforceStore();
  const { data, isLoading, isError, error } = useGlobalAuditLogQuery(isAuditDrawerOpen);

  if (!isAuditDrawerOpen) return null;

  const logs = data?.entries ?? [];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-md bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">System Audit Trail Log</h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">GET /audit-log — SYSTEM_ADMIN only</p>
            </div>
          </div>
          <button onClick={() => setIsAuditDrawerOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 font-mono text-xs">
          {isLoading ? (
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-500 justify-center py-8">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading audit trail…
            </div>
          ) : isError ? (
            <p className="text-rose-600 dark:text-rose-400 text-center py-8">
              {error instanceof Error ? error.message : "Failed to load audit trail."}
            </p>
          ) : logs.length === 0 ? (
            <p className="text-slate-500 dark:text-slate-500 text-center py-8">No audit trail entries recorded yet.</p>
          ) : (
            logs.map((log) => {
              const isPiiField = Boolean(log.fieldName && PII_FIELDS.has(log.fieldName));
              return (
                <div key={log.id} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-500">
                    <span>{log.timestamp}</span>
                    <span>{log.ipAddress}</span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">
                    Target Employee: <span className="font-mono">{log.employeeId?.slice(0, 8)}…</span>
                  </p>
                  <p className="text-slate-900 dark:text-slate-200 font-semibold flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                      {ACTION_LABELS[log.action] ?? formatLabel(log.action)}
                    </span>
                    {log.fieldName && <span className="text-slate-500 dark:text-slate-400 text-[10px]">field: {formatLabel(log.fieldName)}</span>}
                  </p>
                  {(log.oldValue || log.newValue) && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-950 p-2 rounded border border-slate-200 dark:border-slate-800/80 space-y-0.5">
                      <div className="text-rose-600 dark:text-rose-400 truncate">- {isPiiField ? "[REDACTED]" : log.oldValue}</div>
                      <div className="text-blue-600 dark:text-blue-400 truncate">+ {isPiiField ? "[REDACTED]" : log.newValue}</div>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-500 pt-0.5">
                    <span>Actor: {log.changedBy}</span>
                    {isPiiField && (
                      <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" /> PII Redacted
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
