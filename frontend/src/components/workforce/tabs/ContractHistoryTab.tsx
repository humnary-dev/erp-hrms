"use client";

import React, { useState } from "react";
import { Employee } from "@/types/workforce";
import { formatDate, formatCurrency } from "@/lib/utils";
import { FileText, Printer, CalendarClock, Loader2 } from "lucide-react";
import { useTenantSettingsQuery } from "@/hooks/useSettings";
import { deriveContractEndDate } from "@/lib/contractEndDate";
import { useEmployeeContractsQuery, useContractPrintMutation } from "@/hooks/useEmployeeSubResources";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import NumericInput from "@/components/ui/NumericInput";
import StatusToast from "@/components/ui/StatusToast";

export default function ContractHistoryTab({ employee }: { employee: Employee }) {
  const [isExtendModalOpen, setIsExtendModalOpen] = useState(false);
  const [extendMonths, setExtendMonths] = useState(12);
  const [appliedContractTo, setAppliedContractTo] = useState<string | null>(null);
  const { data: tenantSettings } = useTenantSettingsQuery();
  const { data: contracts, isLoading: contractsLoading } = useEmployeeContractsQuery(employee.id);
  const activeContract = contracts?.[0];
  const printMutation = useContractPrintMutation();
  const [printingId, setPrintingId] = useState<string | null>(null);
  const { successMsg, errorMsg, flashSuccess, flashError, clear } = useFlashStatus();

  const handlePrint = async (contractId: string) => {
    // Open the tab synchronously, in direct response to the click — the merge+PDF-conversion
    // round trip below can take a few seconds, and window.open() called after an awaited async
    // gap loses the browser's user-gesture token, so real browsers silently popup-block it if we
    // waited for the URL first. Navigate this already-open tab once the URL is ready instead.
    const printWindow = window.open("", "_blank");
    setPrintingId(contractId);
    try {
      const result = await printMutation.mutateAsync({ employeeId: employee.id, contractId });
      if (printWindow) {
        printWindow.location.href = result.url;
      } else {
        window.open(result.url, "_blank");
      }
      if (result.merged) {
        flashSuccess("Contract document generated and opened in a new tab.");
      } else {
        flashSuccess("Opened the boilerplate template as-is — this file format (.doc) doesn't support merging in employee data. Re-upload the template as .odt/.docx to enable it.");
      }
    } catch (err) {
      printWindow?.close();
      flashError(err instanceof Error ? err.message : "Failed to generate the contract document.");
    } finally {
      setPrintingId(null);
    }
  };

  const previewEndDate =
    activeContract && tenantSettings
      ? deriveContractEndDate(new Date(activeContract.toDate), extendMonths, tenantSettings.contract_end_pattern)
      : null;

  // contracts is ordered contract_from DESC (see fetchContractHistory), so everything after index 0
  // is prior history — the Active Contract Card above already covers the current one.
  const previousContracts = contracts?.slice(1) ?? [];

  const statusBadgeCls = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return "bg-blue-500/20 text-blue-300 border-blue-500/30";
      case "RENEWED":
        return "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700";
      case "TERMINATED":
        return "bg-rose-500/20 text-rose-300 border-rose-500/30";
      default:
        return "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700";
    }
  };

  return (
    <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300">
      {successMsg && <StatusToast variant="success" message={successMsg} onDismiss={clear} />}
      {errorMsg && <StatusToast variant="error" message={errorMsg} onDismiss={clear} />}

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
              onClick={() => handlePrint(activeContract.id)}
              disabled={printingId === activeContract.id}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold transition-colors"
            >
              {printingId === activeContract.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
              <span>Reprint Contract</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-white dark:bg-slate-950/60 p-3 rounded border border-slate-200 dark:border-slate-800/80">
            <div>
              <p className="text-[10px] text-slate-500">Contract Type</p>
              <p className="font-medium text-slate-900 dark:text-slate-200">{activeContract.contractType}</p>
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

      {/* Contract History — every prior contract stage, not just the current one */}
      {!contractsLoading && previousContracts.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            Contract History
          </h4>
          <div className="overflow-x-auto rounded border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-mono font-semibold tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">From</th>
                  <th className="px-3 py-2">To</th>
                  <th className="px-3 py-2">Basic Wage</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 bg-white dark:bg-slate-950/40">
                {previousContracts.map((contract) => (
                  <tr key={contract.id}>
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-200">{contract.contractType}</td>
                    <td className="px-3 py-2">{formatDate(contract.fromDate)}</td>
                    <td className="px-3 py-2">{contract.toDate ? formatDate(contract.toDate) : "—"}</td>
                    <td className="px-3 py-2 font-mono">{formatCurrency(contract.basicSalary, employee.currency || "USD")}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${statusBadgeCls(contract.status)}`}>
                        {contract.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        onClick={() => handlePrint(contract.id)}
                        disabled={printingId === contract.id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 border border-slate-200 dark:border-slate-700 disabled:opacity-50 transition-colors"
                        title="Print Contract Document"
                      >
                        {printingId === contract.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Printer className="w-3 h-3" />}
                        <span className="text-[10px] font-medium">Print</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Contract Action Controls */}
      <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <button className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-medium">
          Pass Probation
        </button>
        <button
          onClick={() => setIsExtendModalOpen(true)}
          disabled={!activeContract}
          className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold transition-colors flex items-center gap-1.5"
        >
          <CalendarClock className="w-3.5 h-3.5" />
          <span>Extend Contract</span>
        </button>
        <button className="px-3 py-1.5 rounded bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-medium">
          Terminate Contract
        </button>
      </div>

      {/* Extend Contract Modal — contract_to preview via DeriveContractEndDate */}
      {isExtendModalOpen && activeContract && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Extend Employment Contract</h3>
              <button onClick={() => setIsExtendModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">✕</button>
            </div>
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Extending <strong>{activeContract?.contractNo}</strong> ({activeContract?.contractType}).
              </p>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Extension Duration (Months)</label>
                <NumericInput
                  value={extendMonths}
                  onChange={(val) => setExtendMonths(val)}
                  min={1}
                  max={60}
                  className="w-full bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded p-1.5 text-xs text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div className="p-3 bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 rounded">
                <p className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">Policy-Derived End Date</p>
                <p className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {previewEndDate ? formatDate(previewEndDate.toISOString()) : "—"}
                </p>
                <p className="text-[10px] text-slate-500 mt-1">
                  End-of-month alignment: {tenantSettings?.contract_end_pattern || "STANDARD_CALENDAR"}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setIsExtendModalOpen(false)} className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Cancel
              </button>
              <button
                onClick={() => {
                  if (previewEndDate) {
                    setAppliedContractTo(previewEndDate.toISOString());
                    setIsExtendModalOpen(false);
                  }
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
    </div>
  );
}
