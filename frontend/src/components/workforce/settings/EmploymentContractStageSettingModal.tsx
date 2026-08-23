"use client";

import React, { useEffect, useState } from "react";
import { X, ShieldCheck, FileText, CheckCircle, AlertTriangle, HelpCircle } from "lucide-react";
import { useContractStageSettingQuery, useContractStageSettingMutation } from "@/hooks/useContractEvaluations";
import { useEmploymentContractsQuery } from "@/hooks/useEmployeeSubResources";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import { EmploymentContractItemDTO } from "@/lib/api/types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function EmploymentContractStageSettingModal({ isOpen, onClose }: Props) {
  const { themeConfig } = useThemeConfig();

  useScrollLock(isOpen);

  const settingQuery = useContractStageSettingQuery();
  const contractsQuery = useEmploymentContractsQuery();
  const settingMutation = useContractStageSettingMutation();

  const [form, setForm] = useState({
    probationDurationMonths: 2,
    fdcRenewalDurationMonths: 6,
    fdcCumulativeCapMonths: 24,
    fdcBridgeDurationMonths: 2,
    autoConvertToPermanentAtCap: true,
    probationContractTypeId: "",
    fdcContractTypeId: "",
    permanentContractTypeId: "",
  });

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (settingQuery.data) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({
        probationDurationMonths: settingQuery.data.probation_duration_months || 2,
        fdcRenewalDurationMonths: settingQuery.data.fdc_renewal_duration_months || 6,
        fdcCumulativeCapMonths: settingQuery.data.fdc_cumulative_cap_months || 24,
        fdcBridgeDurationMonths: settingQuery.data.fdc_bridge_duration_months || 2,
        autoConvertToPermanentAtCap: settingQuery.data.auto_convert_to_permanent_at_cap !== false,
        probationContractTypeId: settingQuery.data.probation_contract_type_id || "",
        fdcContractTypeId: settingQuery.data.fdc_contract_type_id || "",
        permanentContractTypeId: settingQuery.data.permanent_contract_type_id || "",
      });
    }
  }, [settingQuery.data]);

  if (!isOpen) return null;

  const handleSave = () => {
    setErrorMsg("");
    setSaveSuccess(false);
    settingMutation.mutate(
      {
        probation_duration_months: form.probationDurationMonths,
        fdc_renewal_duration_months: form.fdcRenewalDurationMonths,
        fdc_cumulative_cap_months: form.fdcCumulativeCapMonths,
        fdc_bridge_duration_months: form.fdcBridgeDurationMonths,
        auto_convert_to_permanent_at_cap: form.autoConvertToPermanentAtCap,
        probation_contract_type_id: form.probationContractTypeId || undefined,
        fdc_contract_type_id: form.fdcContractTypeId || undefined,
        permanent_contract_type_id: form.permanentContractTypeId || undefined,
      },
      {
        onSuccess: () => {
          setSaveSuccess(true);
          setTimeout(() => setSaveSuccess(false), 3000);
        },
        onError: (err: unknown) => {
          const msg = err instanceof Error ? err.message : "Failed to save contract stage settings.";
          setErrorMsg(msg);
        },
      }
    );
  };

  const inputCls =
    "w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500";
  const labelCls = "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${themeConfig.bgButton} text-white`}>
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Contract Stage Progression Settings (គោលនយោបាយកិច្ចសន្យា)
              </h2>
              <p className="text-[11px] text-slate-500">
                Configure factory contract progression & Cambodian Labor Law (Art. 67) compliance rules
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-700 dark:text-slate-300">
          {/* Statutory Law Note */}
          <div className="p-3.5 rounded-lg bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 flex items-start gap-3">
            <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
            <div className="text-[11px] leading-relaxed text-blue-900 dark:text-blue-200">
              <span className="font-semibold">Cambodian Labor Law Article 67:</span> Successive Fixed Duration
              Contracts (FDC) cannot exceed <strong>24 months (2 years)</strong>. Once this cumulative threshold is
              reached, the contract automatically converts into an Undetermined Duration Contract (UDC / Permanent).
            </div>
          </div>

          {/* Form Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Probation Duration (Months / រយៈពេលសាកល្បង)</label>
              <input
                type="number"
                min="1"
                max="6"
                className={inputCls}
                value={form.probationDurationMonths}
                onChange={(e) => setForm({ ...form, probationDurationMonths: parseInt(e.target.value) || 2 })}
              />
              <p className="text-[10px] text-slate-400 mt-1">Standard factory default: 2 months</p>
            </div>

            <div>
              <label className={labelCls}>Standard FDC Renewal Duration (Months / បន្តកិច្ចសន្យា FDC)</label>
              <input
                type="number"
                min="1"
                max="24"
                className={inputCls}
                value={form.fdcRenewalDurationMonths}
                onChange={(e) => setForm({ ...form, fdcRenewalDurationMonths: parseInt(e.target.value) || 6 })}
              />
              <p className="text-[10px] text-slate-400 mt-1">Typical cycle: 6 or 12 months</p>
            </div>

            <div>
              <label className={labelCls}>Cumulative FDC Cap (Months / កម្រិតអតិបរមា FDC)</label>
              <input
                type="number"
                min="12"
                max="24"
                className={inputCls}
                value={form.fdcCumulativeCapMonths}
                onChange={(e) => setForm({ ...form, fdcCumulativeCapMonths: parseInt(e.target.value) || 24 })}
              />
              <p className="text-[10px] text-slate-400 mt-1">Statutory maximum: 24 months</p>
            </div>

            <div>
              <label className={labelCls}>FDC Bridge Duration (Months / រយៈពេលបណ្តោះអាសន្ន)</label>
              <input
                type="number"
                min="0"
                max="6"
                className={inputCls}
                value={form.fdcBridgeDurationMonths}
                onChange={(e) => setForm({ ...form, fdcBridgeDurationMonths: parseInt(e.target.value) || 2 })}
              />
              <p className="text-[10px] text-slate-400 mt-1">Duration before permanent conversion (e.g. 2 months)</p>
            </div>
          </div>

          {/* Auto-Convert Toggle */}
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Auto-Convert to Permanent (UDC) at 24-Month Cap
              </p>
              <p className="text-[11px] text-slate-500">
                Automatically recommend Permanent Contract (UDC) once cumulative tenure reaches 24 months.
              </p>
            </div>
            <input
              type="checkbox"
              id="autoConvertToggle"
              checked={form.autoConvertToPermanentAtCap}
              onChange={(e) => setForm({ ...form, autoConvertToPermanentAtCap: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
            />
          </div>

          {/* Contract Types Mapping */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              Master Contract Types Mapping
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] font-medium text-slate-500 block mb-1">Probation Type</label>
                <select
                  className={inputCls}
                  value={form.probationContractTypeId}
                  onChange={(e) => setForm({ ...form, probationContractTypeId: e.target.value })}
                >
                  <option value="">Auto-Detect (PROBATION)</option>
                  {Array.isArray(contractsQuery.data) && contractsQuery.data.map((c: EmploymentContractItemDTO) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-medium text-slate-500 block mb-1">Standard FDC Type</label>
                <select
                  className={inputCls}
                  value={form.fdcContractTypeId}
                  onChange={(e) => setForm({ ...form, fdcContractTypeId: e.target.value })}
                >
                  <option value="">Auto-Detect (FDC)</option>
                  {Array.isArray(contractsQuery.data) && contractsQuery.data.map((c: EmploymentContractItemDTO) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-medium text-slate-500 block mb-1">Permanent (UDC) Type</label>
                <select
                  className={inputCls}
                  value={form.permanentContractTypeId}
                  onChange={(e) => setForm({ ...form, permanentContractTypeId: e.target.value })}
                >
                  <option value="">Auto-Detect (PERMANENT)</option>
                  {Array.isArray(contractsQuery.data) && contractsQuery.data.map((c: EmploymentContractItemDTO) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Feedback messages */}
          {saveSuccess && (
            <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              Contract stage progression rules updated successfully.
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={settingMutation.isPending}
            className={`px-5 py-1.5 text-xs font-semibold text-white rounded-lg shadow-sm ${themeConfig.bgButton} hover:opacity-95 disabled:opacity-50 transition-opacity cursor-pointer`}
          >
            {settingMutation.isPending ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>
    </div>
  );
}
