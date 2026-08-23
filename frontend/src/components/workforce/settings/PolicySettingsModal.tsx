"use client";

import React, { useState } from "react";
import { X, Save, Plus, Trash2, Pencil, Shield, FileText, Calendar, Award, DollarSign, Heart, Briefcase, Lock, Utensils, Coffee, Clock } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import NumericInput from "@/components/ui/NumericInput";
import StatusToast from "@/components/ui/StatusToast";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import { useConfirm } from "@/hooks/useConfirmDialog";
import {
  useAnnualLeavePaymentSettingQuery,
  useUpdateAnnualLeavePaymentSetting,
  useAnnualLeaveEntitleTiersQuery,
  useCreateAnnualLeaveEntitleTier,
  useUpdateAnnualLeaveEntitleTier,
  useDeleteAnnualLeaveEntitleTier,
  useSeniorityBonusTiersQuery,
  useCreateSeniorityBonusTier,
  useUpdateSeniorityBonusTier,
  useDeleteSeniorityBonusTier,
  useSalaryTaxBracketsQuery,
  useCreateSalaryTaxBracket,
  useUpdateSalaryTaxBracket,
  useDeleteSalaryTaxBracket,
  useMaternityLeavePaymentSettingQuery,
  useUpdateMaternityLeavePaymentSetting,
  useContractSeveranceSettingQuery,
  useUpdateContractSeveranceSetting,
  useSeniorityPaymentSettingQuery,
  useUpdateSeniorityPaymentSetting,
  useMealAllowancePaymentSettingQuery,
  useUpdateMealAllowancePaymentSetting,
  useLunchAllowancePaymentSettingQuery,
  useUpdateLunchAllowancePaymentSetting,
  useExceedOvertimePaymentSettingQuery,
  useUpdateExceedOvertimePaymentSetting,
} from "@/hooks/useSettings";
import {
  AnnualLeavePaymentSettingDTO,
  MaternityLeavePaymentSettingDTO,
  ContractSeveranceSettingDTO,
  SeniorityPaymentSettingDTO,
} from "@/lib/api/types";

type PolicySection =
  | "annual_leave_payment"
  | "annual_leave_tiers"
  | "seniority_bonus_tiers"
  | "salary_tax_brackets"
  | "maternity_leave"
  | "contract_severance"
  | "seniority_payment"
  | "meal_allowance"
  | "lunch_allowance"
  | "exceed_overtime";

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

/**
 * Mirrors query data into an editable local draft. Deliberately NOT a useEffect + setState pair
 * (react-hooks/set-state-in-effect flags that as cascading-render-prone) — this instead follows
 * React's documented "adjust state during render" pattern: compare against the last-seen source
 * value on every render and, only when it changed, call setState synchronously in the render body
 * itself. React bails out and re-renders immediately with the new state before committing, so the
 * user never sees an intermediate frame with stale data.
 */
function useSyncedDraft<T>(source: T | undefined): [T | null, React.Dispatch<React.SetStateAction<T | null>>] {
  const [draft, setDraft] = useState<T | null>(source ?? null);
  const [prevSource, setPrevSource] = useState<T | undefined>(source);

  if (source !== prevSource) {
    setPrevSource(source);
    setDraft(source ?? null);
  }

  return [draft, setDraft];
}

