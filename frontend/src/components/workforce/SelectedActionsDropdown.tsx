"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, IdCard, FileCheck2, ShieldCheck, FileText, Loader2 } from "lucide-react";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useEmployeeQuery } from "@/hooks/useEmployee";
import { useQueryClient } from "@tanstack/react-query";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  useEmployeeContractsQuery,
  useContractPrintMutation,
  useContractsPrintMergedMutation,
  useEmployeeIdCardPrintMutation,
  useLaborMinistryCertificationPrintMutation,
  useNssfFormPrintMutation,
} from "@/hooks/useEmployeeSubResources";
import PdfViewerModal from "@/components/ui/PdfViewerModal";

/**
 * Report menu for the Employee List's selection banner (see
 * todos/Employee_List_Actions_Dropdown_Wire_Report_Generation_backend_frontend.md and
 * todos/MOD-01/Last_Contract_Report_Bulk_Multi_Employee_Selection_backend_frontend.md).
 * All 4 report types call real backend endpoints — each resolves the tenant's current Template
 * Settings upload for its type (mailmerge) and falls back to a built-in HTML layout if none is
 * uploaded yet.
 *
 * Single employee selected (1 worker):
 * - Last Contract Report, ID Card, Labor Ministry, and NSSF Form preview immediately in PdfViewerModal.
 *
 * Multiple employees selected (>1 workers):
 * - Last Contract Report: generates a single merged PDF containing the latest contract for each selected
 *   worker and previews directly in PdfViewerModal.
 * - Employee ID Card: renders a combined roster sheet PDF and previews directly in PdfViewerModal.
 * - Labor Ministry & NSSF Form: single-worker document certificates (disabled when >1 workers selected).
 */
