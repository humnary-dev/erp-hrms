"use client";

import React, { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Employee } from "@/types/workforce";
import { formatDate, formatCurrency } from "@/lib/utils";
import { FileText, CalendarClock, Loader2, Eye } from "lucide-react";
import { useTenantSettingsQuery } from "@/hooks/useSettings";
import { deriveContractEndDate } from "@/lib/contractEndDate";
import { useEmployeeContractsQuery, useContractPrintMutation, useCreateContractHistoryMutation } from "@/hooks/useEmployeeSubResources";
import { workforceKeys } from "@/lib/api/queryKeys";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import NumericInput from "@/components/ui/NumericInput";
import StatusToast from "@/components/ui/StatusToast";
import PdfViewerModal from "@/components/ui/PdfViewerModal";
import { useThemeConfig } from "@/hooks/useThemeConfig";

export default function ContractHistoryTab({ employee }: { employee: Employee }) {
  const { themeConfig } = useThemeConfig();
  const queryClient = useQueryClient();
  const [isExtendModalOpen, setIsExtendModalOpen] = useState(false);
  const [extendMonths, setExtendMonths] = useState(12);
  const { data: tenantSettings } = useTenantSettingsQuery();
  const { data: contracts, isLoading: contractsLoading } = useEmployeeContractsQuery(employee.id);
  const activeContract = contracts?.[0];
  const printMutation = useContractPrintMutation();
  const extendMutation = useCreateContractHistoryMutation();
  const [printingId, setPrintingId] = useState<string | null>(null);
  const { successMsg, errorMsg, flashSuccess, flashError, clear } = useFlashStatus();

  // In-app PDF preview modal state
  const [pdfModalState, setPdfModalState] = useState<{
    isOpen: boolean;
    url: string | null;
    title: string;
    subtitle: string;
    filename: string;
    isLoading: boolean;
    isMerged?: boolean;
    errorMessage?: string | null;
  }>({
    isOpen: false,
    url: null,
    title: "Employment Contract",
    subtitle: "",
    filename: "contract.pdf",
    isLoading: false,
  });

  // Guards against a stale response overwriting the modal: nothing stops a user from clicking
  // Preview on a second contract row before the first row's request resolves (only the clicked
  // row's own button disables), so two mutateAsync calls for different contracts can be in flight
  // at once. Without this, whichever response happens to resolve last wins the shared
  // pdfModalState regardless of which click was actually most recent — the reported bug where
  // FDC's preview sometimes rendered the Probation template. Each call captures its own request id;
  // a response only gets applied if it's still the latest one requested.
  const printRequestIdRef = useRef(0);

  const handlePrint = async (contractId: string, contractNo?: string, contractType?: string) => {
    const requestId = ++printRequestIdRef.current;
    const docTitle = `Employment Contract - ${contractNo || "Document"}`;
    const docSubtitle = `${employee.firstName} ${employee.lastName} (${employee.empCode}) • ${contractType || "Contract"}`;
    const filename = `Contract_${employee.empCode}_${contractNo || contractId.slice(0, 8)}.pdf`;

    // Open embedded PDF modal in loading state immediately
    setPdfModalState({
      isOpen: true,
      url: null,
      title: docTitle,
      subtitle: docSubtitle,
      filename,
      isLoading: true,
      errorMessage: null,
    });
    setPrintingId(contractId);

    try {
      // Default (regenerate=false): re-serve the report already attached to this contract if one
      // exists (fast, no mailmerge); otherwise generate fresh AND persist it as this contract's
      // attached report, so the next Preview is fast and the row shows a "Report attached" badge.
      const result = await printMutation.mutateAsync({ employeeId: employee.id, contractId });
      if (printRequestIdRef.current !== requestId) return; // superseded by a later Preview click
      setPdfModalState((prev) => ({
        ...prev,
        url: result.url,
        isLoading: false,
        isMerged: result.merged,
      }));
      if (result.stored) {
        flashSuccess("Opened the contract report previously generated for this contract.");
      } else if (result.merged) {
        flashSuccess("Contract document generated with merged employee data and attached to this contract.");
      } else {
        flashSuccess("Opened boilerplate contract template (re-upload as .odt/.docx to enable automated variable merging) and attached to this contract.");
      }
      // A fresh generate persisted a new attachment — refresh history so the badge appears.
      if (!result.stored) {
        queryClient.invalidateQueries({ queryKey: workforceKeys.contracts(employee.id) });
      }
    } catch (err) {
      if (printRequestIdRef.current !== requestId) return; // superseded by a later Preview click
      setPdfModalState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Failed to generate contract PDF document.",
      }));
      flashError(err instanceof Error ? err.message : "Failed to generate the contract document.");
    } finally {
      if (printRequestIdRef.current === requestId) setPrintingId(null);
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
    <div className="relative space-y-6 text-xs text-slate-600 dark:text-slate-300">
      {successMsg && <StatusToast variant="success" message={successMsg} onDismiss={clear} />}
      {errorMsg && <StatusToast variant="error" message={errorMsg} onDismiss={clear} />}

      {/* Active Contract Card */}
      {contractsLoading ? (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">Loading contract history…</div>
      ) : activeContract ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className={`w-4 h-4 ${themeConfig.textAccent}`} />
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm font-mono">{activeContract.contractNo}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold">
                ACTIVE
              </span>
              {activeContract.reportAttached && (
                <span
                  className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold flex items-center gap-1"
                  title={activeContract.reportGeneratedAt ? `Report generated ${formatDate(activeContract.reportGeneratedAt)}` : "Report attached"}
                >
                  <FileText className="w-2.5 h-2.5" />
                  Report attached
                </span>
              )}
            </div>
            <button
              onClick={() => handlePrint(activeContract.id, activeContract.contractNo, activeContract.contractType)}
              disabled={printingId === activeContract.id}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${themeConfig.bgButton} disabled:opacity-50 text-white font-semibold text-xs shadow-xs transition-all`}
            >
              {printingId === activeContract.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>Preview & Print Contract</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800/80">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Contract Type</p>
              <p className="font-medium text-slate-900 dark:text-slate-200 mt-0.5">{activeContract.contractType}</p>
              {(activeContract as unknown as { otherName?: string }).otherName && (
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 font-sans">
                  {(activeContract as unknown as { otherName?: string }).otherName}
                </p>
              )}
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Valid From</p>
              <p className="font-medium font-mono text-slate-900 dark:text-slate-200 mt-0.5">{formatDate(activeContract.fromDate)}</p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Valid To</p>
              <p className="font-medium font-mono text-slate-900 dark:text-slate-200 mt-0.5">{formatDate(activeContract.toDate)}</p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Base Basic Wage</p>
              <p className={`font-mono font-semibold ${themeConfig.textAccent} mt-0.5`}>{formatCurrency(activeContract.basicSalary, employee.currency || "USD")}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">No active contract found.</div>
      )}

      {/* Contract History — every prior contract stage, not just the current one */}
      {!contractsLoading && previousContracts.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            Contract History
          </h4>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-mono font-semibold tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Contract No</th>
                  <th className="px-3 py-2.5">From</th>
                  <th className="px-3 py-2.5">To</th>
                  <th className="px-3 py-2.5">Basic Wage</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-slate-950/40">
                {previousContracts.map((contract) => (
                  <tr key={contract.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-200">{contract.contractType}</td>
                    <td className="px-3 py-2 font-mono font-bold text-slate-800 dark:text-slate-200">{contract.contractNo}</td>
                    <td className="px-3 py-2 font-mono">{formatDate(contract.fromDate)}</td>
                    <td className="px-3 py-2 font-mono">{contract.toDate ? formatDate(contract.toDate) : "—"}</td>
                    <td className="px-3 py-2 font-mono font-semibold">{formatCurrency(contract.basicSalary, employee.currency || "USD")}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${statusBadgeCls(contract.status)}`}>
                        {contract.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {contract.reportAttached && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold flex items-center gap-1"
                            title={contract.reportGeneratedAt ? `Report generated ${formatDate(contract.reportGeneratedAt)}` : "Report attached"}
                          >
                            <FileText className="w-2.5 h-2.5" />
                            Report
                          </span>
                        )}
                        <button
                          onClick={() => handlePrint(contract.id, contract.contractNo, contract.contractType)}
                          disabled={printingId === contract.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 disabled:opacity-50 text-xs font-semibold transition-colors"
                          title="Preview & Print Contract Document"
                        >
                          {printingId === contract.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Eye className="w-3 h-3" />}
                          <span>Preview</span>
                        </button>
                      </div>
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
        <button className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-semibold text-xs transition-colors">
          Pass Probation
        </button>
        <button
          onClick={() => setIsExtendModalOpen(true)}
          disabled={!activeContract}
          className={`px-3 py-1.5 rounded-lg ${themeConfig.bgButton} disabled:opacity-50 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-xs`}
        >
          <CalendarClock className="w-3.5 h-3.5" />
          <span>Extend Contract</span>
        </button>
        <button className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-semibold text-xs transition-colors">
          Terminate Contract
        </button>
      </div>

      {/* Extend Contract Modal — contract_to preview via DeriveContractEndDate */}
      {isExtendModalOpen && activeContract && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Extend Employment Contract</h3>
              <button onClick={() => setIsExtendModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">✕</button>
            </div>
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Extending <strong>{activeContract?.contractNo}</strong> ({activeContract?.contractType}).
              </p>
              <div>
                <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">Extension Duration (Months)</label>
                <NumericInput
                  value={extendMonths}
                  onChange={(val) => setExtendMonths(val)}
                  min={1}
                  max={60}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 text-xs text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div className={`p-3 rounded-lg border ${themeConfig.bgSoft} ${themeConfig.borderAccent}`}>
                <p className={`text-[10px] font-mono font-bold uppercase tracking-wider ${themeConfig.textAccent}`}>Policy-Derived End Date</p>
                <p className="text-sm font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {previewEndDate ? formatDate(previewEndDate.toISOString()) : "—"}
                </p>
                <p className="text-[10px] text-slate-500 mt-1 font-mono">
                  End-of-month alignment: {tenantSettings?.contract_end_pattern || "STANDARD_CALENDAR"}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setIsExtendModalOpen(false)} disabled={extendMutation.isPending} className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold disabled:opacity-50">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!activeContract?.employmentContractId || !activeContract.toDate) return;
                  try {
                    await extendMutation.mutateAsync({
                      employeeId: employee.id,
                      payload: {
                        employment_contract_id: activeContract.employmentContractId,
                        // The renewed contract starts the day the current one ends — matches the
                        // Policy-Derived End Date preview below, which anchors off the same date.
                        contract_from: activeContract.toDate,
                        duration_months: extendMonths,
                        basic_salary: activeContract.basicSalary,
                      },
                    });
                    setIsExtendModalOpen(false);
                    flashSuccess(`Contract extended to ${previewEndDate ? formatDate(previewEndDate.toISOString()) : "the new end date"}.`);
                  } catch (err) {
                    flashError(err instanceof Error ? err.message : "Failed to extend the contract.");
                  }
                }}
                disabled={!previewEndDate || !activeContract?.employmentContractId || extendMutation.isPending}
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg ${themeConfig.bgButton} disabled:opacity-50 text-white font-semibold text-xs shadow-xs`}
              >
                {extendMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Extension</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared Embedded In-App PDF Viewer Modal */}
      <PdfViewerModal
        isOpen={pdfModalState.isOpen}
        onClose={() => setPdfModalState((prev) => ({ ...prev, isOpen: false }))}
        url={pdfModalState.url}
        title={pdfModalState.title}
        subtitle={pdfModalState.subtitle}
        filename={pdfModalState.filename}
        isLoading={pdfModalState.isLoading}
        isMerged={pdfModalState.isMerged}
        errorMessage={pdfModalState.errorMessage}
      />
    </div>
  );
}
