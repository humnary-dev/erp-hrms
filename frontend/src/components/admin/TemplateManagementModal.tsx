"use client";

import React, { useState, useRef } from "react";
import {
  X,
  Plus,
  Trash2,
  FileText,
  Upload,
  FileDown,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileSpreadsheet,
  Globe,
} from "lucide-react";
import StatusToast from "@/components/ui/StatusToast";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import { useConfirm } from "@/hooks/useConfirmDialog";
import { useUserRole } from "@/hooks/useUserRole";
import {
  useTemplatesQuery,
  useUploadTemplateMutation,
  useDeleteTemplateMutation,
  useOverrideTemplateMutation,
  useDownloadTemplatePdfMutation,
} from "@/hooks/useTemplates";
import { TemplateDTO, TemplateType } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";

interface TemplateManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TEMPLATE_TYPES: Array<{ value: TemplateType; label: string }> = [
  { value: "CONTRACT", label: "Employment Contract (កិច្ចសន្យាការងារ / 劳动合同)" },
  { value: "TERMINATION_LETTER", label: "Termination Letter (លិខិតបញ្ចប់ការងារ / 解雇/离职证明)" },
  { value: "GENERAL", label: "General Policy / Form (ទម្រង់ទូទៅ / 通用表单)" },
];

const ALLOWED_EXTENSIONS = [".doc", ".docx", ".odt"];
const MAX_FILE_SIZE_MB = 15;

