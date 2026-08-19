"use client";

import React, { useState } from "react";
import { Employee } from "@/types/workforce";
import { formatDate, formatCurrency } from "@/lib/utils";
import { FileText, Printer, CheckCircle, AlertTriangle, Download, Eye, CalendarClock } from "lucide-react";
import { useTenantSettingsQuery } from "@/hooks/useSettings";
import { deriveContractEndDate } from "@/lib/contractEndDate";
import { useEmployeeContractsQuery } from "@/hooks/useEmployeeSubResources";
import NumericInput from "@/components/ui/NumericInput";
import { useAlertDialog } from "@/hooks/useConfirmDialog";

export default function ContractHistoryTab({ employee }: { employee: Employee }) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isExtendModalOpen, setIsExtendModalOpen] = useState(false);
  const [extendMonths, setExtendMonths] = useState(12);
  const [appliedContractTo, setAppliedContractTo] = useState<string | null>(null);
  const { data: tenantSettings } = useTenantSettingsQuery();
  const { data: contracts, isLoading: contractsLoading } = useEmployeeContractsQuery(employee.id);
  const activeContract = contracts?.[0];
  const alertDialog = useAlertDialog();

  const previewEndDate =
    activeContract && tenantSettings
      ? deriveContractEndDate(new Date(activeContract.toDate), extendMonths, tenantSettings.contract_end_pattern)
      : null;

  return (
    <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300">
      {/* Active Contract Card */}
      {contractsLoading ? (
        <div className="p-4 rounded border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">Loading contract history…</div>
      ) : activeContract ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-400" />
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{activeContract.contractNo}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30">
                ACTIVE
              </span>
            </div>
            <button
              onClick={() => setIsPreviewOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Reprint Contract</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-white dark:bg-slate-950/60 p-3 rounded border border-slate-200 dark:border-slate-800/80">
            <div>
              <p className="text-[10px] text-slate-500">Contract Type</p>
              <p className="font-medium text-slate-900 dark:text-slate-200">{activeContract.contractType}</p>
              {/* otherName (Khmer/Chinese) is secondary metadata — shown only as a subtle badge, never the primary value */}
              {(activeContract as unknown as { otherName?: string }).otherName && (
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 font-sans">
                  {(activeContract as unknown as { otherName?: string }).otherName}
                </p>
              )}
            </div>
            <div>
              <p className="text-[10px] text-slate-500">Valid From</p>
              <p className="font-medium text-slate-900 dark:text-slate-200">{formatDate(activeContract.fromDate)}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500">Valid To</p>
              <p className="font-medium text-slate-900 dark:text-slate-200">{formatDate(appliedContractTo ?? activeContract.toDate)}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500">Base Basic Wage</p>
              <p className="font-mono font-semibold text-blue-400">{formatCurrency(activeContract.basicSalary, employee.currency || "USD")}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">No active contract found.</div>
      )}

      {/* Contract Action Controls */}
      <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <button className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-medium">
          Pass Probation
        </button>
        <button className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-rose-600 dark:text-rose-300 border border-rose-300 dark:border-rose-900/50 font-medium">
          Fail Probation
        </button>
        <button
          onClick={() => setIsExtendModalOpen(true)}
          disabled={!activeContract}
          className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-medium disabled:opacity-50"
        >
          Extend Contract
        </button>
      </div>

      {/* Extend Contract Modal — contract_to preview via DeriveContractEndDate */}
      {isExtendModalOpen && activeContract && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-md w-full p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold">
                <CalendarClock className="w-4 h-4 text-blue-400" /> Extend Contract
              </div>
              <button onClick={() => setIsExtendModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">✕</button>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Extension Duration (Months)</label>
              <NumericInput
                min={1}
                value={extendMonths}
                onChange={(val) => setExtendMonths(val)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
              />
            </div>

            <div className="p-2.5 bg-blue-950/40 border border-blue-800/40 rounded flex items-center justify-between font-mono">
              <span className="text-slate-500 dark:text-slate-400">
                Computed contract_to ({tenantSettings?.contract_end_pattern ?? "…"}):
              </span>
              <span className="text-emerald-400 font-bold">{previewEndDate ? formatDate(previewEndDate.toISOString()) : "…"}</span>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setIsExtendModalOpen(false)} className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Cancel
              </button>
              <button
                onClick={() => {
                  if (previewEndDate) setAppliedContractTo(previewEndDate.toISOString().slice(0, 10));
                  setIsExtendModalOpen(false);
                }}
                disabled={!previewEndDate}
                className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold"
              >
                Confirm Extension
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contract Preview Modal */}
      {isPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Labor Contract Document — {activeContract?.contractNo}</h3>
              <button onClick={() => setIsPreviewOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">✕</button>
            </div>
            <div className="bg-white text-slate-900 p-6 rounded shadow font-serif space-y-4 text-sm">
              <div className="text-center font-bold uppercase text-base tracking-wide border-b pb-2">
                Labor Contract Agreement (Hợp Đồng Lao Động)
              </div>
              <p>This employment agreement is entered between Factory Corp and <strong>{employee.lastName} {employee.firstName}</strong> (Employee Code: {employee.empCode}).</p>
              <p><strong>Position:</strong> {employee.deptName} — {employee.lineName}</p>
              <p><strong>Skill Grade:</strong> {employee.grade}</p>
              <p><strong>Basic Wage:</strong> {formatCurrency(activeContract?.basicSalary, employee.currency || "USD")}</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setIsPreviewOpen(false)} className="px-4 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">Close</button>
              <button onClick={() => alertDialog({ title: "Print Contract", message: "Printing contract..." })} className="px-4 py-1.5 rounded bg-blue-600 text-white font-semibold flex items-center gap-1.5">
                <Printer className="w-4 h-4" /> Print
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
