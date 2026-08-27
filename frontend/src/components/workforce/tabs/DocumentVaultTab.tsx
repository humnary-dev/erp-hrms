"use client";

import React, { useState, useEffect } from "react";
import { Employee, DocumentRecord } from "@/types/workforce";
import { formatDate } from "@/lib/utils";
import { FileText, Upload, Eye, ShieldCheck, Clock, RefreshCw, Loader2, Sparkles, AlertCircle } from "lucide-react";
import { useEmployeeDocumentsQuery, useDetectDocumentMutation, useUploadDocumentMutation } from "@/hooks/useEmployeeSubResources";
import { usePatchEmployeeNationalIdMutation } from "@/hooks/useEmployeeMutations";
import { fetchDocumentDownloadUrl } from "@/lib/api/employees";
import type { DocumentDetectDTO } from "@/lib/api/types";

// Keyed off backend RequiredDocsByContractCode (documentchecklist.go). Backend's tbl_employment_contract
// seed codes are PERMANENT/PROBATION/FDC/TEMP/APPRENTICE/AGENCY; PROBATION and AGENCY intentionally have
// no row there ("unmapped code = nothing required"), so they're omitted here too rather than falling
// back to a generic default set.
const REQUIRED_DOCS_BY_CONTRACT_CODE: Record<string, { name: string; cat: DocumentRecord["category"] }[]> = {
  PERMANENT: [
    { name: "National ID Card Scan", cat: "NATIONAL_ID" },
    { name: "Medical Fitness Clearance", cat: "HEALTH_CLEARANCE" },
    { name: "Vocational Degree Certificate", cat: "EDUCATION" },
    { name: "Permanent Employment Contract", cat: "CONTRACT" },
  ],
  // Backend reconciles "FDC" (fixed-duration contract) to the doc matrix's "CONTRACT" row.
  FDC: [
    { name: "National ID Card Scan", cat: "NATIONAL_ID" },
    { name: "Medical Fitness Clearance", cat: "HEALTH_CLEARANCE" },
    { name: "Fixed-Duration Employment Contract", cat: "CONTRACT" },
  ],
  TEMP: [
    { name: "National ID Card Scan", cat: "NATIONAL_ID" },
    { name: "Medical Fitness Clearance", cat: "HEALTH_CLEARANCE" },
  ],
  APPRENTICE: [
    { name: "National ID Card Scan", cat: "NATIONAL_ID" },
    { name: "Medical Fitness Clearance", cat: "HEALTH_CLEARANCE" },
    { name: "Vocational Degree Certificate", cat: "EDUCATION" },
  ],
};

export const ALL_DOCUMENT_TYPES: { cat: string; name: string }[] = [
  { cat: "NATIONAL_ID", name: "National ID Card" },
  { cat: "DRIVER_LICENSE", name: "Driver License" },
  { cat: "MEDICAL_CHECK", name: "Medical Check" },
  { cat: "PASSPORT", name: "Passport" },
  { cat: "VISA", name: "Visa" },
  { cat: "HEALTH_CLEARANCE", name: "Medical Fitness Clearance" },
  { cat: "WORK_PERMIT", name: "Work Permit" },
  { cat: "NSSF_CARD", name: "NSSF Card" },
  { cat: "EDUCATION", name: "Vocational / Degree Certificate" },
  { cat: "CONTRACT", name: "Employment Contract" },
  { cat: "ADDRESS_PROOF", name: "Proof of Address / Residence" },
  { cat: "BANK_PROOF", name: "Bank Account Passbook / Statement" },
  { cat: "RELIEVING_LETTER", name: "Relieving / Experience Letter" },
  { cat: "AGENCY_AGREEMENT", name: "Agency Agreement" },
  { cat: "OTHER", name: "Other Document" },
];