export default function SelectedActionsDropdown({ selectedEmployeeIds }: { selectedEmployeeIds: string[] }) {
  const { themeConfig } = useThemeConfig();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isMultiSelect = selectedEmployeeIds.length > 1;
  const singleEmployeeId = selectedEmployeeIds.length === 1 ? selectedEmployeeIds[0] : null;
  const employeeQuery = useEmployeeQuery(singleEmployeeId);
  const contractsQuery = useEmployeeContractsQuery(singleEmployeeId);
  const printMutation = useContractPrintMutation();
  const printMergedMutation = useContractsPrintMergedMutation();
  const idCardMutation = useEmployeeIdCardPrintMutation();
  const laborMinistryMutation = useLaborMinistryCertificationPrintMutation();
  const nssfFormMutation = useNssfFormPrintMutation();
  const [isPrinting, setIsPrinting] = useState(false);

  // Document preview modal state (used for single-worker reports and multi-worker merged reports)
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

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const latestContract = contractsQuery.data?.[0];
  const lastContractReportDisabled =
    !isMultiSelect && (!singleEmployeeId || !latestContract || contractsQuery.isLoading);
  const lastContractReportTitle =
    !isMultiSelect && !latestContract && !contractsQuery.isLoading
      ? "This employee has no contract history"
      : undefined;

  const handleLastContractReport = async () => {
    setIsOpen(false);
    const today = new Date().toISOString().slice(0, 10);

    if (isMultiSelect) {
      const count = selectedEmployeeIds.length;
      setPdfModalState({
        isOpen: true,
        url: null,
        title: `Employment Contracts (${count} Employees)`,
        subtitle: `${count} employees selected • Merged PDF`,
        filename: `Employment_Contracts_Merged_${today}.pdf`,
        isLoading: true,
        errorMessage: null,
      });
      setIsPrinting(true);
      try {
        const result = await printMergedMutation.mutateAsync(selectedEmployeeIds);
        setPdfModalState((prev) => ({
          ...prev,
          url: result.url,
          isLoading: false,
          isMerged: true,
          subtitle: `${result.merged_employees} of ${result.total_employees} contracts merged${
            result.skipped_count > 0 ? ` (${result.skipped_count} skipped)` : ""
          }`,
        }));
        // Invalidate contracts queries to keep contract history previews fresh
        queryClient.invalidateQueries({ queryKey: workforceKeys.all });
      } catch (err) {
        setPdfModalState((prev) => ({
          ...prev,
          isLoading: false,
          errorMessage: err instanceof Error ? err.message : "Failed to generate the merged contract document.",
        }));
      } finally {
        setIsPrinting(false);
      }
      return;
    }

    if (!singleEmployeeId || !latestContract || !employeeQuery.data) return;
    const employee = employeeQuery.data;
    const docTitle = `Employment Contract - ${latestContract.contractNo}`;
    const docSubtitle = `${employee.firstName} ${employee.lastName} (${employee.empCode}) • ${latestContract.contractType || "Contract"}`;
    const filename = `Contract_${employee.empCode}_${latestContract.contractNo}.pdf`;

    setPdfModalState({ isOpen: true, url: null, title: docTitle, subtitle: docSubtitle, filename, isLoading: true, errorMessage: null });
    setIsPrinting(true);
    try {
      // regenerate:true always re-runs the mailmerge/PDF and overwrites the report attached to the
      // employee's latest contract, so the Last Contract Report always reflects current data.
      const result = await printMutation.mutateAsync({ employeeId: singleEmployeeId, contractId: latestContract.id, regenerate: true });
      setPdfModalState((prev) => ({ ...prev, url: result.url, isLoading: false, isMerged: result.merged }));
      queryClient.invalidateQueries({ queryKey: workforceKeys.contracts(singleEmployeeId) });
    } catch (err) {
      setPdfModalState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Failed to generate the contract document.",
      }));
    } finally {
      setIsPrinting(false);
    }
  };

  const handleIdCardReport = async () => {
    setIsOpen(false);
    const count = selectedEmployeeIds.length;
    const today = new Date().toISOString().slice(0, 10);
    setPdfModalState({
      isOpen: true,
      url: null,
      title: "Employee ID Card Report",
      subtitle: `${count} employee${count === 1 ? "" : "s"} selected`,
      filename: `Employee_ID_Cards_${today}.pdf`,
      isLoading: true,
      errorMessage: null,
    });
    setIsPrinting(true);
    try {
      const result = await idCardMutation.mutateAsync(selectedEmployeeIds);
      setPdfModalState((prev) => ({ ...prev, url: result.url, isLoading: false }));
    } catch (err) {
      setPdfModalState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Failed to generate the ID card report.",
      }));
    } finally {
      setIsPrinting(false);
    }
  };

  const handleLaborMinistryReport = async () => {
    setIsOpen(false);
    if (!singleEmployeeId || !employeeQuery.data) return;
    const employee = employeeQuery.data;
    setPdfModalState({
      isOpen: true,
      url: null,
      title: "Job Certification for Labor Ministry",
      subtitle: `${employee.firstName} ${employee.lastName} (${employee.empCode})`,
      filename: `Labor_Ministry_Certification_${employee.empCode}.pdf`,
      isLoading: true,
      errorMessage: null,
    });
    setIsPrinting(true);
    try {
      const result = await laborMinistryMutation.mutateAsync(singleEmployeeId);
      setPdfModalState((prev) => ({ ...prev, url: result.url, isLoading: false }));
    } catch (err) {
      setPdfModalState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Failed to generate the Labor Ministry certification.",
      }));
    } finally {
      setIsPrinting(false);
    }
  };

  const handleNssfFormReport = async () => {
    setIsOpen(false);
    if (!singleEmployeeId || !employeeQuery.data) return;
    const employee = employeeQuery.data;
    setPdfModalState({
      isOpen: true,
      url: null,
      title: "NSSF Form",
      subtitle: `${employee.firstName} ${employee.lastName} (${employee.empCode})`,
      filename: `NSSF_Form_${employee.empCode}.pdf`,
      isLoading: true,
      errorMessage: null,
    });
    setIsPrinting(true);
    try {
      const result = await nssfFormMutation.mutateAsync(singleEmployeeId);
      setPdfModalState((prev) => ({ ...prev, url: result.url, isLoading: false }));
    } catch (err) {
      setPdfModalState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Failed to generate the NSSF form.",
      }));
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold text-white ${themeConfig.bgButton} ${themeConfig.bgButtonHover} shadow-md transition-colors cursor-pointer`}
      >
        <FileText className="w-3.5 h-3.5" />
        <span>Actions</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div className="p-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Generate Report</span>
          </div>
          <div className="p-1.5">
            <button
              type="button"
              onClick={handleLastContractReport}
              disabled={lastContractReportDisabled || isPrinting}
              title={lastContractReportTitle}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors text-left cursor-pointer"
            >
              {isPrinting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />}
              <span>Last Contract Report</span>
            </button>

            <button
              type="button"
              onClick={handleIdCardReport}
              disabled={isPrinting}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors text-left cursor-pointer"
            >
              {isPrinting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <IdCard className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />}
              <span>Employee ID Card Report</span>
            </button>

            <button
              type="button"
              onClick={handleLaborMinistryReport}
              disabled={isMultiSelect || isPrinting}
              title={isMultiSelect ? "Select exactly one employee to generate this report" : undefined}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors text-left cursor-pointer"
            >
              {isPrinting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />}
              <span>Job Certification for Labor Ministry Report</span>
            </button>

            <button
              type="button"
              onClick={handleNssfFormReport}
              disabled={isMultiSelect || isPrinting}
              title={isMultiSelect ? "Select exactly one employee to generate this report" : undefined}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors text-left cursor-pointer"
            >
              {isPrinting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCheck2 className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />}
              <span>NSSF Form Report</span>
            </button>
          </div>
        </div>
      )}

      {/* Direct single/merged document preview modal */}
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
