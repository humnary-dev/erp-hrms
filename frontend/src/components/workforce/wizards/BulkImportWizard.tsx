"use client";

import React, { useEffect, useRef, useState } from "react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { FileSpreadsheet, Upload, Clock, CheckCircle, XCircle, Loader2, AlertTriangle, Download, X, CheckCircle2, AlertCircle } from "lucide-react";
import { useBulkImportStatusQuery, useStartBulkImportMutation, isRateLimitError } from "@/hooks/useBulkImport";
import { useScrollLock } from "@/hooks/useScrollLock";

// Must match bulkImportColumns in employee_registry_bulk.go, in order — same field set as
// AddEmployeeWizard (personal info, then assignment & wage). Lookup columns use human-readable
// *_name headers; the backend resolves them to IDs (auto-creating most master data when missing).
const BULK_IMPORT_TEMPLATE_HEADERS = [
  // Step 1 — Personal
  "full_name",
  "preferred_name",
  "gender",
  "date_of_birth",
  "marital_status",
  "national_id",
  "national_id_expiry",
  "nssf_no",
  "labor_book_no",
  "mobile_primary",
  "nationality_name",
  "place_of_birth",
  "address_line1",
  "city",
  "state",
  "postal_code",
  // Step 2 — Assignment & Wage
  "badge_no",
  "join_date",
  "plant_name",
  "department_name",
  "production_line_name",
  "position_name",
  "grade_name",
  "skill_name",
  "shift_name",
  "employment_contract_name",
  "basic_wage_monthly",
  "overtime_basic_wage_monthly",
];

const BULK_IMPORT_REQUIRED_HEADERS = new Set([
  "full_name",
  "date_of_birth",
  "national_id",
  "mobile_primary",
  "badge_no",
  "join_date",
  "plant_name",
  "department_name",
  "employment_contract_name",
  "basic_wage_monthly",
]);

const BULK_IMPORT_REQUIRED_LIST = BULK_IMPORT_TEMPLATE_HEADERS.filter((h) =>
  BULK_IMPORT_REQUIRED_HEADERS.has(h),
);
const BULK_IMPORT_OPTIONAL_LIST = BULK_IMPORT_TEMPLATE_HEADERS.filter(
  (h) => !BULK_IMPORT_REQUIRED_HEADERS.has(h),
);

