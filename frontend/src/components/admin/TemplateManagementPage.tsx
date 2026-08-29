"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  FileText,
  Upload,
  FileDown,
  Download,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  FileSpreadsheet,
  Globe,
} from "lucide-react";
import ProgressBar from "@/components/ui/ProgressBar";
import StatusToast from "@/components/ui/StatusToast";
import PdfViewerModal from "@/components/ui/PdfViewerModal";
import NewTemplateModal from "@/components/admin/NewTemplateModal";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import { useUserRole } from "@/hooks/useUserRole";
import { useConfirm } from "@/hooks/useConfirmDialog";
import { useDependencyBlockedDialog } from "@/hooks/useDependencyBlockedDialog";
import {
  useTemplatesQuery,
  useOverrideTemplateMutation,
  useReplaceTemplateFileMutation,
  useDeleteTemplateMutation,
  useDownloadTemplatePdfMutation,
  useDownloadTemplateOriginalMutation,
} from "@/hooks/useTemplates";
import { TemplateDTO, TemplateType } from "@/lib/api/types";
import {
  allowedTemplateExtensions,
  invalidTemplateFormatMessage,
  isExcelTemplateType,
  isHtmlTemplateType,
  isNonPdfPreviewTemplateType,
} from "@/lib/templateTypes";
import { formatDate } from "@/lib/utils";

const TEMPLATE_TYPES: Array<{ value: TemplateType; label: string }> = [
  { value: "CONTRACT", label: "Employment Contract (កិច្ចសន្យាការងារ / 劳动合同)" },
  { value: "TERMINATION_LETTER", label: "Termination Letter (លិខិតបញ្ចប់ការងារ / 解雇/离职证明)" },
  { value: "DISCIPLINARY", label: "Disciplinary Record (លិខិតព្រមាន / 纪律处分)" },
  { value: "CONTRACT_EVALUATION", label: "Contract Evaluation Card (ប័ណ្ណវាយតម្លៃកិច្ចសន្យា / 合同评估卡)" },
  { value: "EMPLOYEE_LIST", label: "Employee List Export (បញ្ជីបុគ្គលិក / 员工花名册)" },
  { value: "EMPLOYEE_ID_CARD", label: "Employee ID Card (ប័ណ្ណសម្គាល់ខ្លួនបុគ្គលិក / 员工工牌)" },
  { value: "LABOR_MINISTRY_CERTIFICATION", label: "Job Certification for Labor Ministry (លិខិតបញ្ជាក់ការងារជូនក្រសួងការងារ / 劳工部工作证明)" },
  { value: "NSSF_FORM", label: "NSSF Form (ទម្រង់ ប.ស.ស. / 社保申报表)" },
  { value: "POSITION_COMPENSATION_REPORT", label: "Position & Compensation Report (របាយការណ៍តួនាទី និងប្រាក់ខែ / 岗位薪酬报表)" },
  { value: "TRANSFER_REPORT", label: "Transfer Board Report (របាយការណ៍ផ្ទេរ / 调动报表)" },
  { value: "TERMINATION_REPORT", label: "Termination Board Report (របាយការណ៍បញ្ចប់ការងារ / 离职报表)" },
  { value: "POSITION_COMPENSATION_EXPORT", label: "Position & Compensation Export (នាំចេញតួនាទី និងប្រាក់ខែ / 岗位薪酬导出)" },
  { value: "TRANSFER_EXPORT", label: "Transfer Board Export (នាំចេញផ្ទេរ / 调动导出)" },
  { value: "TERMINATION_EXPORT", label: "Termination Board Export (នាំចេញបញ្ចប់ការងារ / 离职导出)" },
  { value: "DISCIPLINARY_BOARD_REPORT", label: "Disciplinary Board Report (របាយការណ៍វិន័យ / 纪律处分报表)" },
  { value: "DISCIPLINARY_BOARD_EXPORT", label: "Disciplinary Board Export (នាំចេញវិន័យ / 纪律处分导出)" },
  { value: "EMPLOYEE_UNION_REPORT", label: "Employee Union Board Report (របាយការណ៍សហជីព / 工会会员报表)" },
  { value: "EMPLOYEE_UNION_EXPORT", label: "Employee Union Board Export (នាំចេញសហជីព / 工会会员导出)" },
  { value: "EMPLOYEE_DOCUMENT_REPORT", label: "Employee Document Board Report (របាយការណ៍ឯកសារ / 员工文件报表)" },
  { value: "EMPLOYEE_DOCUMENT_EXPORT", label: "Employee Document Board Export (នាំចេញឯកសារ / 员工文件导出)" },
  { value: "EMPLOYEE_CONTRACT_REPORT", label: "Employee Contract Board Report (របាយការណ៍កិច្ចសន្យា / 员工合同报表)" },
  { value: "EMPLOYEE_CONTRACT_EXPORT", label: "Employee Contract Board Export (នាំចេញកិច្ចសន្យា / 员工合同导出)" },
  { value: "TRAINING_REPORT", label: "Completed Training Report (របាយការណ៍បណ្តុះបណ្តាល / 培训完成报表)" },
];