export default function DocumentVaultTab({ employee }: { employee: Employee }) {
  const { data: documents, isLoading: documentsLoading } = useEmployeeDocumentsQuery(employee.id);
  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);
  const [presignedUrl, setPresignedUrl] = useState<string | null>(null);
  const [presignError, setPresignError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(30);

  // --- Upload modal state ---
  // Detected values are editable suggestions: detection prefills these, the uploader confirms/edits,
  // and Upload stores whatever is here. `detection` is kept only to render per-field confidence
  // chips; the field values themselves live in the three string states below.
  const detectMutation = useDetectDocumentMutation(employee.id);
  const uploadMutation = useUploadDocumentMutation(employee.id);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDocType, setUploadDocType] = useState("NATIONAL_ID");
  const [uploadDocLabel, setUploadDocLabel] = useState("");
  const [uploadDocNo, setUploadDocNo] = useState("");
  const [uploadIssuedDate, setUploadIssuedDate] = useState("");
  const [uploadExpiryDate, setUploadExpiryDate] = useState("");
  const [detection, setDetection] = useState<DocumentDetectDTO | null>(null);
  const [detectUnavailable, setDetectUnavailable] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // --- National ID backfill (post-upload confirm) ---
  // After a NATIONAL_ID upload, if the employee's PII national_id is blank and a doc number was
  // confirmed, offer a one-time backfill: the uploader explicitly confirms writing the detected
  // number into the (otherwise create-once-immutable) National ID PII field. `backfillNationalId`
  // non-null opens the confirm modal below. The backend re-checks blank-only, so this is a UX nudge,
  // not the enforcement.
  const patchNationalIdMutation = usePatchEmployeeNationalIdMutation();
  const [backfillNationalId, setBackfillNationalId] = useState<string | null>(null);
  const [backfillError, setBackfillError] = useState<string | null>(null);

  // employeeType now IS the tbl_employment_contract.code value directly (employment_contract.code
  // off the real EmployeeListItem/EmployeeDetail DTO) — no legacy CONTRACT->FDC translation needed
  // anymore, that was only ever a client-side label mismatch.
  const contractCode = employee.employeeType || "PERMANENT";
  const requiredDocs = REQUIRED_DOCS_BY_CONTRACT_CODE[contractCode] ?? [];
  const docs = documents ?? [];

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (selectedDoc && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [selectedDoc, countdown]);

  const openPreview = async (doc: DocumentRecord) => {
    setSelectedDoc(doc);
    setPresignedUrl(null);
    setPresignError(null);
    try {
      // GET .../documents/:docId/download — real presigned S3 URL, 30s expiry
      // (objectStorage.presignExpirySeconds in manifest/config/config.yaml, storage.MaxPresignExpiry
      // server-side). The countdown below tracks the real expires_in_seconds the server returns.
      const res = await fetchDocumentDownloadUrl(employee.id, doc.id);
      setPresignedUrl(res.url);
      setCountdown(res.expires_in_seconds);
    } catch (err) {
      setPresignError(err instanceof Error ? err.message : "Failed to generate pre-signed download URL.");
      setCountdown(0);
    }
  };

  // --- Upload modal handlers ---

  const openUploadModal = (initialDocType?: string) => {
    // Default the doc-type select to the requested category, or the first required ID-type category for this contract, or
    // NATIONAL_ID when the contract defines no required docs (e.g. PROBATION/AGENCY).
    const firstCat = initialDocType || requiredDocs[0]?.cat || "NATIONAL_ID";
    setUploadFile(null);
    setUploadDocType(firstCat);
    setUploadDocLabel("");
    setUploadDocNo("");
    setUploadIssuedDate("");
    setUploadExpiryDate("");
    setDetection(null);
    setDetectUnavailable(false);
    setUploadError(null);
    setBackfillNationalId(null);
    setBackfillError(null);
    setUploadOpen(true);
  };

  const runDetect = async (file: File, docType: string) => {
    setDetection(null);
    setDetectUnavailable(false);
    try {
      const res = await detectMutation.mutateAsync({ file, docType });
      setDetection(res);
      // Prefill the editable fields from the detection — the uploader can fix anything that's wrong.
      setUploadDocNo(res.doc_no ?? "");
      setUploadIssuedDate(res.issued_date ?? "");
      setUploadExpiryDate(res.expiry_date ?? "");
    } catch {
      // Tesseract missing / unsupported file / network — non-blocking. The uploader types manually.
      setDetectUnavailable(true);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFile(file);
    setUploadDocLabel(file.name);
    void runDetect(file, uploadDocType);
  };

  const onDocTypeChange = (value: string) => {
    setUploadDocType(value);
    if (uploadFile) void runDetect(uploadFile, value);
  };

  const handleUpload = async () => {
    if (!uploadFile) return;
    const docTypeToUpload = uploadDocType || requiredDocs[0]?.cat || "NATIONAL_ID";
    const docLabelToUpload = (uploadDocLabel || uploadFile.name).trim() || uploadFile.name;
    setUploadError(null);
    try {
      await uploadMutation.mutateAsync({
        docType: docTypeToUpload,
        docLabel: docLabelToUpload,
        docNo: uploadDocNo.trim() || undefined,
        issuedDate: uploadIssuedDate.trim() || undefined,
        expiryDate: uploadExpiryDate.trim() || undefined,
        file: uploadFile,
      });
      // Offer to backfill the PII National ID when a NATIONAL_ID doc was just uploaded, the
      // employee's national_id is still blank, and a doc number was confirmed. Closes the upload
      // modal and opens the backfill confirm modal; otherwise just closes.
      const confirmedDocNo = uploadDocNo.trim();
      if (docTypeToUpload === "NATIONAL_ID" && confirmedDocNo && !employee.nationalId) {
        setUploadOpen(false);
        setBackfillError(null);
        setBackfillNationalId(confirmedDocNo);
      } else {
        setUploadOpen(false);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    }
  };

  const handleConfirmBackfill = async () => {
    const value = (backfillNationalId ?? "").trim();
    if (!value) return;
    setBackfillError(null);
    try {
      await patchNationalIdMutation.mutateAsync({
        employeeId: employee.id,
        nationalId: value,
        changeReason: "Backfilled from NATIONAL_ID document upload",
      });
      setBackfillNationalId(null);
      setBackfillError(null);
    } catch (err) {
      setBackfillError(err instanceof Error ? err.message : "Failed to set National ID.");
    }
  };

  const handleSkipBackfill = () => {
    setBackfillNationalId(null);
    setBackfillError(null);
  };

  return (
    <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300">
      {/* Required Document Checklist Status Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Required Document Checklist (Contract Code: <span className="font-mono text-emerald-400">{contractCode}</span>)
          </h3>
          <span className="text-[10px] font-mono text-slate-500">documentchecklist.go</span>
        </div>

        {requiredDocs.length === 0 && (
          <p className="text-[10px] text-slate-500 mb-2">
            No required-document rule is defined for contract code <span className="font-mono">{contractCode}</span> (matches backend&apos;s unmapped-code behavior — nothing required).
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {requiredDocs.map((req) => {
            const uploaded = docs.find(
              (d) =>
                d.category === req.cat ||
                (req.cat === "HEALTH_CLEARANCE" && (d.category === "MEDICAL_CHECK" || d.category === "MEDICAL_FIT")) ||
                (req.cat === "NATIONAL_ID" && (d.category === "ID_PROOF" || d.category === "PASSPORT" || d.category === "DRIVER_LICENSE"))
            );
            return (
              <div key={req.cat} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-200">{req.name}</p>
                    <p className="text-[10px] text-slate-500">{uploaded ? `Uploaded on ${formatDate(uploaded.uploadedAt)}` : "Not uploaded"}</p>
                  </div>
                </div>
                {uploaded ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    UPLOADED
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openUploadModal(req.cat)}
                    className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 transition-colors"
                  >
                    MISSING (Upload)
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Uploaded Documents List & Viewer */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Document Repository</h3>
          <button
            onClick={() => openUploadModal()}
            className="flex items-center gap-1.5 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium"
          >
            <Upload className="w-3.5 h-3.5" /> Upload Document
          </button>
        </div>

        <div className="space-y-2">
          {documentsLoading ? (
            <div className="p-3 text-slate-500 text-center flex items-center justify-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading documents…
            </div>
          ) : docs.length === 0 ? (
            <div className="p-3 text-slate-500 text-center">No documents uploaded yet.</div>
          ) : (
            docs.map((doc) => {
              const docTypeInfo = ALL_DOCUMENT_TYPES.find((t) => t.cat === doc.category);
              const typeLabel = docTypeInfo?.name || doc.category.replace(/_/g, " ");
              return (
                <div key={doc.id} className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded p-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-blue-400 font-mono text-xs">
                      PDF
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-slate-900 dark:text-slate-200">{doc.fileName}</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {typeLabel}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-slate-500">
                        {doc.docNo ? `No: ${doc.docNo} · ` : ""}{doc.expiryDate ? `Expires: ${formatDate(doc.expiryDate)} · ` : ""}Hash: {doc.fileHash ? doc.fileHash.slice(0, 16) + "..." : "—"}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => openPreview(doc)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 font-medium"
                  >
                    <Eye className="w-3.5 h-3.5 text-blue-400" /> Preview (30s Pre-Signed)
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 30-Second Expiring Pre-Signed Previewer Modal */}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">{selectedDoc.fileName}</h3>
              </div>
              <button onClick={() => setSelectedDoc(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">✕</button>
            </div>

            {presignError ? (
              <div className="bg-rose-950/60 p-6 rounded border border-rose-800/60 text-center space-y-3">
                <Clock className="w-10 h-10 text-rose-400 mx-auto" />
                <h4 className="font-bold text-rose-300">Failed to Generate Pre-signed URL</h4>
                <p className="text-xs text-slate-400">{presignError}</p>
              </div>
            ) : countdown > 0 ? (
              <div className="bg-white dark:bg-slate-950 p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-amber-500 font-bold flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 animate-pulse" />
                    S3 Link Expires: 00:{countdown < 10 ? `0${countdown}` : countdown}
                  </span>
                  {selectedDoc.fileHash && (
                    <span className="text-[10px] font-mono text-slate-400">
                      SHA256: {selectedDoc.fileHash.slice(0, 12)}…
                    </span>
                  )}
                </div>

                {presignedUrl ? (
                  selectedDoc.fileName.toLowerCase().endsWith(".pdf") ? (
                    <div className="h-96 w-full rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-white">
                      <iframe
                        src={`${presignedUrl}#toolbar=1&navpanes=0&view=FitH`}
                        className="w-full h-full border-0"
                        title={selectedDoc.fileName}
                      />
                    </div>
                  ) : (
                    <div className="p-6 text-center space-y-3">
                      <FileText className="w-12 h-12 text-blue-500 mx-auto" />
                      <a
                        href={presignedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow-xs transition-all"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Open & Download Document</span>
                      </a>
                    </div>
                  )
                ) : (
                  <div className="flex items-center justify-center py-12 gap-2 text-slate-400 font-mono text-xs">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                    <span>Requesting presigned link…</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-rose-950/60 p-6 rounded-lg border border-rose-800/60 text-center space-y-3">
                <Clock className="w-10 h-10 text-rose-400 mx-auto" />
                <h4 className="font-bold text-rose-300">Pre-signed S3 URL Expired</h4>
                <p className="text-xs text-slate-400">The pre-signed view window has elapsed. Request a new one.</p>
                <button
                  type="button"
                  onClick={() => openPreview(selectedDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-lg shadow-xs transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Re-generate Pre-Signed Link
                </button>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setSelectedDoc(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors"
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Document Modal — OCR auto-detect prefills doc no / issued / expiry as editable
          suggestions; the uploader confirms before anything is stored. */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-blue-400" />
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">Upload Document</h3>
              </div>
              <button onClick={() => setUploadOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">✕</button>
            </div>

            <div className="space-y-3">
              {/* File picker */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">File</label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={onFileChange}
                  className="block w-full text-xs text-slate-700 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-blue-600 file:text-white file:font-medium file:cursor-pointer hover:file:bg-blue-500"
                />
              </div>

              {/* Doc type + label */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Type</label>
                  <select
                    value={uploadDocType}
                    onChange={(e) => onDocTypeChange(e.target.value)}
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 px-2 py-1.5"
                  >
                    {requiredDocs.length > 0 ? (
                      <>
                        <optgroup label="Required for this Contract">
                          {requiredDocs.map((opt) => (
                            <option key={`req-${opt.cat}`} value={opt.cat}>{opt.name}</option>
                          ))}
                        </optgroup>
                        <optgroup label="All Document Types">
                          {ALL_DOCUMENT_TYPES.map((opt) => (
                            <option key={`all-${opt.cat}`} value={opt.cat}>{opt.name}</option>
                          ))}
                        </optgroup>
                      </>
                    ) : (
                      ALL_DOCUMENT_TYPES.map((opt) => (
                        <option key={opt.cat} value={opt.cat}>{opt.name}</option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Label</label>
                  <input
                    type="text"
                    value={uploadDocLabel}
                    onChange={(e) => setUploadDocLabel(e.target.value)}
                    placeholder="Document label"
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 px-2 py-1.5"
                  />
                </div>
              </div>

              {/* Detection status */}
              {detectMutation.isPending && (
                <div className="flex items-center gap-2 text-[11px] text-blue-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Reading document — detecting fields…</span>
                </div>
              )}
              {detectUnavailable && !detectMutation.isPending && (
                <div className="flex items-center gap-2 text-[11px] text-amber-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Auto-detect unavailable — enter the values manually below.</span>
                </div>
              )}
              {detection && !detectMutation.isPending && (
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  <span>Fields prefilled from OCR — please verify before uploading.</span>
                  <button
                    type="button"
                    onClick={() => uploadFile && runDetect(uploadFile, uploadDocType)}
                    className="ml-auto inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                  >
                    <RefreshCw className="w-3 h-3" /> Re-detect
                  </button>
                </div>
              )}

              {/* Detected / editable fields with confidence chips */}
              {renderField("Document No.", uploadDocNo, setUploadDocNo, detection?.doc_no_confidence, "text", "Auto-detected doc number")}
              {renderField("Issued Date", uploadIssuedDate, setUploadIssuedDate, detection?.issued_date_confidence, "date", "")}
              {renderField("Expiry Date", uploadExpiryDate, setUploadExpiryDate, detection?.expiry_date_confidence, "date", "")}

              {uploadError && (
                <div className="flex items-center gap-2 text-[11px] text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{uploadError}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setUploadOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpload}
                disabled={!uploadFile || uploadMutation.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs transition-colors"
              >
                {uploadMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>Upload</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* National ID backfill confirm — opens after a NATIONAL_ID upload when the employee's PII
          national_id is blank and a doc number was confirmed. One-time write to an immutable PII
          field, so it requires an explicit confirm (mirrors the OCR "confirm-before-trust" pattern). */}
      {backfillNationalId !== null && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">Set National ID from Document</h3>
              </div>
              <button onClick={handleSkipBackfill} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">✕</button>
            </div>

            <div className="space-y-3">
              <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-slate-700 dark:text-slate-200">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-blue-500" />
                <div className="text-[11px] leading-relaxed">
                  The employee&apos;s <strong>National ID</strong> (AES-256) is currently blank. Use the
                  number from the uploaded National ID document as the employee&apos;s National ID? This
                  writes the encrypted PII field once — it can&apos;t be changed afterward.
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">National ID</label>
                <input
                  type="text"
                  value={backfillNationalId}
                  onChange={(e) => setBackfillNationalId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 px-2 py-1.5 font-mono"
                />
                <p className="text-[10px] text-slate-500 mt-1">Verify the number before confirming — this is a one-time write to an immutable PII field.</p>
              </div>
              {backfillError && (
                <div className="flex items-center gap-2 text-[11px] text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{backfillError}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={handleSkipBackfill}
                disabled={patchNationalIdMutation.isPending}
                className="px-4 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs disabled:opacity-40 transition-colors"
              >
                Skip
              </button>
              <button
                onClick={handleConfirmBackfill}
                disabled={!backfillNationalId.trim() || patchNationalIdMutation.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs transition-colors"
              >
                {patchNationalIdMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                <span>Set as National ID</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// renderField renders one editable detected field with its confidence chip. Defined at module scope
// so it isn't recreated each render (avoids input remounts that would lose focus while typing).
function renderField(
  label: string,
  value: string,
  onChange: (v: string) => void,
  conf: number | undefined,
  type: "text" | "date",
  placeholder: string,
) {
  const chip = value || (conf ?? 0) > 0
    ? (() => {
        const c = conf ?? 0;
        if (c >= 0.7) return { dot: "bg-emerald-500", text: "text-emerald-400", label: "High" };
        if (c >= 0.1) return { dot: "bg-amber-500", text: "text-amber-400", label: "Low" };
        return { dot: "bg-slate-500", text: "text-slate-500", label: "Detected" };
      })()
    : { dot: "bg-slate-600", text: "text-slate-500", label: "Not detected" };
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{label}</label>
        <span className={`inline-flex items-center gap-1 text-[10px] ${chip.text}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${chip.dot}`} />
          {chip.label}
        </span>
      </div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 px-2 py-1.5"
      />
    </div>
  );
}