function downloadBulkImportTemplate() {
  const blob = new Blob([BULK_IMPORT_TEMPLATE_HEADERS.join(",") + "\n"], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "employee_bulk_import_template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function BulkImportWizard() {
  const { isBulkImportOpen, setIsBulkImportOpen } = useWorkforceStore();
  useScrollLock(isBulkImportOpen);
  const [file, setFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startImport = useStartBulkImportMutation();
  const { data: status } = useBulkImportStatusQuery(jobId);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (cooldownSeconds > 0) {
      timer = setInterval(() => setCooldownSeconds((prev) => Math.max(0, prev - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  if (!isBulkImportOpen) return null;

  const close = () => {
    setIsBulkImportOpen(false);
    setFile(null);
    setJobId(null);
  };

  const handleFile = (f: File | undefined | null) => {
    if (!f) return;
    setFile(f);
  };

  const handleStart = () => {
    if (!file) return;
    startImport.mutate(file, {
      onSuccess: ({ jobId: id }) => setJobId(id),
      onError: (err) => {
        // internal/ratelimit: 1 bulk-import job per tenant per 5 minutes — the real 429/rate-limit
        // response drives this countdown now instead of the old always-5-minutes simulation.
        if (isRateLimitError(err)) setCooldownSeconds(300);
      },
    });
  };

  const formatCooldown = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s < 10 ? "0" : ""}${s}s`;
  };

  let errorRows: Array<{ row?: number; message?: string; field?: string; [key: string]: unknown }> = [];
  if (status?.error_report) {
    try {
      // A job completed before the backend started normalizing nil slices to `[]` can still have
      // the literal string "null" stored (json.Marshal(nil) === "null") — JSON.parse succeeds on
      // that (it's valid JSON) and returns null, not an array, so it must be checked explicitly
      // rather than assumed to be an array just because parsing didn't throw.
      const parsed = JSON.parse(status.error_report);
      errorRows = Array.isArray(parsed) ? parsed : [];
    } catch {
      errorRows = [];
    }
  }

  let createdRefs: Array<{ entity_type?: string; name?: string; row?: number; id?: string }> = [];
  if (status?.created_refs) {
    try {
      const parsed = JSON.parse(status.created_refs);
      createdRefs = Array.isArray(parsed) ? parsed : [];
    } catch {
      createdRefs = [];
    }
  }

  const isTerminal = status ? !["PENDING", "PROCESSING", "RUNNING", "QUEUED"].includes(status.status.toUpperCase()) : false;

  if (!isBulkImportOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Banded Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Bulk Worker CSV Import</h3>
              <p className="text-[10px] text-slate-400 font-mono">Upload CSV and process batch records</p>
            </div>
          </div>
          <button onClick={close} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">

        {cooldownSeconds > 0 ? (
          <div className="p-6 bg-amber-50 dark:bg-slate-950 border border-amber-200 dark:border-amber-800/60 rounded-lg text-center space-y-3">
            <Clock className="w-10 h-10 text-amber-500 dark:text-amber-400 mx-auto animate-pulse" />
            <h4 className="font-bold text-amber-800 dark:text-amber-300">Rate Limit Cooldown Active</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Only 1 bulk import job per tenant per 5 minutes allowed (<code className="font-mono bg-slate-200 dark:bg-slate-900 px-1 py-0.5 rounded">internal/ratelimit</code>).
            </p>
            <div className="p-2 bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-400 font-mono text-sm font-bold rounded">
              Try again in: {formatCooldown(cooldownSeconds)}
            </div>
            <button onClick={close} className="px-4 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs rounded transition-colors">
              Close
            </button>
          </div>
        ) : jobId ? (
          <div className="space-y-4 text-xs">
            <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-slate-500 dark:text-slate-400">Job {jobId.slice(0, 8)}…</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${isTerminal ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30"}`}>
                  {status?.status ?? "SUBMITTING…"}
                </span>
              </div>
              {!status && (
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" /> Waiting for job status…
                </div>
              )}
              {status && (
                <>
                  <div className="grid grid-cols-4 gap-2 text-center font-mono">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400 text-[10px]">Total</p>
                      <p className="text-slate-900 dark:text-slate-200 font-bold">{status.total_rows}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400 text-[10px]">Processed</p>
                      <p className="text-slate-900 dark:text-slate-200 font-bold">{status.processed_rows}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400 text-[10px]">Success</p>
                      <p className="text-emerald-600 dark:text-emerald-400 font-bold">{status.success_count}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400 text-[10px]">Errors</p>
                      <p className="text-rose-600 dark:text-rose-400 font-bold">{status.error_count}</p>
                    </div>
                  </div>
                  {!isTerminal && (
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-all"
                        style={{ width: `${status.total_rows ? Math.min(100, (status.processed_rows / status.total_rows) * 100) : 5}%` }}
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            {createdRefs.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded p-3 space-y-1.5 max-h-48 overflow-y-auto">
                <p className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" /> Auto-Created Reference Data
                </p>
                <p className="text-[10px] text-amber-700/80 dark:text-amber-200/80 normal-case font-sans">
                  These master-data records did not exist before this import and were created from CSV names.
                </p>
                {createdRefs.map((ref, idx) => (
                  <div key={idx} className="text-[11px] text-amber-900/90 dark:text-amber-100/90 font-mono">
                    {ref.row !== undefined ? `Row ${ref.row}: ` : ""}
                    {ref.entity_type ?? "entity"} &quot;{ref.name ?? "?"}"{ref.id ? ` (${ref.id.slice(0, 8)}…)` : ""}
                  </div>
                ))}
              </div>
            )}

            {errorRows.length > 0 && (
              <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded p-3 space-y-1.5 max-h-48 overflow-y-auto">
                <p className="font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Per-row Error Report
                </p>
                {errorRows.map((row, idx) => (
                  <div key={idx} className="text-[11px] text-rose-800/90 dark:text-rose-200/90 font-mono">
                    {row.row !== undefined ? `Row ${row.row}: ` : ""}
                    {row.message ?? JSON.stringify(row)}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={close} className="px-4 py-1.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors">
                {isTerminal ? <CheckCircle className="w-3.5 h-3.5" /> : null}
                {isTerminal ? "Done" : "Close (job continues in background)"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Step 1 — template download must come before file selection (import modal standard). */}
            <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center">1</span>
                <div className="min-w-0 space-y-1">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">Download Template</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Download the CSV template, fill in your employee rows, then upload the completed file in step 2.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={downloadBulkImportTemplate}
                className="w-full sm:w-auto px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center gap-2 text-xs font-semibold shadow-xs transition-colors"
              >
                <Download className="w-4 h-4" />
                Download CSV Template
              </button>
              <div className="text-[10px] text-slate-400 font-mono space-y-1">
                <p className="break-all">
                  <span className="text-slate-500 dark:text-slate-500">Required:</span>{" "}
                  {BULK_IMPORT_REQUIRED_LIST.join(", ")}
                </p>
                <p className="break-all">
                  <span className="text-slate-500 dark:text-slate-500">Optional:</span>{" "}
                  {BULK_IMPORT_OPTIONAL_LIST.join(", ")}
                </p>
                <p className="text-slate-500 dark:text-slate-500 normal-case font-sans">
                  Use human-readable names for lookup columns (e.g.{" "}
                  <code className="font-mono">plant_name</code>,{" "}
                  <code className="font-mono">department_name</code>). Unmatched plant, department,
                  production line, shift, grade, position, skill, and nationality names are created
                  automatically. An unmatched{" "}
                  <code className="font-mono">employment_contract_name</code> fails the row — create
                  contract types in Settings first. For{" "}
                  <code className="font-mono">gender</code> and{" "}
                  <code className="font-mono">marital_status</code>, common spellings are accepted
                  case-insensitively (e.g. M/Male/MALE, Married/MARRIED/M; S/Single, D/Divorced,
                  W/Widowed).
                </p>
              </div>
            </section>

            {/* Step 2 — native file picker only from inside this modal. */}
            <section className="space-y-3">
              <div className="flex items-start gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center justify-center">2</span>
                <div className="min-w-0 space-y-1">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">Upload Filled CSV</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Select or drop your completed UTF-8 CSV file to start the import.
                  </p>
                </div>
              </div>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed p-8 rounded-lg text-center cursor-pointer transition-colors ${isDragOver ? "border-blue-500 bg-blue-50 dark:bg-blue-950/20" : "border-slate-300 dark:border-slate-700 hover:border-blue-500/60 bg-slate-50 dark:bg-slate-950/60"}`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
                <Upload className="w-10 h-10 text-blue-600 dark:text-blue-400 mx-auto mb-2" />
                {file ? (
                  <>
                    <p className="font-semibold text-slate-900 dark:text-slate-200 text-sm">{file.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{(file.size / 1024).toFixed(1)} KB — click or drop to replace</p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-slate-900 dark:text-slate-200 text-sm">Drag & Drop CSV File</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Or click to browse files</p>
                  </>
                )}
              </div>
            </section>

            {startImport.isError && !isRateLimitError(startImport.error) && (
              <p className="text-xs text-rose-400 flex items-center gap-1.5">
                <XCircle className="w-3.5 h-3.5" />
                {startImport.error instanceof Error ? startImport.error.message : "Failed to start import job."}
              </p>
            )}

            <div className="flex justify-end items-center gap-2 text-xs pt-3 border-t border-slate-200 dark:border-slate-800">
              <button onClick={close} className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold transition-colors">Cancel</button>
              <button
                onClick={handleStart}
                disabled={!file || startImport.isPending}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
              >
                {startImport.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {startImport.isPending ? "Uploading…" : "Start Import"}
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
