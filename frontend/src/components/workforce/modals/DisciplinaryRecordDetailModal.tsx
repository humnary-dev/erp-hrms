"use client";

import React, { useState } from "react";
import Modal from "@/components/ui/Modal";
import PdfViewerModal from "@/components/ui/PdfViewerModal";
import { DisciplinaryRecord, Employee } from "@/types/workforce";
import {
  ShieldAlert,
  User,
  ShieldCheck,
  FileText,
  Upload,
  Printer,
  CheckCircle2,
  Paperclip,
  Loader2,
  Check,
  Bookmark,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import { formatDate } from "@/lib/utils";
import { formatLabel } from "@/lib/formatters";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import {
  usePatchDisciplinaryRecordMutation,
  useApproveDisciplinaryRecordMutation,
  useUploadDisciplinaryScanMutation,
  usePrintDisciplinaryRecordMutation
} from "@/hooks/useEmployeeMutations";
import { fetchDisciplinaryScanDownloadUrl } from "@/lib/api/employees";

type DocCategory = "DAMAGE_PHOTO" | "SIGNED_ACKNOWLEDGEMENT" | "OTHER";

/**
 * Best-effort categorisation of scans by doc_label prefix.
 * The backend stores doc_category as a prefix in the label
 * (e.g. "DAMAGE_PHOTO 2024-08-24"), so we match on that.
 * Anything unrecognised falls into "evidence".
 */
function categoriseScan(scan: { docLabel: string }): "evidence" | "reference" {
  const label = (scan.docLabel ?? "").toUpperCase();
  if (label.startsWith("SIGNED_ACKNOWLEDGEMENT")) return "reference";
  if (label.startsWith("DAMAGE_PHOTO") || label.startsWith("OTHER")) return "evidence";
  // Unknown prefix → evidence panel
  return "evidence";
}

interface DisciplinaryRecordDetailModalProps {
  employeeId: string;
  employee: Employee;
  record: DisciplinaryRecord;
  detail: DisciplinaryRecord | undefined;
  isOpen: boolean;
  onClose: () => void;
}

export default function DisciplinaryRecordDetailModal({
  employeeId,
  employee,
  record,
  detail,
  isOpen,
  onClose
}: DisciplinaryRecordDetailModalProps) {
  const { themeConfig } = useThemeConfig();
  const [resolutionNotes, setResolutionNotes] = useState(detail?.resolutionNotes ?? "");
  const patchMutation = usePatchDisciplinaryRecordMutation();
  const approveMutation = useApproveDisciplinaryRecordMutation();
  const uploadMutation = useUploadDisciplinaryScanMutation();

  const handleResolve = async () => {
    await patchMutation.mutateAsync({
      employeeId,
      recordId: record.id,
      payload: {
        status: "CLOSED",
        resolution_notes: resolutionNotes,
      },
    });
    onClose();
  };

  const handleApprove = async () => {
    await approveMutation.mutateAsync({
      employeeId,
      recordId: record.id,
    });
  };

  const printMutation = usePrintDisciplinaryRecordMutation();

  // In-app PDF preview modal state — lets HR review the report before deciding to print/download,
  // instead of dropping the generated PDF straight into a new browser tab.
  const [pdfModalState, setPdfModalState] = useState<{
    isOpen: boolean;
    url: string | null;
    title: string;
    subtitle: string;
    filename: string;
    isLoading: boolean;
    errorMessage?: string | null;
  }>({
    isOpen: false,
    url: null,
    title: "Disciplinary Record Report",
    subtitle: "",
    filename: "disciplinary-record.pdf",
    isLoading: false,
  });

  const handlePrint = () => {
    setPdfModalState({
      isOpen: true,
      url: null,
      title: "Disciplinary Record Report",
      subtitle: `${employee.firstName} ${employee.lastName} (${employee.empCode}) • ${record.referenceNo}`,
      filename: `Disciplinary_${employee.empCode}_${record.referenceNo}.pdf`,
      isLoading: true,
      errorMessage: null,
    });
    printMutation.mutate(
      { employeeId, recordId: record.id },
      {
        onSuccess: (data) => {
          setPdfModalState((prev) => ({ ...prev, url: data.url, isLoading: false }));
        },
        onError: (err) => {
          setPdfModalState((prev) => ({
            ...prev,
            isLoading: false,
            errorMessage: err instanceof Error ? err.message : "Failed to generate report PDF.",
          }));
        },
      }
    );
  };

  if (!detail) return null;

  const scans = detail.scans ?? [];
  const evidenceScans = scans.filter((s) => categoriseScan(s) === "evidence");
  const referenceScans = scans.filter((s) => categoriseScan(s) === "reference");

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Disciplinary Record Detail"
      subtitle={record.referenceNo}
      icon={<ShieldAlert className="w-4 h-4" />}
      size="standard"
      footer={
        <div className="w-full flex items-center justify-between">
          <button
            type="button"
            onClick={handlePrint}
            disabled={printMutation.isPending}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs transition-colors disabled:opacity-50"
          >
            {printMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Printer className="w-3 h-3" />}
            <span>Print Report</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            {detail.status !== "CLOSED" && (
              <>
                {!detail.approvedBy && (
                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={approveMutation.isPending}
                    className="px-4 py-1.5 rounded-lg font-semibold text-xs text-white bg-amber-500 hover:bg-amber-600 disabled:opacity-50 transition-opacity flex items-center gap-1.5 shadow-xs"
                  >
                    {approveMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                    Approve Notice
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResolve}
                  disabled={patchMutation.isPending}
                  className={`px-4 py-1.5 rounded-lg font-semibold text-xs text-white ${themeConfig.bgButton} hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center gap-1.5 shadow-xs`}
                >
                  {patchMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  Resolve & Close
                </button>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="p-5 space-y-4">
        {/* Reference & Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Reference No</span>
            <p className="font-mono font-bold text-slate-900 dark:text-slate-100">{record.referenceNo}</p>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Incident Date</span>
            <p className="text-slate-700 dark:text-slate-300">{formatDate(record.incidentDate)}</p>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Current Status</span>
            <div>
              <Badge variant="outline" className="font-mono">
                {formatLabel(detail.status)}
              </Badge>
            </div>
          </div>
        </div>

        {/* Employee Info */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Employee Code</span>
            <p className="font-mono font-bold text-slate-900 dark:text-slate-100">{employee.empCode}</p>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Employee Name</span>
            <p className="text-sm text-slate-700 dark:text-slate-300">{employee.firstName} {employee.lastName}</p>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Preferred Name</span>
            <p className="text-sm text-slate-700 dark:text-slate-300">{employee.preferredName || "—"}</p>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Date Joined</span>
            <p className="text-sm text-slate-700 dark:text-slate-300">{formatDate(employee.joinDate)}</p>
          </div>
        </div>

        {/* Violation Description — full width */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-rose-400" /> Violation Description
          </h4>
          <p className="text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
            {detail.description || "No detailed description provided."}
          </p>
        </div>

        {/* Resolution / Solution — full width */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Resolution / Solution
          </h4>
          <textarea
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
            disabled={detail.status === "CLOSED"}
            placeholder="Enter the solution or resolution notes..."
            className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-60"
            rows={2}
          />
          {detail.status === "CLOSED" && (
            <p className="text-[10px] text-slate-400 italic mt-1">Record is closed. Resolution is locked.</p>
          )}
        </div>

        {/* Issued By (left) / Approved By (right) */}
        <div className="flex items-start justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
              <User className="w-3 h-3" /> Issued By
            </span>
            <p className="text-sm text-slate-700 dark:text-slate-300">{detail.issuedBy || "System"}</p>
          </div>
          <div className="space-y-1 text-right">
            <span className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1 justify-end">
              <ShieldCheck className="w-3 h-3" /> Approved By
            </span>
            <p className="text-sm text-slate-700 dark:text-slate-300">{detail.approvedBy || "Not yet approved"}</p>
          </div>
        </div>

        {/* Evidence & Attachment (50%) + Signed Copy (50%) */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Evidence & Attachment */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Paperclip className="w-3.5 h-3.5 text-slate-400" /> Evidence & Attachment
                </h4>
                <label className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold cursor-pointer transition-colors ${uploadMutation.isPending ? "opacity-50 pointer-events-none" : "hover:bg-slate-200 dark:hover:bg-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`}>
                  <Upload className="w-3 h-3" />
                  {uploadMutation.isPending ? "Uploading…" : "Upload"}
                  <input
                    type="file"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      await uploadMutation.mutateAsync({ employeeId, recordId: record.id, file: f, docCategory: "DAMAGE_PHOTO" });
                      e.target.value = "";
                    }}
                    disabled={uploadMutation.isPending}
                  />
                </label>
              </div>
              {evidenceScans.length === 0 ? (
                <div className="p-3 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-slate-400 text-xs italic">
                  No evidence photos uploaded.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {evidenceScans.map((scan) => (
                    <button
                      key={scan.docId}
                      type="button"
                      onClick={async () => {
                        try {
                          const url = await fetchDisciplinaryScanDownloadUrl(employeeId, record.id, scan.docId);
                          window.open(url, "_blank");
                        } catch { /* presigned URL fetch failed — ignore */ }
                      }}
                      className="w-full flex items-center justify-between p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left"
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{scan.docLabel}</span>
                      </div>
                      <span className="text-[9px] text-slate-400 font-mono shrink-0 ml-2">{formatDate(scan.uploadedAt)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Signed Copy */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Bookmark className="w-3.5 h-3.5 text-slate-400" /> Signed Copy
                </h4>
                <label className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold cursor-pointer transition-colors ${uploadMutation.isPending ? "opacity-50 pointer-events-none" : "hover:bg-slate-200 dark:hover:bg-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`}>
                  <Upload className="w-3 h-3" />
                  {uploadMutation.isPending ? "Uploading…" : "Upload"}
                  <input
                    type="file"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      await uploadMutation.mutateAsync({ employeeId, recordId: record.id, file: f, docCategory: "SIGNED_ACKNOWLEDGEMENT" });
                      e.target.value = "";
                    }}
                    disabled={uploadMutation.isPending}
                  />
                </label>
              </div>
              {referenceScans.length === 0 ? (
                <div className="p-3 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-slate-400 text-xs italic">
                  No signed copies uploaded.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {referenceScans.map((scan) => (
                    <button
                      key={scan.docId}
                      type="button"
                      onClick={async () => {
                        try {
                          const url = await fetchDisciplinaryScanDownloadUrl(employeeId, record.id, scan.docId);
                          window.open(url, "_blank");
                        } catch { /* presigned URL fetch failed — ignore */ }
                      }}
                      className="w-full flex items-center justify-between p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left"
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{scan.docLabel}</span>
                      </div>
                      <span className="text-[9px] text-slate-400 font-mono shrink-0 ml-2">{formatDate(scan.uploadedAt)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
    <PdfViewerModal
      isOpen={pdfModalState.isOpen}
      onClose={() => setPdfModalState((prev) => ({ ...prev, isOpen: false }))}
      url={pdfModalState.url}
      title={pdfModalState.title}
      subtitle={pdfModalState.subtitle}
      filename={pdfModalState.filename}
      isLoading={pdfModalState.isLoading}
      errorMessage={pdfModalState.errorMessage}
    />
    </>
  );
}