export default function TemplateManagementModal({ isOpen, onClose }: TemplateManagementModalProps) {
  const role = useUserRole();
  const isSystemAdmin = role === "SYSTEM_ADMIN";
  const confirm = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [allTenants, setAllTenants] = useState(false);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("ALL");
  const { successMsg, errorMsg, flashSuccess, flashError, clear } = useFlashStatus();

  // Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<TemplateDTO | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [otherNameInput, setOtherNameInput] = useState("");
  const [typeInput, setTypeInput] = useState<TemplateType>("CONTRACT");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");

  const templatesQuery = useTemplatesQuery({
    all_tenants: isSystemAdmin && allTenants ? true : undefined,
    type: selectedTypeFilter !== "ALL" ? selectedTypeFilter : undefined,
  });

  const uploadMutation = useUploadTemplateMutation();
  const overrideMutation = useOverrideTemplateMutation();
  const deleteMutation = useDeleteTemplateMutation();
  const downloadPdfMutation = useDownloadTemplatePdfMutation();

  if (!isOpen) return null;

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

  const handleResetForm = () => {
    setIsFormOpen(false);
    setOverrideTarget(null);
    setNameInput("");
    setOtherNameInput("");
    setTypeInput("CONTRACT");
    setSelectedFile(null);
    setFileError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      flashError("Template name is required.");
      return;
    }
    if (!selectedFile) {
      setFileError("Please select a valid .doc, .docx, or .odt template file.");
      return;
    }

    try {
      if (overrideTarget) {
        await overrideMutation.mutateAsync({
          id: overrideTarget.id,
          req: {
            name: nameInput.trim(),
            other_name: otherNameInput.trim() || undefined,
            type: typeInput,
            file: selectedFile,
          },
        });
        flashSuccess(`Template "${nameInput}" overridden successfully.`);
      } else {
        await uploadMutation.mutateAsync({
          name: nameInput.trim(),
          other_name: otherNameInput.trim() || undefined,
          type: typeInput,
          file: selectedFile,
        });
        flashSuccess(`Template "${nameInput}" uploaded successfully.`);
      }
      handleResetForm();
    } catch (err: unknown) {
      flashError(err instanceof Error ? err.message : "Failed to upload template.");
    }
  };

  const handleDelete = async (template: TemplateDTO) => {
    const ok = await confirm({
      title: "Delete Document Template",
      message: `Are you sure you want to delete "${template.name}"? This action cannot be undone.`,
      confirmLabel: "Delete Template",
    });
    if (!ok) return;

    try {
      await deleteMutation.mutateAsync(template.id);
      flashSuccess(`Template "${template.name}" deleted.`);
    } catch (err: unknown) {
      flashError(err instanceof Error ? err.message : "Failed to delete template.");
    }
  };

  const handleDownloadPdf = async (template: TemplateDTO) => {
    try {
      await downloadPdfMutation.mutateAsync(template.id);
    } catch (err: unknown) {
      flashError(err instanceof Error ? err.message : "Failed to convert / download PDF.");
    }
  };

  const getFileFormatBadge = (path: string) => {
    const ext = path.substring(path.lastIndexOf(".")).toUpperCase() || ".ODT";
    return (
      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30">
        {ext}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl max-w-4xl w-full p-6 space-y-4 max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                Document Templates & PDF Engine
                <span className="text-xs font-normal text-slate-500 font-sans">(ទម្រង់គំរូឯកសារ / 模板管理)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Manage .doc/.docx/.odt contract & termination templates with automated on-demand PDF conversion.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Toast */}
        {successMsg && <StatusToast variant="success" message={successMsg} onDismiss={clear} />}
        {errorMsg && <StatusToast variant="error" message={errorMsg} onDismiss={clear} />}

        {/* Toolbar Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Filter Type:</label>
            <select
              value={selectedTypeFilter}
              onChange={(e) => setSelectedTypeFilter(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
            >
              <option value="ALL">All Template Types</option>
              <option value="CONTRACT">Employment Contracts</option>
              <option value="TERMINATION_LETTER">Termination Letters</option>
              <option value="GENERAL">General Forms</option>
            </select>

            {isSystemAdmin && (
              <div className="flex items-center gap-1.5 ml-3 pl-3 border-l border-slate-300 dark:border-slate-700">
                <Globe className="w-3.5 h-3.5 text-amber-500" />
                <label className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={allTenants}
                    onChange={(e) => setAllTenants(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500"
                  />
                  <span>Cross-Tenant View (All Factories)</span>
                </label>
              </div>
            )}
          </div>

          <button
            onClick={() => {
              handleResetForm();
              setIsFormOpen(!isFormOpen);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-teal-600 hover:bg-teal-500 text-white font-medium text-xs transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Upload New Template</span>
          </button>
        </div>

        {/* Upload / Override Form Dropdown */}
        {isFormOpen && (
          <form onSubmit={handleSubmit} className="bg-slate-50 dark:bg-slate-950 p-4 rounded-lg border border-teal-500/30 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h4 className="text-xs font-semibold text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {overrideTarget ? `Override Template: ${overrideTarget.name}` : "Upload Document Template"}
              </h4>
              <button
                type="button"
                onClick={handleResetForm}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Template Name (English) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Standard FDC Labor Contract"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Khmer / Alternate Name (ឈ្មោះខ្មែរ)
                </label>
                <input
                  type="text"
                  placeholder="e.g. កិច្ចសន្យាការងារកំណត់ថិរវេលា"
                  value={otherNameInput}
                  onChange={(e) => setOtherNameInput(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Template Category *
                </label>
                <select
                  value={typeInput}
                  onChange={(e) => setTypeInput(e.target.value as TemplateType)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  {TEMPLATE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* File Dropzone / Selector */}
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
                  className="text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-medium file:bg-slate-200 dark:file:bg-slate-800 file:text-slate-800 dark:file:text-slate-200 hover:file:bg-slate-300 dark:hover:file:bg-slate-700"
                />
                {selectedFile && (
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </span>
                )}
              </div>
              {fileError && (
                <p className="text-rose-500 dark:text-rose-400 text-[11px] mt-1 flex items-center gap-1 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> {fileError}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleResetForm}
                className="px-3 py-1.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadMutation.isPending || overrideMutation.isPending}
                className="px-4 py-1.5 rounded bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                {(uploadMutation.isPending || overrideMutation.isPending) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{overrideTarget ? "Override Template" : "Save Template"}</span>
              </button>
            </div>
          </form>
        )}

        {/* Templates Table List */}
        <div className="flex-1 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-mono font-semibold tracking-wider sticky top-0 border-b border-slate-200 dark:border-slate-800 z-10">
              <tr>
                <th className="px-3.5 py-2.5">Template Name</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Format</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Uploaded</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 bg-white dark:bg-slate-950/40">
              {templatesQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-teal-500" />
                    <span>Loading templates…</span>
                  </td>
                </tr>
              ) : !templatesQuery.data || templatesQuery.data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">
                    No document templates found. Upload your first .odt or .doc template above.
                  </td>
                </tr>
              ) : (
                templatesQuery.data.map((tpl) => (
                  <tr key={tpl.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-slate-400" />
                        <span>{tpl.name}</span>
                      </div>
                      {tpl.other_name && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-sans mt-0.5 pl-5.5">
                          {tpl.other_name}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {tpl.type}
                    </td>
                    <td className="px-3 py-2.5">
                      {getFileFormatBadge(tpl.path)}
                    </td>
                    <td className="px-3 py-2.5">
                      {tpl.is_current ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-semibold">
                          ACTIVE
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-200 dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700">
                          SUPERSEDED
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-500 font-mono text-[11px]">
                      {tpl.uploaded_at ? formatDate(tpl.uploaded_at) : "—"}
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleDownloadPdf(tpl)}
                          className="p-1 rounded hover:bg-teal-50 dark:hover:bg-teal-950/40 text-teal-600 dark:text-teal-400 border border-teal-200 dark:border-teal-800/60"
                          title="Preview / Convert to PDF"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setOverrideTarget(tpl);
                            setNameInput(tpl.name);
                            setOtherNameInput(tpl.other_name || "");
                            setTypeInput(tpl.type);
                            setIsFormOpen(true);
                          }}
                          className="p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60"
                          title="Override / Replace Template File"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(tpl)}
                          className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60"
                          title="Delete Template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-500">
          <span>Supported formats: OpenDocument Text (.odt), Microsoft Word (.doc, .docx)</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
