"use client";

import React, { useState, useRef } from "react";
import { X, Upload, AlertCircle, CheckCircle2 } from "lucide-react";
import { useUploadTemplateMutation } from "@/hooks/useTemplates";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import StatusToast from "@/components/ui/StatusToast";
import ProgressBar from "@/components/ui/ProgressBar";
import { TemplateType, TemplateUploadReq } from "@/lib/api/types";

interface NewTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TEMPLATE_TYPES: Array<{ value: TemplateType; label: string }> = [
  { value: "CONTRACT", label: "Employment Contract (កិច្ចសន្យាការងារ / 劳动合同)" },
  { value: "TERMINATION_LETTER", label: "Termination Letter (លិខិតបញ្ចប់ការងារ / 解雇/离职证明)" },
  { value: "DISCIPLINARY", label: "Disciplinary Record (លិខិតព្រមាន / 纪律处分)" },
];

const TERMINATION_TYPES: Array<{ value: string; label: string }> = [
  { value: "TERMINATED", label: "Terminated / Involuntary (បញ្ចប់ការងារ)" },
  { value: "RESIGNED", label: "Resigned / Voluntary (លាឈប់)" },
  { value: "ABANDONMENT", label: "Abandonment (បោះបង់ការងារ)" },
  { value: "REDUNDANT", label: "Redundant / Retrenchment (លើសតម្រូវការ)" },
];

const ALLOWED_EXTENSIONS = [".doc", ".docx", ".odt"];
const MAX_FILE_SIZE_MB = 15;

const DISCIPLINARY_SAMPLE = `Company: {{company_name}}
Employee Code: {{employee_code}}
Employee Name: {{employee_name}}
Department: {{department_line}}
Position: {{position}}
Reference No: {{reference_no}}
Record Type: {{record_type}}
Severity: {{severity}}
Incident Date: {{incident_date}}
Status: {{status}}
Issued Date: {{issued_date}}
Violation Summary: {{violation_summary}}
Description: {{description}}
Resolution Notes: {{resolution_notes}}
Resolved By: {{resolved_by}}
Resolved Date: {{resolved_date}}
Issued By: {{issued_by}}
Approved By: {{approved_by}}`;

export default function NewTemplateModal({ isOpen, onClose }: NewTemplateModalProps) {
  const [category, setCategory] = useState<TemplateType>("CONTRACT");
  const [name, setName] = useState("");
  const [otherName, setOtherName] = useState("");
  const [terminationType, setTerminationType] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadMutation = useUploadTemplateMutation();
  const { successMsg, errorMsg, flashSuccess, flashError, clear } = useFlashStatus();

  const resetForm = () => {
    setCategory("CONTRACT");
    setName("");
    setOtherName("");
    setTerminationType("");
    setSelectedFile(null);
    setFileError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    clear();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError("");
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        setFileError(`Invalid file format (${ext}). Only .doc, .docx, and .odt documents are supported.`);
        setSelectedFile(null);
        return;
      }
      if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        setFileError(`File size exceeds limit (${(file.size / (1024 * 1024)).toFixed(1)}MB > ${MAX_FILE_SIZE_MB}MB).`);
        setSelectedFile(null);
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      flashError("Template name is required.");
      return;
    }
    if (!selectedFile) {
      setFileError("Please select a valid .doc, .docx, or .odt template file.");
      return;
    }
    if (category === "TERMINATION_LETTER" && !terminationType) {
      flashError("Termination reason is required for a TERMINATION_LETTER template.");
      return;
    }

    const req: TemplateUploadReq = {
      file: selectedFile,
      name: name.trim(),
      type: category,
      other_name: otherName.trim() || undefined,
      termination_type: category === "TERMINATION_LETTER" ? terminationType : undefined,
    };

    try {
      await uploadMutation.mutateAsync(req);
      flashSuccess(`Template "${name}" uploaded successfully.`);
      setTimeout(() => {
        resetForm();
        onClose();
      }, 500);
    } catch (err: unknown) {
      flashError(err instanceof Error ? err.message : "Failed to upload template.");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs z-50 p-4" role="dialog" aria-modal="true">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col relative overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Upload New Document Template
              </h3>
              <p className="text-[11px] text-slate-500">Add .doc, .docx, or .odt template with variable placeholders</p>
            </div>
          </div>
          <button
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ProgressBar active={uploadMutation.isPending} barClassName="bg-teal-500" />

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          {successMsg && <StatusToast variant="success" message={successMsg} onDismiss={clear} />}
          {errorMsg && <StatusToast variant="error" message={errorMsg} onDismiss={clear} />}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Template Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TemplateType)}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
              >
                {TEMPLATE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {category === "TERMINATION_LETTER" && (
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Termination Reason *
                </label>
                <select
                  required
                  value={terminationType}
                  onChange={(e) => setTerminationType(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                >
                  <option value="">Select reason…</option>
                  {TERMINATION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Template Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Standard FDC 2026 / Notice of Warning"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Display / Local Name (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. លិខិតព្រមានកម្រិត ១"
                value={otherName}
                onChange={(e) => setOtherName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Template File (.odt, .doc, .docx up to 15MB) *
            </label>
            <div className="flex items-center gap-3">
              <input
                type="file"
                ref={fileInputRef}
                accept=".doc,.docx,.odt"
                onChange={handleFileChange}
                className="text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-slate-200 dark:file:bg-slate-800 file:text-slate-800 dark:file:text-slate-200 hover:file:bg-slate-300 dark:hover:file:bg-slate-700"
              />
              {selectedFile && (
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                </span>
              )}
            </div>
            {fileError && (
              <p className="text-rose-500 dark:text-rose-400 text-[11px] mt-1 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5" /> {fileError}
              </p>
            )}
          </div>

          {category === "DISCIPLINARY" && (
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Disciplinary Merge Fields (Copy & Paste to your document):
              </span>
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] text-slate-700 dark:text-slate-300 max-h-40 overflow-y-auto whitespace-pre">
                {DISCIPLINARY_SAMPLE}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadMutation.isPending || !name.trim() || !selectedFile}
              className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <span>{uploadMutation.isPending ? "Uploading…" : "Upload Template"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