// tbl_termination.termination_type's CHECK enum (migrations 000010, 000067) — the same four
// values TerminateModal.tsx offers, plus REDUNDANT.
const TERMINATION_TYPES: Array<{ value: string; label: string }> = [
  { value: "TERMINATED", label: "Terminated / Involuntary (បញ្ចប់ការងារ)" },
  { value: "RESIGNED", label: "Resigned / Voluntary (លាឈប់)" },
  { value: "ABANDONMENT", label: "Abandonment (បោះបង់ការងារ)" },
  { value: "REDUNDANT", label: "Redundant / Retrenchment (លើសតម្រូវការ)" },
];

const ALLOWED_EXTENSIONS = [".doc", ".docx", ".odt", ".xlsx", ".xls", ".csv", ".html", ".htm"];
const MAX_FILE_SIZE_MB = 15;

export default function TemplateManagementPage() {
  const router = useRouter();
  const role = useUserRole();
  const isSystemAdmin = role === "SYSTEM_ADMIN";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);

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
    title: "Template Preview",
    subtitle: "",
    filename: "template.pdf",
    isLoading: false,
  });
  const confirm = useConfirm();
  const { showDependencyBlocked } = useDependencyBlockedDialog();

  const [allTenants, setAllTenants] = useState(false);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("ALL");
  const [isNewTemplateModalOpen, setIsNewTemplateModalOpen] = useState(false);
  const { successMsg, errorMsg, flashSuccess, flashError, clear } = useFlashStatus();

  // Create Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<TemplateDTO | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [otherNameInput, setOtherNameInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");

  // In-place file replace target (regular tenant Upload icon — not the create form)
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);

  const showAllTenants = isSystemAdmin && allTenants;
  const templatesQuery = useTemplatesQuery({
    all_tenants: showAllTenants ? true : undefined,
    type: selectedTypeFilter !== "ALL" ? selectedTypeFilter : undefined,
  });
  const overrideMutation = useOverrideTemplateMutation();
  const replaceFileMutation = useReplaceTemplateFileMutation();
  const deleteMutation = useDeleteTemplateMutation();
  const downloadPdfMutation = useDownloadTemplatePdfMutation();
  const downloadOriginalMutation = useDownloadTemplateOriginalMutation();

  const columnCount = showAllTenants ? 7 : 6;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError("");
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
      const allowed = overrideTarget ? allowedTemplateExtensions(overrideTarget.type) : ALLOWED_EXTENSIONS;
      if (!allowed.includes(ext)) {
        setFileError(
          overrideTarget
            ? invalidTemplateFormatMessage(overrideTarget.type, ext)
            : `Invalid file format (${ext}).`
        );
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
    setSelectedFile(null);
    setFileError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTarget) return; // New uploads are handled by NewTemplateModal
    if (!nameInput.trim()) {
      flashError("Template name is required.");
      return;
    }
    if (!selectedFile) {
      setFileError("Please select a valid .doc, .docx, or .odt template file.");
      return;
    }

    try {
      await overrideMutation.mutateAsync({
        id: overrideTarget.id,
        req: {
          name: nameInput.trim(),
          other_name: otherNameInput.trim() || undefined,
          file: selectedFile,
        },
      });
      flashSuccess(`Template "${nameInput}" overridden successfully.`);
      handleResetForm();
    } catch (err: unknown) {
      flashError(err instanceof Error ? err.message : "Failed to override template.");
    }
  };

  const handleDownloadPdf = async (template: TemplateDTO) => {
    const filename = `${template.name.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
    setPdfModalState({
      isOpen: true,
      url: null,
      title: `Template Preview - ${template.name}`,
      subtitle: `${template.type}${template.other_name ? ` (${template.other_name})` : ""}`,
      filename,
      isLoading: true,
      errorMessage: null,
    });

    try {
      const result = await downloadPdfMutation.mutateAsync(template.id);
      setPdfModalState((prev) => ({
        ...prev,
        url: result.url,
        isLoading: false,
      }));
    } catch (err: unknown) {
      setPdfModalState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Failed to convert / load PDF preview.",
      }));
      flashError(err instanceof Error ? err.message : "Failed to convert / download PDF.");
    }
  };

  // The original .doc/.docx/.odt — download it, edit it, then re-upload via the Upload icon.
  const handleDownloadOriginal = async (template: TemplateDTO) => {
    const downloadWindow = window.open("", "_blank");
    try {
      const result = await downloadOriginalMutation.mutateAsync(template.id);
      if (downloadWindow) {
        downloadWindow.location.href = result.url;
      } else {
        window.open(result.url, "_blank");
      }
    } catch (err: unknown) {
      downloadWindow?.close();
      flashError(err instanceof Error ? err.message : "Failed to download the original template file.");
    }
  };

  // Upload icon on a tenant's own row — replaces that row's file in place (same id, bumped
  // updated_at). Not a new version: pick a redesigned file here to fix/update this template's
  // content. To keep an old version alongside a new one, use "New Template" instead.
  const handleReplaceFileClick = (tpl: TemplateDTO) => {
    setReplaceTargetId(tpl.id);
    replaceFileInputRef.current?.click();
  };

  const handleReplaceFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replaceTargetId;
    e.target.value = "";
    setReplaceTargetId(null);
    if (!file || !targetId) return;

    const targetTpl = templatesQuery.data?.find((t) => t.id === targetId);
    const allowed = targetTpl ? allowedTemplateExtensions(targetTpl.type) : [".doc", ".docx", ".odt"];

    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    if (!allowed.includes(ext)) {
      flashError(
        targetTpl
          ? invalidTemplateFormatMessage(targetTpl.type, ext)
          : `Invalid file format (${ext}).`
      );
      return;
    }
    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      flashError(`File size exceeds limit (${(file.size / (1024 * 1024)).toFixed(1)}MB > ${MAX_FILE_SIZE_MB}MB).`);
      return;
    }

    try {
      await replaceFileMutation.mutateAsync({ id: targetId, req: { file } });
      flashSuccess("Template file replaced.");
    } catch (err: unknown) {
      flashError(err instanceof Error ? err.message : "Failed to replace template file.");
    }
  };

  const handleDelete = async (tpl: TemplateDTO) => {
    const ok = await confirm({
      title: `Delete Template: ${tpl.name}`,
      message: `Delete "${tpl.name}"? This cannot be undone.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;

    try {
      await deleteMutation.mutateAsync(tpl.id);
      flashSuccess(`Template "${tpl.name}" deleted.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Delete failed";
      if (msg.toLowerCase().includes("cannot delete") || msg.toLowerCase().includes("referenced") || msg.toLowerCase().includes("assigned")) {
        showDependencyBlocked({ title: `Cannot Delete "${tpl.name}"`, message: msg });
      } else {
        flashError(`Failed to delete template: ${msg}`);
      }
    }
  };

  // Only TERMINATION_LETTER templates have a sub-type to show — a CONTRACT template isn't tied to
  // any employment contract type at upload time (see TemplateDTO's doc comment).
  const subtypeLabel = (tpl: TemplateDTO): string | null => {
    if (tpl.type !== "TERMINATION_LETTER") return null;
    return TERMINATION_TYPES.find((t) => t.value === tpl.termination_type)?.label.split(" (")[0] ?? tpl.termination_type ?? "—";
  };

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950/60 p-4 sm:p-6 lg:p-8 space-y-5">
      {/* Hidden input driving the per-row in-place file replace */}
      <input
        type="file"
        ref={replaceFileInputRef}
        accept=".doc,.docx,.odt"
        className="hidden"
        onChange={handleReplaceFileSelected}
      />

      {/* Header & Breadcrumb */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push("/core-shared")}
              className="p-1.5 -ml-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors flex items-center gap-1 text-xs font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Master Hub</span>
            </button>
            <span className="text-slate-400">/</span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Document Templates & Forms</span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20 shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                Document Templates & PDF Engine
                <span className="text-xs font-normal text-slate-500 font-sans">(ទម្រង់គំរូឯកសារ / 模板管理)</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage .doc/.docx/.odt contract & termination templates with automated on-demand PDF conversion.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={() => setIsNewTemplateModalOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs transition-colors shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Template</span>
        </button>
      </div>

      {/* Status Toast */}
      {successMsg && <StatusToast variant="success" message={successMsg} onDismiss={clear} />}
      {errorMsg && <StatusToast variant="error" message={errorMsg} onDismiss={clear} />}

      {/* Toolbar Controls */}
      <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Filter Type:</label>
        <select
          value={selectedTypeFilter}
          onChange={(e) => setSelectedTypeFilter(e.target.value)}
          className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
        >
          <option value="ALL">All Template Types</option>
          <option value="CONTRACT">Employment Contracts</option>
          <option value="TERMINATION_LETTER">Termination Letters</option>
          <option value="DISCIPLINARY">Disciplinary Records</option>
          <option value="CONTRACT_EVALUATION">Contract Evaluation Cards</option>
          <option value="EMPLOYEE_LIST">Employee List Exports</option>
          <option value="EMPLOYEE_ID_CARD">Employee ID Cards</option>
          <option value="LABOR_MINISTRY_CERTIFICATION">Labor Ministry Certifications</option>
          <option value="NSSF_FORM">NSSF Forms</option>
          <option value="POSITION_COMPENSATION_REPORT">Position &amp; Compensation Reports</option>
          <option value="TRANSFER_REPORT">Transfer Board Reports</option>
          <option value="TERMINATION_REPORT">Termination Board Reports</option>
          <option value="POSITION_COMPENSATION_EXPORT">Position &amp; Compensation Exports</option>
          <option value="TRANSFER_EXPORT">Transfer Board Exports</option>
          <option value="TERMINATION_EXPORT">Termination Board Exports</option>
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

      {/* Override Form Panel — shown only for SYSTEM_ADMIN overrides */}
      {isFormOpen && overrideTarget && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-teal-500/30 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
            <h4 className="text-xs font-semibold text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              Override Template: {overrideTarget.name}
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
                Template Category
              </label>
              <div className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400">
                {TEMPLATE_TYPES.find((t) => t.value === overrideTarget.type)?.label ?? overrideTarget.type}
                {subtypeLabel(overrideTarget) ? ` — ${subtypeLabel(overrideTarget)}` : ""}
              </div>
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
              disabled={overrideMutation.isPending}
              className="px-4 py-1.5 rounded bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <span>{overrideMutation.isPending ? "Overriding…" : "Override Template"}</span>
            </button>
          </div>
          <ProgressBar
            active={overrideMutation.isPending}
            barClassName="bg-teal-500"
          />
        </form>
      )}

      {/* Templates Table List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-mono font-semibold tracking-wider sticky top-0 border-b border-slate-200 dark:border-slate-800 z-10">
            <tr>
              <th className="px-3.5 py-2.5">Template Name</th>
              {showAllTenants && <th className="px-3 py-2.5">Tenant</th>}
              <th className="px-3 py-2.5">Category</th>
              <th className="px-3 py-2.5">PDF</th>
              <th className="px-3 py-2.5">Source</th>
              <th className="px-3 py-2.5">Uploaded</th>
              <th className="px-3.5 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60">
            {templatesQuery.isLoading ? (
              <tr>
                <td colSpan={columnCount} className="p-8 text-center text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-teal-500" />
                  <span>Loading templates…</span>
                </td>
              </tr>
            ) : !templatesQuery.data || templatesQuery.data.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="p-8 text-center text-slate-500 dark:text-slate-400">
                  No document templates found. Click &quot;New Template&quot; above to upload your first .odt or .doc template.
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
                  {showAllTenants && (
                    <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">{tpl.tenant_name ?? "—"}</td>
                  )}
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    <div>{tpl.type}</div>
                    {subtypeLabel(tpl) && (
                      <div className="text-[10px] text-slate-400 font-sans">{subtypeLabel(tpl)}</div>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    {isNonPdfPreviewTemplateType(tpl.type) ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-400">
                        {isExcelTemplateType(tpl.type) ? "N/A (EXCEL)" : "N/A (HTML)"}
                      </span>
                    ) : tpl.has_pdf ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="w-3 h-3" /> READY
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                        <Clock className="w-3 h-3" /> PENDING
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    {tpl.overridden_by_admin ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30 font-semibold">
                        ADMIN OVERRIDE
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-200 dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700">
                        TENANT UPLOAD
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-slate-500 font-mono text-[11px]">
                    {tpl.uploaded_at ? formatDate(tpl.uploaded_at) : "—"}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => handleDownloadOriginal(tpl)}
                        disabled={downloadOriginalMutation.isPending}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
                        title={
                          isExcelTemplateType(tpl.type)
                            ? "Download original .xlsx/.xls/.csv"
                            : isHtmlTemplateType(tpl.type)
                            ? "Download original .html"
                            : "Download original .doc/.docx/.odt"
                        }
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleReplaceFileClick(tpl)}
                        disabled={replaceFileMutation.isPending}
                        className="p-1 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 disabled:opacity-40 disabled:cursor-not-allowed"
                        title="Upload a replacement file for this exact template — edits it in place, does not create a new version"
                      >
                        {replaceFileMutation.isPending && replaceTargetId === tpl.id ? (
                          <ProgressBar active barClassName="bg-emerald-500" className="h-1 w-3.5" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={() => handleDownloadPdf(tpl)}
                        disabled={isNonPdfPreviewTemplateType(tpl.type) || !tpl.has_pdf || downloadPdfMutation.isPending}
                        className="p-1 rounded hover:bg-teal-50 dark:hover:bg-teal-950/40 text-teal-600 dark:text-teal-400 border border-teal-200 dark:border-teal-800/60 disabled:opacity-40 disabled:cursor-not-allowed"
                        title={
                          isNonPdfPreviewTemplateType(tpl.type)
                            ? isExcelTemplateType(tpl.type)
                              ? "Not applicable for Excel templates"
                              : "Not applicable for HTML board report templates"
                            : tpl.has_pdf
                            ? "Download converted PDF"
                            : "PDF conversion pending or failed"
                        }
                      >
                        <FileDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(tpl)}
                        disabled={deleteMutation.isPending}
                        className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 disabled:opacity-40 disabled:cursor-not-allowed"
                        title="Delete template"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      {isSystemAdmin && showAllTenants && (
                        <button
                          onClick={() => {
                            setOverrideTarget(tpl);
                            setNameInput(tpl.name);
                            setOtherNameInput(tpl.other_name || "");
                            setIsFormOpen(true);
                          }}
                          className="p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60"
                          title="Override / Replace Template File for another tenant (SYSTEM_ADMIN)"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Supported formats: OpenDocument Text (.odt), Microsoft Word (.doc, .docx)
      </p>

      {/* Embedded In-App PDF Preview Modal */}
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

      {/* New Template Modal */}
      <NewTemplateModal
        isOpen={isNewTemplateModalOpen}
        onClose={() => setIsNewTemplateModalOpen(false)}
      />
    </div>
  );
}
