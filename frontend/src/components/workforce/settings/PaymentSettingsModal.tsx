"use client";

import React, { useState } from "react";
import { X, DollarSign, Plus, Check, Loader2 } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import FormulaSandbox from "./FormulaSandbox";
import { useUserRole } from "@/hooks/useUserRole";
import { usePaymentSettingsQuery } from "@/hooks/useSettings";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { createPaymentSetting } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";
import { PaymentSettingCreateRequest } from "@/lib/api/types";
import { formatLabel } from "@/lib/formatters";

export default function PaymentSettingsModal() {
  const { isPaymentSettingsOpen, setPaymentSettingsOpen } = useWorkforceStore();
  const role = useUserRole();
  const queryClient = useQueryClient();

  const { data: settings, isLoading, isError, error } = usePaymentSettingsQuery();
  const createMutation = useMutation({
    mutationFn: (payload: PaymentSettingCreateRequest) => createPaymentSetting(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.paymentSettings() }),
  });

  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState<PaymentSettingCreateRequest["category"]>("BENEFIT");
  const [calcType, setCalcType] = useState<PaymentSettingCreateRequest["calc_type"]>("FORMULA");
  const [formula, setFormula] = useState("BASIC_WAGE * 0.05");
  const [testCases, setTestCases] = useState<{ context: Record<string, unknown>; baseValue: number; expected: number }[]>([]);
  const [approver, setApprover] = useState("PAYROLL_MANAGER");
  const [approverError, setApproverError] = useState("");
  const [formulaValidated, setFormulaValidated] = useState(false);

  const startAdding = () => {
    setIsAdding(true);
    setFormulaValidated(false);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    // ValidateApprover: approver cannot equal current creator/updater
    if (approver === role) {
      setApproverError("Approver cannot be the same as current session user (ValidateApprover constraint).");
      return;
    }
    if (calcType === "FORMULA" && !formulaValidated) {
      setApproverError("Run the formula's test matrix and get all test cases passing before saving (ValidateFormulaEdit constraint).");
      return;
    }
    setApproverError("");

    createMutation.mutate(
      {
        code,
        name,
        category,
        calc_type: calcType,
        is_required: false,
        formula: calcType === "FORMULA" ? formula : undefined,
        formula_test_cases: calcType === "FORMULA" ? testCases.map((tc) => ({ context: tc.context, base_value: tc.baseValue, expected: tc.expected })) : undefined,
        approved_by: approver,
      },
      {
        onSuccess: () => {
          setIsAdding(false);
          setName("");
          setCode("");
        },
      }
    );
  };

  useScrollLock(isPaymentSettingsOpen);

  if (!isPaymentSettingsOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] overflow-hidden shadow-2xl flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Payment Settings & Compensation Rules Catalog</h3>
              <p className="text-xs text-slate-400">GET/POST /payment-settings</p>
            </div>
          </div>
          <button
            onClick={() => setPaymentSettingsOpen(false)}
            className="w-8 h-8 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Active Rule Formulas</h4>
              {!isAdding && (
                <button
                  onClick={startAdding}
                  className="flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Rule</span>
                </button>
              )}
            </div>

            {isLoading ? (
              <div className="flex items-center gap-2 text-slate-500 justify-center py-6 text-xs">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading payment settings…
              </div>
            ) : isError ? (
              <p className="text-rose-400 text-xs text-center py-6">{error instanceof Error ? error.message : "Failed to load payment settings."}</p>
            ) : (settings ?? []).length === 0 ? (
              <p className="text-slate-500 text-xs text-center py-6">No payment-line rules defined yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {(settings ?? []).map((item) => (
                  <div key={item.id} className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-lg flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-100">{item.name}</span>
                        <span className="font-mono text-[10px] px-2 py-0.5 bg-slate-800 text-emerald-400 rounded">{item.code}</span>
                        <span className="text-[10px] px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded">{item.category}</span>
                      </div>
                      <p className="text-[10px] text-slate-500">
                        {formatLabel(item.calc_type)} {item.formula_version ? `· v${item.formula_version}` : ""}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${item.is_active ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-slate-800 text-slate-500 border-slate-700"}`}>
                      {item.is_active ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Form */}
          {isAdding && (
            <form onSubmit={handleCreate} className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-4">
              <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">Create New Compensation Formula Rule</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Rule Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Night Shift Allowance"
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Rule Code</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. ALLOWANCE_NIGHT"
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value as PaymentSettingCreateRequest["category"])} className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100">
                    <option value="BENEFIT">Benefit</option>
                    <option value="LOSS">Loss / Deduction</option>
                    <option value="TOTAL">Total</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Calc Type</label>
                  <select value={calcType} onChange={(e) => setCalcType(e.target.value as PaymentSettingCreateRequest["calc_type"])} className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100">
                    <option value="FORMULA">Formula</option>
                    <option value="FIXED_AMOUNT">Fixed Amount</option>
                  </select>
                </div>
              </div>

              {calcType === "FORMULA" && (
                <FormulaSandbox
                  formula={formula}
                  onFormulaChange={setFormula}
                  onValidationSuccess={() => setFormulaValidated(true)}
                  onValidationReset={() => setFormulaValidated(false)}
                  onTestCasesChange={setTestCases}
                />
              )}

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Designated Approver (Approver ≠ Creator)</label>
                <select
                  value={approver}
                  onChange={(e) => setApprover(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
                >
                  <option value="PAYROLL_MANAGER">Payroll Manager</option>
                  <option value="HR_ADMIN">HR Administrator</option>
                  <option value="SYSTEM_ADMIN">System Admin (Current User)</option>
                </select>
                {approverError && <p className="text-xs text-rose-400 mt-1">{approverError}</p>}
                {createMutation.isError && (
                  <p className="text-xs text-rose-400 mt-1">
                    {createMutation.error instanceof Error ? createMutation.error.message : "Failed to save rule."}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={(calcType === "FORMULA" && !formulaValidated) || createMutation.isPending}
                  title={calcType === "FORMULA" && !formulaValidated ? "Run the formula's test matrix and pass all cases first" : undefined}
                  className="flex items-center gap-1 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded text-xs font-semibold transition-colors"
                >
                  {createMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save Rule</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
