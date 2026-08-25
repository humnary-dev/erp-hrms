"use client";

import React, { useState, useEffect } from "react";
import { X, FileSpreadsheet, AlertCircle, ShieldAlert } from "lucide-react";
import { useExportEmployeesMutation } from "@/hooks/useEmployeeMutations";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import StatusToast from "@/components/ui/StatusToast";
import ProgressBar from "@/components/ui/ProgressBar";

interface ExportEmployeesModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedEmployeeIds: string[];
  onExportSuccess?: () => void;
}

const PREDEFINED_REASONS = [
  { value: "ROUTINE_AUDIT", label: "Routine Internal / External HR Audit" },
  { value: "PAYROLL_PROCESSING", label: "Payroll Calculation & Bank Transfer" },
  { value: "MANAGEMENT_REPORTING", label: "Management Operational & Headcount Reporting" },
  { value: "COMPLIANCE_FILING", label: "Ministry of Labour / Statutory Compliance Filing" },
  { value: "OTHER", label: "Other / Custom Compliance Reason" },
];

export default function ExportEmployeesModal({
  isOpen,
  onClose,
  selectedEmployeeIds,
  onExportSuccess,
}: ExportEmployeesModalProps) {
  const [reasonCategory, setReasonCategory] = useState("ROUTINE_AUDIT");
  const [customReason, setCustomReason] = useState("");
  const [exportFormat, setExportFormat] = useState<"xlsx" | "csv">("xlsx");
  const exportMutation = useExportEmployeesMutation();
  const { errorMsg, flashError, clear } = useFlashStatus();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getFinalReasonCode = (): string => {
    if (reasonCategory === "OTHER") {
      return customReason.trim();
    }
    return reasonCategory;
  };

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    clear();

    const reason = getFinalReasonCode();
    if (!reason) {
      flashError("Please provide a valid compliance reason for exporting employee data.");
      return;
    }

    try {
      const res = await exportMutation.mutateAsync({
        reason_code: reason,
        employee_ids: selectedEmployeeIds.length > 0 ? selectedEmployeeIds : undefined,
        format: exportFormat,
      });

      if (res.url) {
        const link = document.createElement("a");
        link.href = res.url;
        link.setAttribute("download", `employees_export_${new Date().toISOString().slice(0, 10)}.${exportFormat}`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }

      if (onExportSuccess) {
        onExportSuccess();
      }
      onClose();
    } catch (err: unknown) {
      flashError(err instanceof Error ? err.message : "Failed to export employee registry data.");
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs z-50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl max-w-md w-full flex flex-col relative overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Export Employee Data
              </h3>
              <p className="text-[11px] text-slate-500">
                {selectedEmployeeIds.length > 0
                  ? `${selectedEmployeeIds.length} selected employee(s)`
                  : "All matching active employees"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ProgressBar active={exportMutation.isPending} barClassName="bg-teal-500" />

        {/* Body */}
        <form onSubmit={handleExport} className="p-5 space-y-4 text-xs">
          {errorMsg && <StatusToast variant="error" message={errorMsg} onDismiss={clear} />}

          {/* Compliance Notice */}
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <span className="font-semibold">Compliance Audit Requirement (§8):</span> All employee data exports are logged in the immutable audit trail with your account details and business reason.
            </div>
          </div>

          {/* Format Selector */}
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Export Format *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExportFormat("xlsx")}
                className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  exportFormat === "xlsx"
                    ? "bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-700 dark:text-teal-300 font-semibold"
                    : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => setExportFormat("csv")}
                className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  exportFormat === "csv"
                    ? "bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-700 dark:text-teal-300 font-semibold"
                    : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                <span>CSV (.csv)</span>
              </button>
            </div>
          </div>

          {/* Reason Category */}
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Business / Compliance Reason *
            </label>
            <select
              value={reasonCategory}
              onChange={(e) => setReasonCategory(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              {PREDEFINED_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {reasonCategory === "OTHER" && (
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Custom Reason Details *
              </label>
              <textarea
                required
                rows={2}
                maxLength={200}
                placeholder="Specify the operational or compliance reason for exporting this data…"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
              />
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={exportMutation.isPending || (reasonCategory === "OTHER" && !customReason.trim())}
              className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{exportMutation.isPending ? "Exporting…" : "Export Data"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