export default function PolicySettingsModal() {
  const { isPolicySettingsOpen, setPolicySettingsOpen, policySettingsInitialSection, policySettingsGroup = "payroll" } = useWorkforceStore();
  const { themeConfig } = useThemeConfig();

  const role = useUserRole();
  const canView = hasPermission(role, "settings:policy_view");
  const canEdit = hasPermission(role, "settings:policy_edit");

  const isPaymentGroup = policySettingsGroup === "payment";

  const ALL_SECTIONS: { [key in "payroll" | "payment"]: [PolicySection, typeof Calendar, string][] } = {
    payroll: [
      ["annual_leave_payment", Calendar, "1. Annual Leave Payment"],
      ["annual_leave_tiers", Award, "2. Annual Leave Tiers"],
      ["seniority_bonus_tiers", Briefcase, "3. Seniority Bonus Tiers"],
      ["salary_tax_brackets", DollarSign, "4. Salary Tax Brackets"],
    ],
    payment: [
      ["meal_allowance", Utensils, "1. Meal Allowance"],
      ["lunch_allowance", Coffee, "2. Lunch Allowance"],
      ["exceed_overtime", Clock, "3. Exceed Overtime"],
      ["maternity_leave", Heart, "4. Maternity Leave"],
      ["contract_severance", FileText, "5. Severance Contract"],
      ["seniority_payment", Shield, "6. Seniority Payment"],
    ],
  };

  const sections = ALL_SECTIONS[isPaymentGroup ? "payment" : "payroll"];

  const [activeSection, setActiveSection] = useState<PolicySection>(
    isPaymentGroup ? "meal_allowance" : "annual_leave_payment"
  );

  React.useEffect(() => {
    if (isPolicySettingsOpen) {
      const validSections = isPaymentGroup
        ? ["meal_allowance", "lunch_allowance", "exceed_overtime", "maternity_leave", "contract_severance", "seniority_payment"]
        : ["annual_leave_payment", "annual_leave_tiers", "seniority_bonus_tiers", "salary_tax_brackets"];

      if (policySettingsInitialSection && validSections.includes(policySettingsInitialSection)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setActiveSection(policySettingsInitialSection as PolicySection);
      } else {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setActiveSection(isPaymentGroup ? "meal_allowance" : "annual_leave_payment");
      }
    }
  }, [isPolicySettingsOpen, policySettingsInitialSection, isPaymentGroup]);
  const { successMsg, errorMsg, flashSuccess, flashError, clearSuccess, clearError } = useFlashStatus();
  const confirm = useConfirm();

  const open = isPolicySettingsOpen && canView;
  useScrollLock(open);

  // --- 1. Annual Leave Payment ---
  const alPaymentQuery = useAnnualLeavePaymentSettingQuery(open);
  const updateAlPayment = useUpdateAnnualLeavePaymentSetting();
  const [alPayment, setAlPayment] = useSyncedDraft(alPaymentQuery.data);

  // --- 2. Annual Leave Entitlement Tiers ---
  const alTiersQuery = useAnnualLeaveEntitleTiersQuery(open);
  const createAlTier = useCreateAnnualLeaveEntitleTier();
  const updateAlTier = useUpdateAnnualLeaveEntitleTier();
  const deleteAlTier = useDeleteAnnualLeaveEntitleTier();
  const alTiers = alTiersQuery.data ?? [];
  const [newAlYear, setNewAlYear] = useState<number>(0);
  const [newAlAmount, setNewAlAmount] = useState<number>(18);
  const [editingAlTierId, setEditingAlTierId] = useState<string | null>(null);
  const [editAlYear, setEditAlYear] = useState<number>(0);
  const [editAlAmount, setEditAlAmount] = useState<number>(0);

  // --- 3. Seniority Bonus Tiers ---
  const snTiersQuery = useSeniorityBonusTiersQuery(open);
  const createSnTier = useCreateSeniorityBonusTier();
  const updateSnTier = useUpdateSeniorityBonusTier();
  const deleteSnTier = useDeleteSeniorityBonusTier();
  const snTiers = snTiersQuery.data ?? [];
  const [newSnYear, setNewSnYear] = useState<number>(1);
  const [newSnBonus, setNewSnBonus] = useState<number>(5);
  const [editingSnTierId, setEditingSnTierId] = useState<string | null>(null);
  const [editSnYear, setEditSnYear] = useState<number>(0);
  const [editSnBonus, setEditSnBonus] = useState<number>(0);

  // --- 4. Salary Tax Brackets ---
  const taxBracketsQuery = useSalaryTaxBracketsQuery(open);
  const createTaxBracket = useCreateSalaryTaxBracket();
  const updateTaxBracket = useUpdateSalaryTaxBracket();
  const deleteTaxBracket = useDeleteSalaryTaxBracket();
  const taxBrackets = taxBracketsQuery.data ?? [];
  const [newTaxStart, setNewTaxStart] = useState<number>(0);
  const [newTaxRate, setNewTaxRate] = useState<number>(0);
  const [newTaxDeduction, setNewTaxDeduction] = useState<number>(0);
  const [editingTaxId, setEditingTaxId] = useState<string | null>(null);
  const [editTaxStart, setEditTaxStart] = useState<number>(0);
  const [editTaxRate, setEditTaxRate] = useState<number>(0);
  const [editTaxDeduction, setEditTaxDeduction] = useState<number>(0);

  // --- 5. Maternity Leave Payment ---
  const maternityQuery = useMaternityLeavePaymentSettingQuery(open);
  const updateMaternity = useUpdateMaternityLeavePaymentSetting();
  const [maternity, setMaternity] = useSyncedDraft(maternityQuery.data);

  // --- 6. Contract Severance ---
  const severanceQuery = useContractSeveranceSettingQuery(open);
  const updateSeverance = useUpdateContractSeveranceSetting();
  const [severance, setSeverance] = useSyncedDraft(severanceQuery.data);

  // --- 7. Seniority Payment ---
  const seniorityQuery = useSeniorityPaymentSettingQuery(open);
  const updateSeniority = useUpdateSeniorityPaymentSetting();
  const [seniority, setSeniority] = useSyncedDraft(seniorityQuery.data);

  // --- 8. Meal Allowance Payment ---
  const mealQuery = useMealAllowancePaymentSettingQuery(open);
  const updateMeal = useUpdateMealAllowancePaymentSetting();
  const [meal, setMeal] = useSyncedDraft(mealQuery.data);

  // --- 9. Lunch Allowance Payment ---
  const lunchQuery = useLunchAllowancePaymentSettingQuery(open);
  const updateLunch = useUpdateLunchAllowancePaymentSetting();
  const [lunch, setLunch] = useSyncedDraft(lunchQuery.data);

  // --- 10. Exceed Overtime Payment ---
  const exceedOtQuery = useExceedOvertimePaymentSettingQuery(open);
  const updateExceedOt = useUpdateExceedOvertimePaymentSetting();
  const [exceedOt, setExceedOt] = useSyncedDraft(exceedOtQuery.data);

  if (!isPolicySettingsOpen) return null;

  if (!canView) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-xl p-6 text-center space-y-3">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">You don&apos;t have permission to view Payroll &amp; Policy Settings.</p>
          <button
            onClick={() => setPolicySettingsOpen(false)}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const handleSaveOneRow = (section: PolicySection) => {
    if (section === "annual_leave_payment" && alPayment) {
      updateAlPayment.mutate(alPayment, {
        onSuccess: () => flashSuccess("Annual leave payment policy updated."),
        onError: (err) => flashError(errorMessage(err, "Failed to update annual leave payment policy")),
      });
    } else if (section === "maternity_leave" && maternity) {
      updateMaternity.mutate(maternity, {
        onSuccess: () => flashSuccess("Maternity leave payment policy updated."),
        onError: (err) => flashError(errorMessage(err, "Failed to update maternity leave payment policy")),
      });
    } else if (section === "contract_severance" && severance) {
      updateSeverance.mutate(severance, {
        onSuccess: () => flashSuccess("Contract severance policy updated."),
        onError: (err) => flashError(errorMessage(err, "Failed to update contract severance policy")),
      });
    } else if (section === "seniority_payment" && seniority) {
      updateSeniority.mutate(seniority, {
        onSuccess: () => flashSuccess("Seniority payment policy updated."),
        onError: (err) => flashError(errorMessage(err, "Failed to update seniority payment policy")),
      });
    } else if (section === "meal_allowance" && meal) {
      updateMeal.mutate(meal, {
        onSuccess: () => flashSuccess("Meal allowance payment policy updated."),
        onError: (err) => flashError(errorMessage(err, "Failed to update meal allowance payment policy")),
      });
    } else if (section === "lunch_allowance" && lunch) {
      updateLunch.mutate(lunch, {
        onSuccess: () => flashSuccess("Lunch allowance payment policy updated."),
        onError: (err) => flashError(errorMessage(err, "Failed to update lunch allowance payment policy")),
      });
    } else if (section === "exceed_overtime" && exceedOt) {
      updateExceedOt.mutate(exceedOt, {
        onSuccess: () => flashSuccess("Exceed overtime payment policy updated."),
        onError: (err) => flashError(errorMessage(err, "Failed to update exceed overtime payment policy")),
      });
    }
  };

  // Tier Handlers
  const handleAddAlTier = () => {
    createAlTier.mutate(
      { start_year: newAlYear, annual_leave_amount_per_year: newAlAmount },
      {
        onSuccess: () => flashSuccess("Entitlement tier added"),
        onError: (err) => flashError(errorMessage(err, "Failed to add tier")),
      }
    );
  };
  const startEditAlTier = (t: { id: string; start_year: number; annual_leave_amount_per_year: number }) => {
    setEditingAlTierId(t.id);
    setEditAlYear(t.start_year);
    setEditAlAmount(t.annual_leave_amount_per_year);
  };
  const saveEditAlTier = () => {
    if (!editingAlTierId) return;
    updateAlTier.mutate(
      { id: editingAlTierId, data: { start_year: editAlYear, annual_leave_amount_per_year: editAlAmount } },
      {
        onSuccess: () => {
          flashSuccess("Entitlement tier updated");
          setEditingAlTierId(null);
        },
        onError: (err) => flashError(errorMessage(err, "Failed to update tier")),
      }
    );
  };
  const handleDeleteAlTier = async (id: string) => {
    const ok = await confirm({
      title: "Delete Tier",
      message: "Delete this annual leave entitlement tier? This cannot be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    deleteAlTier.mutate(id, { onError: (err) => flashError(errorMessage(err, "Failed to delete tier")) });
  };

  const handleAddSnTier = () => {
    createSnTier.mutate(
      { seniority_start_year: newSnYear, seniority_bonus_per_month: newSnBonus },
      {
        onSuccess: () => flashSuccess("Seniority bonus tier added"),
        onError: (err) => flashError(errorMessage(err, "Failed to add tier")),
      }
    );
  };
  const startEditSnTier = (t: { id: string; seniority_start_year: number; seniority_bonus_per_month: number }) => {
    setEditingSnTierId(t.id);
    setEditSnYear(t.seniority_start_year);
    setEditSnBonus(t.seniority_bonus_per_month);
  };
  const saveEditSnTier = () => {
    if (!editingSnTierId) return;
    updateSnTier.mutate(
      { id: editingSnTierId, data: { seniority_start_year: editSnYear, seniority_bonus_per_month: editSnBonus } },
      {
        onSuccess: () => {
          flashSuccess("Seniority bonus tier updated");
          setEditingSnTierId(null);
        },
        onError: (err) => flashError(errorMessage(err, "Failed to update tier")),
      }
    );
  };
  const handleDeleteSnTier = async (id: string) => {
    const ok = await confirm({
      title: "Delete Tier",
      message: "Delete this seniority bonus tier? This cannot be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    deleteSnTier.mutate(id, { onError: (err) => flashError(errorMessage(err, "Failed to delete tier")) });
  };

  const handleAddTaxBracket = () => {
    createTaxBracket.mutate(
      { start_amount: newTaxStart, rate_by_percentage: newTaxRate, deduction_allowance: newTaxDeduction },
      {
        onSuccess: () => flashSuccess("Salary tax bracket added"),
        onError: (err) => flashError(errorMessage(err, "Failed to add tax bracket")),
      }
    );
  };
  const startEditTaxBracket = (b: { id: string; start_amount: number; rate_by_percentage: number; deduction_allowance: number }) => {
    setEditingTaxId(b.id);
    setEditTaxStart(b.start_amount);
    setEditTaxRate(b.rate_by_percentage);
    setEditTaxDeduction(b.deduction_allowance);
  };
  const saveEditTaxBracket = () => {
    if (!editingTaxId) return;
    updateTaxBracket.mutate(
      { id: editingTaxId, data: { start_amount: editTaxStart, rate_by_percentage: editTaxRate, deduction_allowance: editTaxDeduction } },
      {
        onSuccess: () => {
          flashSuccess("Salary tax bracket updated");
          setEditingTaxId(null);
        },
        onError: (err) => flashError(errorMessage(err, "Failed to update tax bracket")),
      }
    );
  };
  const handleDeleteTaxBracket = async (id: string) => {
    const ok = await confirm({
      title: "Delete Bracket",
      message: "Delete this salary tax bracket? This cannot be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    deleteTaxBracket.mutate(id, { onError: (err) => flashError(errorMessage(err, "Failed to delete tax bracket")) });
  };

  const inputCls = "w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-2 disabled:opacity-50 disabled:cursor-not-allowed";
  const smallInputCls = "bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-1.5 font-mono disabled:opacity-50 disabled:cursor-not-allowed";

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[70vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="relative flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-blue-500" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isPaymentGroup ? "Payment Policy Settings" : "Payroll Policy Settings"}
              </h2>
              <p className="text-[11px] text-slate-500 font-mono">
                {isPaymentGroup
                  ? "Statutory maternity leave, contract severance & seniority payment configuration"
                  : "Annual leave payout, leave tiers, seniority bonus & salary tax brackets"}
                {!canEdit && <span className="ml-1.5 text-amber-500">— view only</span>}
              </p>
            </div>
          </div>
          <button
            onClick={() => setPolicySettingsOpen(false)}
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <StatusToast variant="success" message={successMsg} onDismiss={clearSuccess} />
          <StatusToast variant="error" message={errorMsg} onDismiss={clearError} />
        </div>

        {/* Body Layout: Sidebar Sections + Form Panel */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Internal Section Navigation Sidebar */}
          <div className="w-full md:w-64 border-r border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 p-2 space-y-1 shrink-0 overflow-y-auto text-xs">
            {sections.map(([section, Icon, label]) => (
              <button
                key={section}
                onClick={() => setActiveSection(section)}
                className={`w-full text-left px-3 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors ${
                  activeSection === section
                    ? `${themeConfig.bgSoft} ${themeConfig.textAccent} font-bold`
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Form Content Panel */}
          <div className="flex-1 p-5 overflow-y-auto space-y-4 text-xs">
            {activeSection === "annual_leave_payment" ? (
              alPaymentQuery.isLoading || !alPayment ? (
                <div className="p-8 text-center font-mono text-slate-400">Loading Annual Leave Payment Policy...</div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Annual Leave Payment Policy</h3>

                  <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block font-semibold mb-1">Policy Type</label>
                      <select
                        value={alPayment.policy_type}
                        disabled={!canEdit}
                        onChange={(e) => setAlPayment((prev) => prev && { ...prev, policy_type: e.target.value as AnnualLeavePaymentSettingDTO["policy_type"] })}
                        className={inputCls}
                      >
                        <option value="NONE">None</option>
                        <option value="WITH_CONTRACT_SEVERANCE">With Contract Severance</option>
                        <option value="ANNIVERSARY">Anniversary Date</option>
                        <option value="FIXED_MONTH">Fixed Month Payout</option>
                      </select>
                    </div>

                    {alPayment.policy_type === "FIXED_MONTH" && (
                      <div>
                        <label className="block font-semibold mb-1">Fixed Month (1-12)</label>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          disabled={!canEdit}
                          value={alPayment.fixed_month ?? 12}
                          onChange={(e) => setAlPayment((prev) => prev && { ...prev, fixed_month: Number(e.target.value) })}
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                    )}

                    {alPayment.policy_type === "ANNIVERSARY" && (
                      <div>
                        <label className="block font-semibold mb-1">Anniversary Interval (Months)</label>
                        <input
                          type="number"
                          min={1}
                          disabled={!canEdit}
                          value={alPayment.anniversary_interval_months ?? 12}
                          onChange={(e) => setAlPayment((prev) => prev && { ...prev, anniversary_interval_months: Number(e.target.value) })}
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {(
                        [
                          ["payout_rate_basis", "Payout Rate Basis"],
                          ["used_leave_rate_basis", "Used Leave Rate Basis"],
                          ["termination_rate_basis", "Termination Rate Basis"],
                        ] as [keyof Pick<AnnualLeavePaymentSettingDTO, "payout_rate_basis" | "used_leave_rate_basis" | "termination_rate_basis">, string][]
                      ).map(([field, label]) => (
                        <div key={field}>
                          <label className="block font-semibold mb-1">{label}</label>
                          <select
                            value={alPayment[field]}
                            disabled={!canEdit}
                            onChange={(e) =>
                              setAlPayment((prev) => prev && { ...prev, [field]: e.target.value as AnnualLeavePaymentSettingDTO["payout_rate_basis"] })
                            }
                            className={`${inputCls} text-[11px]`}
                          >
                            <option value="BASIC_WAGE">Basic Wage</option>
                            <option value="AVERAGE_SEVERANCE_BASE">Avg Severance Base</option>
                            <option value="AVERAGE_12M_PAYROLL">Avg 12M Payroll</option>
                          </select>
                        </div>
                      ))}
                    </div>

                    {/* avg12m_include_* only matter when at least one rate basis uses the 12-month average (02-setting.md) */}
                    {(() => {
                      const avg12mActive =
                        alPayment.payout_rate_basis === "AVERAGE_12M_PAYROLL" ||
                        alPayment.used_leave_rate_basis === "AVERAGE_12M_PAYROLL" ||
                        alPayment.termination_rate_basis === "AVERAGE_12M_PAYROLL";
                      return (
                        <div className={`space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 ${avg12mActive ? "" : "opacity-50"}`}>
                          <p className="text-[10px] font-mono uppercase text-slate-400">
                            12-Month Average Components {!avg12mActive && "(no-op unless a rate basis above is Avg 12M Payroll)"}
                          </p>
                          {(
                            [
                              ["avg12m_include_meal_allowance", "Include Separated Meal Allowance", true],
                              ["avg12m_include_contract_severance", "Include Separated 5% Severance Contract Payment", Boolean(severance?.is_separate)],
                              ["avg12m_include_maternity_payment", "Include Separated Maternity Leave Payment", Boolean(maternity?.is_separated)],
                            ] as [keyof Pick<AnnualLeavePaymentSettingDTO, "avg12m_include_meal_allowance" | "avg12m_include_contract_severance" | "avg12m_include_maternity_payment">, string, boolean][]
                          ).map(([field, label, isToggleGated]) => (
                            <div key={field} className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                id={field}
                                checked={alPayment[field]}
                                disabled={!canEdit || !avg12mActive || !isToggleGated}
                                onChange={(e) => setAlPayment((prev) => prev && { ...prev, [field]: e.target.checked })}
                              />
                              <label htmlFor={field} className={!isToggleGated ? "opacity-50" : ""}>
                                {label} {!isToggleGated && "(requires policy is_separate(d) = true)"}
                              </label>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>

                  {canEdit && (
                    <button
                      onClick={() => handleSaveOneRow("annual_leave_payment")}
                      disabled={updateAlPayment.isPending}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} flex items-center gap-1.5 disabled:opacity-50`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Policy</span>
                    </button>
                  )}
                </div>
              )
            ) : activeSection === "annual_leave_tiers" ? (
              <div className="space-y-4">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Annual Leave Entitlement Tiers</h3>

                {canEdit && (
                  <div className="flex gap-2 items-end bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Start Year</label>
                      <NumericInput value={newAlYear} onChange={(val) => setNewAlYear(val)} className={`${smallInputCls} w-24`} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Leave Days / Year</label>
                      <NumericInput value={newAlAmount} onChange={(val) => setNewAlAmount(val)} className={`${smallInputCls} w-32`} />
                    </div>
                    <button
                      onClick={handleAddAlTier}
                      disabled={createAlTier.isPending}
                      className={`px-3 py-1.5 rounded text-white font-semibold ${themeConfig.bgButton} flex items-center gap-1 disabled:opacity-50`}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Tier
                    </button>
                  </div>
                )}

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[10px] uppercase">
                      <tr>
                        <th className="p-2">Start Seniority Year</th>
                        <th className="p-2">Annual Leave Days</th>
                        {canEdit && <th className="p-2 text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {alTiersQuery.isLoading ? (
                        <tr>
                          <td colSpan={3} className="p-4 text-center font-mono text-slate-400">
                            Loading...
                          </td>
                        </tr>
                      ) : (
                        alTiers.map((t) => {
                          const isOnlySeedRow = alTiers.length === 1 && t.start_year === 0;
                          const isEditing = editingAlTierId === t.id;
                          return (
                            <tr key={t.id}>
                              {isEditing ? (
                                <>
                                  <td className="p-2">
                                    <NumericInput value={editAlYear} onChange={(val) => setEditAlYear(val)} className={`${smallInputCls} w-20`} />
                                  </td>
                                  <td className="p-2">
                                    <NumericInput value={editAlAmount} onChange={(val) => setEditAlAmount(val)} className={`${smallInputCls} w-24`} />
                                  </td>
                                  <td className="p-2 text-right space-x-1">
                                    <button onClick={saveEditAlTier} disabled={updateAlTier.isPending} className="p-1 text-emerald-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                      <Save className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => setEditingAlTierId(null)} className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </>
                              ) : (
                                <>
                                  <td className="p-2 font-mono">{t.start_year} Years</td>
                                  <td className="p-2 font-mono font-bold text-blue-500">{t.annual_leave_amount_per_year} Days</td>
                                  {canEdit && (
                                    <td className="p-2 text-right space-x-1">
                                      <button onClick={() => startEditAlTier(t)} className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteAlTier(t.id)}
                                        disabled={isOnlySeedRow}
                                        title={isOnlySeedRow ? "Statutory default tier — cannot be removed while it's the only entitlement tier" : undefined}
                                        className="p-1 text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                                      >
                                        {isOnlySeedRow ? <Lock className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                                      </button>
                                    </td>
                                  )}
                                </>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : activeSection === "seniority_bonus_tiers" ? (
              <div className="space-y-4">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Seniority Bonus Tiers</h3>

                {canEdit && (
                  <div className="flex gap-2 items-end bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Start Year</label>
                      <NumericInput value={newSnYear} onChange={(val) => setNewSnYear(val)} className={`${smallInputCls} w-24`} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Monthly Bonus ($)</label>
                      <NumericInput value={newSnBonus} onChange={(val) => setNewSnBonus(val)} className={`${smallInputCls} w-36`} />
                    </div>
                    <button
                      onClick={handleAddSnTier}
                      disabled={createSnTier.isPending}
                      className={`px-3 py-1.5 rounded text-white font-semibold ${themeConfig.bgButton} flex items-center gap-1 disabled:opacity-50`}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Bonus Tier
                    </button>
                  </div>
                )}

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[10px] uppercase">
                      <tr>
                        <th className="p-2">Start Seniority Year</th>
                        <th className="p-2">Monthly Bonus Amount</th>
                        {canEdit && <th className="p-2 text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {snTiersQuery.isLoading ? (
                        <tr>
                          <td colSpan={3} className="p-4 text-center font-mono text-slate-400">
                            Loading...
                          </td>
                        </tr>
                      ) : (
                        snTiers.map((t) => {
                          const isEditing = editingSnTierId === t.id;
                          return (
                            <tr key={t.id}>
                              {isEditing ? (
                                <>
                                  <td className="p-2">
                                    <NumericInput value={editSnYear} onChange={(val) => setEditSnYear(val)} className={`${smallInputCls} w-20`} />
                                  </td>
                                  <td className="p-2">
                                    <NumericInput value={editSnBonus} onChange={(val) => setEditSnBonus(val)} className={`${smallInputCls} w-28`} />
                                  </td>
                                  <td className="p-2 text-right space-x-1">
                                    <button onClick={saveEditSnTier} disabled={updateSnTier.isPending} className="p-1 text-emerald-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                      <Save className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => setEditingSnTierId(null)} className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </>
                              ) : (
                                <>
                                  <td className="p-2 font-mono">{t.seniority_start_year} Years</td>
                                  <td className="p-2 font-mono font-bold text-emerald-500">${t.seniority_bonus_per_month.toLocaleString()}</td>
                                  {canEdit && (
                                    <td className="p-2 text-right space-x-1">
                                      <button onClick={() => startEditSnTier(t)} className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button onClick={() => handleDeleteSnTier(t.id)} className="p-1 text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </td>
                                  )}
                                </>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : activeSection === "salary_tax_brackets" ? (
              <div className="space-y-4">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Salary Tax Brackets (Riel-Denominated)</h3>

                {canEdit && (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-end bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Start Amount (KHR)</label>
                      <NumericInput value={newTaxStart} onChange={(val) => setNewTaxStart(val)} className={`${smallInputCls} w-full`} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Tax Rate (%)</label>
                      <NumericInput value={newTaxRate} onChange={(val) => setNewTaxRate(val)} className={`${smallInputCls} w-full`} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Deduction (KHR)</label>
                      <NumericInput value={newTaxDeduction} onChange={(val) => setNewTaxDeduction(val)} className={`${smallInputCls} w-full`} />
                    </div>
                    <button
                      onClick={handleAddTaxBracket}
                      disabled={createTaxBracket.isPending}
                      className={`px-3 py-1.5 rounded text-white font-semibold ${themeConfig.bgButton} flex items-center justify-center gap-1 disabled:opacity-50`}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Bracket
                    </button>
                  </div>
                )}

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[10px] uppercase">
                      <tr>
                        <th className="p-2">Start Amount (KHR)</th>
                        <th className="p-2">Rate (%)</th>
                        <th className="p-2">Deduction Allowance</th>
                        {canEdit && <th className="p-2 text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {taxBracketsQuery.isLoading ? (
                        <tr>
                          <td colSpan={4} className="p-4 text-center font-mono text-slate-400">
                            Loading...
                          </td>
                        </tr>
                      ) : (
                        taxBrackets.map((b) => {
                          const isEditing = editingTaxId === b.id;
                          return (
                            <tr key={b.id}>
                              {isEditing ? (
                                <>
                                  <td className="p-2">
                                    <NumericInput value={editTaxStart} onChange={(val) => setEditTaxStart(val)} className={`${smallInputCls} w-24`} />
                                  </td>
                                  <td className="p-2">
                                    <NumericInput value={editTaxRate} onChange={(val) => setEditTaxRate(val)} className={`${smallInputCls} w-16`} />
                                  </td>
                                  <td className="p-2">
                                    <NumericInput value={editTaxDeduction} onChange={(val) => setEditTaxDeduction(val)} className={`${smallInputCls} w-24`} />
                                  </td>
                                  <td className="p-2 text-right space-x-1">
                                    <button onClick={saveEditTaxBracket} disabled={updateTaxBracket.isPending} className="p-1 text-emerald-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                      <Save className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => setEditingTaxId(null)} className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </>
                              ) : (
                                <>
                                  <td className="p-2 font-mono">{b.start_amount.toLocaleString()} KHR</td>
                                  <td className="p-2 font-mono font-bold text-blue-500">{b.rate_by_percentage}%</td>
                                  <td className="p-2 font-mono text-slate-400">{b.deduction_allowance.toLocaleString()} KHR</td>
                                  {canEdit && (
                                    <td className="p-2 text-right space-x-1">
                                      <button onClick={() => startEditTaxBracket(b)} className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button onClick={() => handleDeleteTaxBracket(b.id)} className="p-1 text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </td>
                                  )}
                                </>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : activeSection === "maternity_leave" ? (
              maternityQuery.isLoading || !maternity ? (
                <div className="p-8 text-center font-mono text-slate-400">Loading Maternity Leave Policy...</div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Maternity Leave Payment Policy</h3>

                  <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="matSeparated"
                        disabled={!canEdit}
                        checked={maternity.is_separated}
                        onChange={(e) => setMaternity((prev) => prev && { ...prev, is_separated: e.target.checked })}
                      />
                      <label htmlFor="matSeparated" className="font-semibold">
                        Is Separated Maternity Payout
                      </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold mb-1">Min Seniority (Years)</label>
                        <NumericInput
                          step="0.5"
                          disabled={!canEdit}
                          value={maternity.min_seniority_years}
                          onChange={(val) => setMaternity((prev) => prev && { ...prev, min_seniority_years: val })}
                          className={`${inputCls} font-mono`}
                        />
                      </div>

                      <div>
                        <label className="block font-semibold mb-1">Payment Multiplier (e.g. 1.5 = 150%)</label>
                        <NumericInput
                          step="0.1"
                          disabled={!canEdit}
                          value={maternity.payment_multiplier}
                          onChange={(val) => setMaternity((prev) => prev && { ...prev, payment_multiplier: val })}
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <p className="text-[10px] font-mono uppercase text-slate-400">12-Month Average Components</p>
                      {(
                        [
                          ["avg12m_include_meal_allowance", "Include Separated Meal Allowance", true],
                          ["avg12m_include_lunch_allowance", "Include Separated Lunch Allowance", true],
                          ["avg12m_include_annual_leave_payment", "Include Separated Annual Leave Payment", alPayment?.policy_type !== "NONE"],
                          ["avg12m_include_contract_severance", "Include Separated 5% Severance Contract Payment", Boolean(severance?.is_separate)],
                          ["avg12m_include_seniority_payment", "Include Separated Seniority Payment", Boolean(seniority?.is_separated)],
                        ] as [keyof Pick<MaternityLeavePaymentSettingDTO, "avg12m_include_meal_allowance" | "avg12m_include_lunch_allowance" | "avg12m_include_annual_leave_payment" | "avg12m_include_contract_severance" | "avg12m_include_seniority_payment">, string, boolean][]
                      ).map(([field, label, isToggleGated]) => (
                        <div key={field} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            id={`mat-${field}`}
                            checked={maternity[field]}
                            disabled={!canEdit || !isToggleGated}
                            onChange={(e) => setMaternity((prev) => prev && { ...prev, [field]: e.target.checked })}
                          />
                          <label htmlFor={`mat-${field}`} className={!isToggleGated ? "opacity-50" : ""}>
                            {label} {!isToggleGated && "(requires policy enabled/separated)"}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  {canEdit && (
                    <button
                      onClick={() => handleSaveOneRow("maternity_leave")}
                      disabled={updateMaternity.isPending}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} flex items-center gap-1.5 disabled:opacity-50`}
                    >
                      <Save className="w-3.5 h-3.5" /> Save Policy
                    </button>
                  )}
                </div>
              )
            ) : activeSection === "contract_severance" ? (
              severanceQuery.isLoading || !severance ? (
                <div className="p-8 text-center font-mono text-slate-400">Loading Contract Severance Policy...</div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Contract Severance Policy</h3>

                  <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" id="sevSeparate" checked={severance.is_separate} readOnly disabled />
                      <label htmlFor="sevSeparate" className="font-semibold text-slate-400">
                        Is Separate Flow (Required — no merged-payout flow exists yet, see backend task&apos;s Open Items)
                      </label>
                    </div>

                    <div className="space-y-2">
                      {(
                        [
                          ["last_salary_included", "Include Last Month Salary in Calculation"],
                          ["probation_severance_enabled", "Probation Severance Enabled"],
                          ["contract_severance_enabled", "Contract Severance Enabled"],
                          ["include_termination_payment", "Include Termination Payment"],
                        ] as [keyof Pick<ContractSeveranceSettingDTO, "last_salary_included" | "probation_severance_enabled" | "contract_severance_enabled" | "include_termination_payment">, string][]
                      ).map(([field, label]) => (
                        <div key={field} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            id={`sev-${field}`}
                            checked={severance[field]}
                            disabled={!canEdit}
                            onChange={(e) => setSeverance((prev) => prev && { ...prev, [field]: e.target.checked })}
                          />
                          <label htmlFor={`sev-${field}`}>{label}</label>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <p className="text-[10px] font-mono uppercase text-slate-400">Included Separated Payments in Final Severance Settlement</p>
                      {(
                        [
                          ["separated_meal_allowance_included", "Include Separated Meal Allowance", Boolean(meal?.is_separated)],
                          ["separated_lunch_allowance_included", "Include Separated Lunch Allowance", Boolean(lunch?.is_separated)],
                          ["separated_annual_leave_included", "Include Separated Annual Leave Payment", Boolean(alPayment && alPayment.policy_type !== "NONE")],
                          ["separated_maternity_leave_included", "Include Separated Maternity Leave Payment", Boolean(maternity?.is_separated)],
                        ] as [keyof Pick<ContractSeveranceSettingDTO, "separated_meal_allowance_included" | "separated_lunch_allowance_included" | "separated_annual_leave_included" | "separated_maternity_leave_included">, string, boolean][]
                      ).map(([field, label, isToggleGated]) => (
                        <div key={field} className={`flex items-center gap-2 ${isToggleGated ? "" : "opacity-50"}`}>
                          <input
                            type="checkbox"
                            id={`sev-${field}`}
                            checked={Boolean(severance[field] && isToggleGated)}
                            disabled={!canEdit || !isToggleGated}
                            onChange={(e) => setSeverance((prev) => prev && { ...prev, [field]: e.target.checked })}
                          />
                          <label htmlFor={`sev-${field}`}>
                            {label} {!isToggleGated && "(disabled — parent policy is not separated/active)"}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  {canEdit && (
                    <button
                      onClick={() => handleSaveOneRow("contract_severance")}
                      disabled={updateSeverance.isPending}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} flex items-center gap-1.5 disabled:opacity-50`}
                    >
                      <Save className="w-3.5 h-3.5" /> Save Policy
                    </button>
                  )}
                </div>
              )
            ) : activeSection === "seniority_payment" ? (
              seniorityQuery.isLoading || !seniority ? (
              <div className="p-8 text-center font-mono text-slate-400">Loading Seniority Payment Policy...</div>
            ) : (
              <div className="space-y-4">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Seniority Payment Policy</h3>

                <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Days Per Semester (Default 7.5)</label>
                      <NumericInput
                        step="0.5"
                        disabled={!canEdit}
                        value={seniority.seniority_payment_day_per_semester}
                        onChange={(val) => setSeniority((prev) => prev && { ...prev, seniority_payment_day_per_semester: val })}
                        className={`${inputCls} font-mono`}
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">Working Days Threshold (Default 21)</label>
                      <NumericInput
                        disabled={!canEdit}
                        value={seniority.minimum_working_days_threshold}
                        onChange={(val) => setSeniority((prev) => prev && { ...prev, minimum_working_days_threshold: val })}
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <input type="checkbox" id="senSeparated" checked={seniority.is_separated} readOnly disabled />
                    <label htmlFor="senSeparated" className="font-semibold text-slate-400">
                      Is Separated Payout (Required — no merged-into-REGULAR-run flow exists yet, see backend task&apos;s Open Items)
                    </label>
                  </div>

                  <div className="space-y-2">
                    {(
                      [
                        ["separated_seniority_included", "Seniority Amount"],
                        ["separated_wage_included", "Wage"],
                        ["separated_bonus_included", "Bonus"],
                        ["separated_allowance_included", "Allowance"],
                      ] as [keyof Pick<SeniorityPaymentSettingDTO, "separated_seniority_included" | "separated_wage_included" | "separated_bonus_included" | "separated_allowance_included">, string][]
                    ).map(([field, label]) => (
                      <div key={field} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id={`sen-${field}`}
                          checked={seniority[field]}
                          disabled={!canEdit}
                          onChange={(e) => setSeniority((prev) => prev && { ...prev, [field]: e.target.checked })}
                        />
                        <label htmlFor={`sen-${field}`}>Include {label} in Separated Payout</label>
                      </div>
                    ))}
                  </div>
                </div>

                {canEdit && (
                  <button
                    onClick={() => handleSaveOneRow("seniority_payment")}
                    disabled={updateSeniority.isPending}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} flex items-center gap-1.5 disabled:opacity-50`}
                  >
                    <Save className="w-3.5 h-3.5" /> Save Policy
                  </button>
                )}
              </div>
            )) : activeSection === "meal_allowance" ? (
              mealQuery.isLoading || !meal ? (
                <div className="p-8 text-center font-mono text-slate-400">Loading Meal Allowance Payment Policy...</div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Meal Allowance Payment Policy</h3>
                  <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="mealSeparated"
                        checked={meal.is_separated}
                        disabled={!canEdit}
                        onChange={(e) => setMeal((prev) => prev && { ...prev, is_separated: e.target.checked })}
                      />
                      <label htmlFor="mealSeparated" className="font-semibold text-slate-700 dark:text-slate-300">
                        Is Separated Out-of-Cycle Payout
                      </label>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <input
                        type="checkbox"
                        id="otMealIncluded"
                        checked={meal.ot_meal_included}
                        disabled={!canEdit}
                        onChange={(e) => setMeal((prev) => prev && { ...prev, ot_meal_included: e.target.checked })}
                      />
                      <label htmlFor="otMealIncluded" className="font-semibold text-slate-700 dark:text-slate-300">
                        Include Overtime Session Meal Allowance (OT_MEAL_ALLOWANCE)
                      </label>
                    </div>
                  </div>

                  {canEdit && (
                    <button
                      onClick={() => handleSaveOneRow("meal_allowance")}
                      disabled={updateMeal.isPending}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} flex items-center gap-1.5 disabled:opacity-50`}
                    >
                      <Save className="w-3.5 h-3.5" /> Save Policy
                    </button>
                  )}
                </div>
              )
            ) : activeSection === "lunch_allowance" ? (
              lunchQuery.isLoading || !lunch ? (
                <div className="p-8 text-center font-mono text-slate-400">Loading Lunch Allowance Payment Policy...</div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Lunch Allowance Payment Policy</h3>
                  <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="lunchSeparated"
                        checked={lunch.is_separated}
                        disabled={!canEdit}
                        onChange={(e) => setLunch((prev) => prev && { ...prev, is_separated: e.target.checked })}
                      />
                      <label htmlFor="lunchSeparated" className="font-semibold text-slate-700 dark:text-slate-300">
                        Is Separated Out-of-Cycle Payout
                      </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div>
                        <label className="block font-semibold mb-1">Eligibility Basis Rule</label>
                        <select
                          disabled={!canEdit}
                          value={lunch.eligibility_basis}
                          onChange={(e) =>
                            setLunch(
                              (prev) =>
                                prev && {
                                  ...prev,
                                  eligibility_basis: e.target.value as "ALWAYS" | "NORMAL_HOURS_MIN" | "FULL_SHIFT_ONLY",
                                }
                            )
                          }
                          className={inputCls}
                        >
                          <option value="ALWAYS">Always Eligible</option>
                          <option value="NORMAL_HOURS_MIN">Normal Hours Minimum Threshold</option>
                          <option value="FULL_SHIFT_ONLY">Full Shift Worked Only</option>
                        </select>
                      </div>

                      {lunch.eligibility_basis === "NORMAL_HOURS_MIN" && (
                        <div>
                          <label className="block font-semibold mb-1">Min Normal Working Hours</label>
                          <NumericInput
                            step="0.5"
                            disabled={!canEdit}
                            value={lunch.minimum_normal_hours ?? 4}
                            onChange={(val) => setLunch((prev) => prev && { ...prev, minimum_normal_hours: val })}
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {canEdit && (
                    <button
                      onClick={() => handleSaveOneRow("lunch_allowance")}
                      disabled={updateLunch.isPending}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} flex items-center gap-1.5 disabled:opacity-50`}
                    >
                      <Save className="w-3.5 h-3.5" /> Save Policy
                    </button>
                  )}
                </div>
              )
            ) : activeSection === "exceed_overtime" ? (
              exceedOtQuery.isLoading || !exceedOt ? (
                <div className="p-8 text-center font-mono text-slate-400">Loading Exceed Overtime Payment Policy...</div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Exceed Overtime Payment Policy</h3>
                  <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="exceedOtSeparated"
                        checked={exceedOt.is_separated}
                        disabled={!canEdit}
                        onChange={(e) => setExceedOt((prev) => prev && { ...prev, is_separated: e.target.checked })}
                      />
                      <label htmlFor="exceedOtSeparated" className="font-semibold text-slate-700 dark:text-slate-300">
                        Is Separated Out-of-Cycle Payout
                      </label>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">OT Meal Top-Up Rate Per Hour (KHR / Riel)</label>
                      <NumericInput
                        step="500"
                        disabled={!canEdit}
                        value={exceedOt.ot_meal_allowance_per_hour_riel}
                        onChange={(val) => setExceedOt((prev) => prev && { ...prev, ot_meal_allowance_per_hour_riel: val })}
                        className={`${inputCls} font-mono`}
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        Flat Riel rate paid per excess-OT hour beyond legal daily cap (e.g. 2000 KHR / hour).
                      </p>
                    </div>
                  </div>

                  {canEdit && (
                    <button
                      onClick={() => handleSaveOneRow("exceed_overtime")}
                      disabled={updateExceedOt.isPending}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} flex items-center gap-1.5 disabled:opacity-50`}
                    >
                      <Save className="w-3.5 h-3.5" /> Save Policy
                    </button>
                  )}
                </div>
              )
            ) : null}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-end">
          <button
            onClick={() => setPolicySettingsOpen(false)}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
