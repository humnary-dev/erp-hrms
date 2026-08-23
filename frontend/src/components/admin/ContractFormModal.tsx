"use client";

import React, { useEffect, useState } from "react";
import { X, Save, AlertCircle, Plus, Check, Loader2, ArrowRight, FileText } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import {
  useEmploymentContractsQuery,
  useCreateEmploymentContractMutation,
  usePatchEmploymentContractMutation,
} from "@/hooks/useEmployeeSubResources";
import { useTemplatesQuery } from "@/hooks/useTemplates";
import { EmploymentContractItemDTO } from "@/lib/api/types";
import NumericInput from "@/components/ui/NumericInput";

interface ContractFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  editingContract?: EmploymentContractItemDTO | null;
}

export default function ContractFormModal({
  isOpen,
  onClose,
  onSaved,
  editingContract,
}: ContractFormModalProps) {
  const { themeConfig } = useThemeConfig();

  const isEdit = !!editingContract;
  const contractsQuery = useEmploymentContractsQuery();
  const createMutation = useCreateEmploymentContractMutation();
  const patchMutation = usePatchEmploymentContractMutation();
  const templatesQuery = useTemplatesQuery({ type: "CONTRACT" });

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [otherName, setOtherName] = useState("");
  const [defaultDurationMonths, setDefaultDurationMonths] = useState<number>(2);
  const [defaultBasicWageMonthly, setDefaultBasicWageMonthly] = useState<number>(220);
  const [nextEmploymentContractId, setNextEmploymentContractId] = useState<string>("");
  const [templateId, setTemplateId] = useState<string>("");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError("");
    if (editingContract) {
      setCode(editingContract.code);
      setName(editingContract.name);
      setOtherName(editingContract.other_name || "");
      setDefaultDurationMonths(editingContract.default_duration_months || 0);
      setDefaultBasicWageMonthly(editingContract.default_basic_wage_monthly || 0);
      setNextEmploymentContractId(editingContract.next_employment_contract_id || "");
      setTemplateId(editingContract.template_id || editingContract.template?.id || "");
      setIsActive(editingContract.is_active);
    } else {
      setCode("");
      setName("");
      setOtherName("");
      setDefaultDurationMonths(2);
      setDefaultBasicWageMonthly(220);
      setNextEmploymentContractId("");
      setTemplateId("");
      setIsActive(true);
    }
  }, [isOpen, editingContract]);

  if (!isOpen) return null;

  const otherContracts = (contractsQuery.data || []).filter(
    (c) => !editingContract || c.id !== editingContract.id
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!code.trim()) {
      setError("Contract code is required (e.g. PROBATION, FDC-06M).");
      return;
    }
    if (!name.trim()) {
      setError("Contract name is required.");
      return;
    }

    if (isEdit && editingContract) {
      patchMutation.mutate(
        {
          id: editingContract.id,
          payload: {
            code: code.trim(),
            name: name.trim(),
            other_name: otherName.trim(),
            default_duration_months: defaultDurationMonths >= 0 ? defaultDurationMonths : 0,
            default_basic_wage_monthly: defaultBasicWageMonthly,
            next_employment_contract_id: nextEmploymentContractId.trim(),
            template_id: templateId.trim(),
            is_active: isActive,
          },
        },
        {
          onSuccess: () => {
            onSaved(`Updated contract type "${name}".`);
            onClose();
          },
          onError: (err: unknown) => {
            const msg = err instanceof Error ? err.message : "Failed to update contract type";
            setError(msg);
          },
        }
      );
    } else {
      createMutation.mutate(
        {
          code: code.trim(),
          name: name.trim(),
          other_name: otherName.trim(),
          default_duration_months: defaultDurationMonths >= 0 ? defaultDurationMonths : 0,
          default_basic_wage_monthly: defaultBasicWageMonthly,
          next_employment_contract_id: nextEmploymentContractId.trim() || undefined,
          template_id: templateId.trim() || undefined,
          is_active: isActive,
        },
        {
          onSuccess: () => {
            onSaved(`Created contract type "${name}".`);
            onClose();
          },
          onError: (err: unknown) => {
            const msg = err instanceof Error ? err.message : "Failed to create contract type";
            setError(msg);
          },
        }
      );
    }
  };

  const isPending = createMutation.isPending || patchMutation.isPending;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl space-y-0 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
              {isEdit ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isEdit ? "Edit Employment Contract Type" : "Add New Employment Contract Type"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure contract duration, baseline wages, and next contract progression rules.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isPending}
            className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg p-2.5 flex items-center gap-2 text-xs text-rose-500">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1 text-xs">
            {/* Code and Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  Contract Code *
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. PROBATION, FDC-06M"
                  disabled={isPending}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  Duration (Months)
                </label>
                <NumericInput
                  value={defaultDurationMonths}
                  onChange={setDefaultDurationMonths}
                  min={0}
                  max={48}
                  disabled={isPending}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">0 or blank = Indefinite (UDC / Permanent)</p>
              </div>
            </div>

            {/* English & Khmer Names */}
            <div>
              <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                English Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Statutory Probationary Agreement (Art. 68)"
                disabled={isPending}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                Khmer / Chinese Name (ឈ្មោះភាសាខ្មែរ)
              </label>
              <input
                type="text"
                value={otherName}
                onChange={(e) => setOtherName(e.target.value)}
                placeholder="e.g. កិច្ចសន្យាសាកល្បងការងារ ២ខែ"
                disabled={isPending}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Baseline Wage */}
            <div>
              <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                Default Basic Monthly Wage ($)
              </label>
              <NumericInput
                value={defaultBasicWageMonthly}
                onChange={setDefaultBasicWageMonthly}
                min={0}
                max={10000}
                step={1}
                disabled={isPending}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            {/* Next Contract Progression Configuration */}
            <div className="p-3.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 space-y-2.5">
              <div className="flex items-center gap-1.5 text-blue-900 dark:text-blue-200 font-semibold text-xs">
                <ArrowRight className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Next Contract Progression Rule (ដំណាក់កាលកិច្ចសន្យាបន្ត)</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                When workers successfully complete this contract stage, automatically suggest this next contract type.
              </p>

              <div className="pt-1">
                <label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block mb-1">
                  Next Contract Type
                </label>
                <select
                  value={nextEmploymentContractId}
                  onChange={(e) => setNextEmploymentContractId(e.target.value)}
                  disabled={isPending}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="">None / Auto Policy (Standard Cap)</option>
                  {otherContracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Print Template Pick */}
            <div className="p-3.5 rounded-lg bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/60 space-y-2.5">
              <div className="flex items-center gap-1.5 text-teal-900 dark:text-teal-200 font-semibold text-xs">
                <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Print Template</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Which uploaded document template Contract History&apos;s Print action uses for this contract type.
                Required for Print to work — a CONTRACT template isn&apos;t tied to any contract type until picked here.
              </p>

              <div className="pt-1">
                <select
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                  disabled={isPending}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
                >
                  <option value="">None selected (Print unavailable until one is picked)</option>
                  {(templatesQuery.data || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active Toggle */}
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Active Status</p>
                <p className="text-[10px] text-slate-400">Available for workforce onboarding & contract renewals</p>
              </div>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                disabled={isPending}
                className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-3.5 py-1.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className={`px-4 py-1.5 rounded font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center gap-1.5 shadow-xs cursor-pointer`}
            >
              {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{isEdit ? "Save Changes" : "Create Contract Type"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
