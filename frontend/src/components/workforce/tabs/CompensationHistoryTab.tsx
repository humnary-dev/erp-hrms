"use client";

import React, { useState } from "react";
import { Employee } from "@/types/workforce";
import { formatDate, formatCurrency } from "@/lib/utils";
import {
  Landmark,
  AlertTriangle,
  History,
  Eye,
  EyeOff,
  Lock,
  CheckCircle2,
  Plus,
  Loader2,
  Star,
  Award,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { useTenantSettingsQuery } from "@/hooks/useSettings";
import {
  useCreateBankAccountMutation,
  useCreatePositionChangeMutation,
  usePatchBankAccountMutation,
} from "@/hooks/useEmployeeMutations";
import {
  useEmployeeBankAccountsQuery,
  useEmployeePositionsQuery,
} from "@/hooks/useEmployeeSubResources";

import {
  fetchPositions,
  fetchGrades,
  fetchSkills,
  PositionDTO,
  GradeDTO,
  SkillDTO,
} from "@/lib/api/masterData";
import NumericInput from "@/components/ui/NumericInput";

const MAX_BACKDATE_DAYS = 90;

export default function CompensationHistoryTab({ employee }: { employee: Employee }) {
  const role = useUserRole();
  const canUnmask = hasPermission(role, "bank_account:unmask");
  const canManageBankAccounts = hasPermission(role, "bank_account:write");
  const { data: tenantSettings } = useTenantSettingsQuery();
  const createPositionChange = useCreatePositionChangeMutation();
  const createBankAccount = useCreateBankAccountMutation();
  const patchBankAccount = usePatchBankAccountMutation();
  const { data: positionHistory } = useEmployeePositionsQuery(employee.id);
  const activeCurrency = employee.currency || positionHistory?.[0]?.currency || "USD";

  // Master Data list for position/grade/skill dropdowns
  const [positionsList, setPositionsList] = useState<PositionDTO[]>([]);
  const [gradesList, setGradesList] = useState<GradeDTO[]>([]);
  const [skillsList, setSkillsList] = useState<SkillDTO[]>([]);

  // The real API's unmask (`GET /employees/:id/bank-accounts?unmask=true`) is all-or-nothing per
  // request, not per-account like the old mock's per-row toggle — adapted to a single "Unmask All"
  // control rather than inventing a per-account unmask the backend doesn't support.
  const [unmaskRequested, setUnmaskRequested] = useState(false);
  const [unmaskError, setUnmaskError] = useState<string | null>(null);
  const {
    data: bankAccounts,
    isFetching: bankAccountsFetching,
    isError: bankAccountsError,
    error: bankAccountsErrorObj,
  } = useEmployeeBankAccountsQuery(employee.id, unmaskRequested);

  const currentPosRecord = positionHistory?.[0];
  const activePositionBonus = currentPosRecord?.positionBonus || 0;
  const activeSkillBonus = currentPosRecord?.skillBonus || 0;
  const totalGuaranteedBase = (employee.basicWageMonthly || 0) + activePositionBonus + activeSkillBonus;

  const [isChangeModalOpen, setIsChangeModalOpen] = useState(false);
  const [changeDate, setChangeDate] = useState(new Date().toISOString().slice(0, 10));
  const [changeReason, setChangeReason] = useState("PROMOTION");
  const [newWage, setNewWage] = useState(employee.basicWageMonthly || 0);
  const [positionBonus, setPositionBonus] = useState(activePositionBonus);
  const [skillBonus, setSkillBonus] = useState(activeSkillBonus);
  const [selectedPositionId, setSelectedPositionId] = useState(employee.position?.id || "");
  const [selectedGradeId, setSelectedGradeId] = useState(employee.gradeId || "");
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [selectedShiftId] = useState(employee.shiftId || "");
  const [selectedReportsToId] = useState(employee.reportsToId || "");
  const [changeFormError, setChangeFormError] = useState("");

  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountNo, setBankAccountNo] = useState("");
  const [bankSplitPct, setBankSplitPct] = useState(0);
  const [bankIsPrimary, setBankIsPrimary] = useState(false);
  const [bankFormError, setBankFormError] = useState("");

  React.useEffect(() => {
    if (isChangeModalOpen) {
      fetchPositions().then(setPositionsList).catch(() => []);
      fetchGrades().then(setGradesList).catch(() => []);
      fetchSkills().then(setSkillsList).catch(() => []);
    }
  }, [isChangeModalOpen]);

  const handlePositionSelect = (posId: string) => {
    setSelectedPositionId(posId);
    const pos = positionsList.find((p) => p.id === posId);
    if (pos) {
      if (pos.default_position_bonus !== undefined) {
        setPositionBonus(pos.default_position_bonus);
      }
    }
  };

  const handleGradeSelect = (gradeId: string) => {
    setSelectedGradeId(gradeId);
    const grade = gradesList.find((g) => g.id === gradeId);
    if (grade && grade.default_basic_wage_monthly && grade.default_basic_wage_monthly > 0) {
      setNewWage(grade.default_basic_wage_monthly);
    }
  };

  const handleSkillSelect = (skillId: string) => {
    setSelectedSkillId(skillId);
    const sk = skillsList.find((s) => s.id === skillId);
    if (sk && sk.default_skill_bonus !== undefined) {
      setSkillBonus(sk.default_skill_bonus);
    }
  };

  const toggleUnmask = () => {
    if (!canUnmask) {
      setUnmaskError("Bank account unmasking requires PAYROLL_MANAGER role — separately audit-logged server-side.");
      return;
    }
    setUnmaskError(null);
    setUnmaskRequested((prev) => !prev);
  };

  const accounts = bankAccounts ?? [];

  // Split calculation validation check
  const totalSplitPct = accounts.reduce((sum, b) => sum + b.splitPct, 0);
  const hasPrimary = accounts.some((b) => b.isPrimary);
  const isSplitValid = accounts.length > 0 && Math.abs(totalSplitPct - 100) < 0.01 && hasPrimary;

  // Wage ceiling check — tenant's max_basic_wage_monthly (tenantsettings.go's ProfileSetting)
  const MAX_BASIC_WAGE = tenantSettings?.max_basic_wage_monthly ?? 50000000;
  const isWageCeilingExceeded = employee.basicWageMonthly > MAX_BASIC_WAGE;

  const backdateDaysExceeded = (() => {
    const diffMs = new Date().getTime() - new Date(changeDate).getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    return diffDays > MAX_BACKDATE_DAYS;
  })();
  const canBackdateFreely = role === "SYSTEM_ADMIN";

  const handleSubmitChange = (e: React.FormEvent) => {
    e.preventDefault();

    if (backdateDaysExceeded && !canBackdateFreely) {
      setChangeFormError(`Change date cannot be more than ${MAX_BACKDATE_DAYS} days in the past (MaxBackdateDays — SYSTEM_ADMIN only can override).`);
      return;
    }
    if (newWage > MAX_BASIC_WAGE) {
      setChangeFormError(`Basic wage cannot exceed the tenant's max basic wage monthly limit of ${formatCurrency(MAX_BASIC_WAGE, activeCurrency)}.`);
      return;
    }
    if (!changeReason.trim()) {
      setChangeFormError("A change reason is required.");
      return;
    }
    if (!employee.plantId || !employee.deptId) {
      setChangeFormError("Employee record is missing plant/department — cannot submit a position change (required by POST /employees/:id/positions).");
      return;
    }
    setChangeFormError("");

    createPositionChange.mutate(
      {
        employeeId: employee.id,
        payload: {
          valid_from: changeDate,
          plant_id: employee.plantId,
          department_id: employee.deptId,
          line_id: employee.lineId,
          position_id: selectedPositionId || undefined,
          grade_id: selectedGradeId || undefined,
          skill_id: selectedSkillId || undefined,
          shift_id: selectedShiftId || undefined,
          reports_to_id: selectedReportsToId || undefined,
          basic_wage_monthly: newWage,
          position_bonus: positionBonus,
          skill_bonus: skillBonus,
          change_reason: changeReason,
        },
      },
      {
        onSuccess: () => {
          setIsChangeModalOpen(false);
          setChangeReason("PROMOTION");
        },
      }
    );
  };

  const handleSubmitBankAccount = (e: React.FormEvent) => {
    e.preventDefault();

    if (!bankAccountHolder.trim() || !bankName.trim() || !bankAccountNo.trim()) {
      setBankFormError("Account holder, bank name, and account number are required.");
      return;
    }
    if (bankSplitPct <= 0 || bankSplitPct > 100) {
      setBankFormError("Split % must be greater than 0 and no more than 100.");
      return;
    }
    setBankFormError("");

    createBankAccount.mutate(
      {
        employeeId: employee.id,
        payload: {
          account_holder: bankAccountHolder,
          bank_name: bankName,
          account_no: bankAccountNo,
          split_pct: bankSplitPct,
          is_primary: bankIsPrimary,
        },
      },
      {
        onSuccess: () => {
          setIsBankModalOpen(false);
          setBankAccountHolder("");
          setBankName("");
          setBankAccountNo("");
          setBankSplitPct(0);
          setBankIsPrimary(false);
        },
      }
    );
  };

  const handleSetPrimaryAccount = (accountId: string) => {
    patchBankAccount.mutate({ employeeId: employee.id, accountId, payload: { is_primary: true } });
  };

  const activeGradeName = currentPosRecord?.grade || employee.grade || "Unassigned";
  const activeGradePoint = currentPosRecord?.gradePoint;

  return (
    <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300">
      {/* Wage & Pay Grade Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Basic Wage Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5 shadow-xs">
          <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Monthly Basic Wage</p>
          <p className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400">
            {formatCurrency(employee.basicWageMonthly || 0, activeCurrency)}
          </p>
          <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[10px] text-slate-400">Standard Overtime Base</span>
            <span className="text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">
              {formatCurrency(
                (employee.overtimeBasicWageMonthly > 0
                  ? employee.overtimeBasicWageMonthly
                  : employee.basicWageMonthly || 0) / 130,
                activeCurrency
              )} / hr
            </span>
          </div>
          {isWageCeilingExceeded && (
            <p className="text-[10px] text-rose-500 flex items-center gap-1 font-mono">
              <AlertTriangle className="w-3 h-3" /> Exceeds tenant max basic wage limit
            </p>
          )}
        </div>

        {/* Pay Grade & Rank Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Pay Grade Band</p>
            <Award className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 font-extrabold text-sm border border-amber-500/20">
              {activeGradeName}
            </span>
            {activeGradePoint !== undefined && (
              <span className="text-[10px] font-mono text-slate-400 font-semibold">
                {activeGradePoint} pts rank
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
            Job Position: <span className="font-semibold text-slate-700 dark:text-slate-200">{employee.position?.name || "General Staff"}</span>
          </p>
        </div>

        {/* Total Guaranteed Earnings Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Total Guaranteed Monthly</p>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <p className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {formatCurrency(totalGuaranteedBase, activeCurrency)}
          </p>
          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span>Pos: <strong className="font-mono text-slate-600 dark:text-slate-300">+{formatCurrency(activePositionBonus, activeCurrency)}</strong></span>
            <span>Skill: <strong className="font-mono text-slate-600 dark:text-slate-300">+{formatCurrency(activeSkillBonus, activeCurrency)}</strong></span>
          </div>
        </div>
      </div>

      {/* Position & Compensation Timeline */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-blue-500" />
            <span>Effective-Dated Change Timeline (Max 90-day Backdate Rule)</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setChangeDate(new Date().toISOString().slice(0, 10));
                setNewWage(employee.basicWageMonthly || 0);
                setPositionBonus(activePositionBonus);
                setSkillBonus(activeSkillBonus);
                setChangeReason("PROMOTION");
                setChangeFormError("");
                setIsChangeModalOpen(true);
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold transition-all shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Adjust Grade & Compensation
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {(positionHistory ?? []).map((pos, idx) => (
            <div
              key={pos.id}
              className={`border rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                idx === 0
                  ? "bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/60"
                  : "bg-white dark:bg-slate-900/50 border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">{pos.changeReason}</span>
                  <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    {pos.grade || "Standard"}
                  </span>
                  {pos.gradePoint !== undefined && (
                    <span className="text-[10px] text-slate-400 font-mono">({pos.gradePoint} pts)</span>
                  )}
                  {idx === 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                      CURRENT ACTIVE
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Position:</span> {pos.positionName || "—"}
                  {" · "}
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Plant:</span> {pos.plantName || "—"}
                  {" · "}
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Dept:</span> {pos.deptName || "—"}
                  {pos.lineName && (
                    <>
                      {" · "}
                      <span className="font-semibold text-slate-600 dark:text-slate-300">Line:</span> {pos.lineName}
                    </>
                  )}
                </p>
              </div>

              <div className="text-right space-y-1">
                <div className="flex items-center gap-2 justify-end">
                  <span className="font-mono font-bold text-sm text-blue-600 dark:text-blue-400" title="Basic Wage">
                    {formatCurrency(pos.basicWageMonthly, pos.currency || "USD")}
                  </span>
                  {(pos.overtimeBasicWageMonthly || 0) > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-[10px] font-mono text-amber-700 dark:text-amber-300" title="Overtime Wage">
                      +OT {formatCurrency(pos.overtimeBasicWageMonthly || 0, pos.currency || "USD")}
                    </span>
                  )}
                  {(pos.positionBonus || 0) > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-300" title="Position Bonus">
                      +PB {formatCurrency(pos.positionBonus || 0, pos.currency || "USD")}
                    </span>
                  )}
                  {(pos.skillBonus || 0) > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-[10px] font-mono text-purple-700 dark:text-purple-300" title="Skill Bonus">
                      +SB {formatCurrency(pos.skillBonus || 0, pos.currency || "USD")}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-slate-400 font-medium">Effective: {formatDate(pos.effectiveDate)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bank Account Split Configuration */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Landmark className="w-3.5 h-3.5 text-blue-400" />
            <span>Bank Account Payout Split ({totalSplitPct}% Total)</span>
          </h3>
          <div className="flex items-center gap-2">
            {isSplitValid ? (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Valid 100% Split
              </span>
            ) : (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Invalid Split (Must sum to 100.00%)
              </span>
            )}
            {canManageBankAccounts && (
              <button
                type="button"
                onClick={() => {
                  setBankAccountHolder("");
                  setBankName("");
                  setBankAccountNo("");
                  setBankSplitPct(accounts.length === 0 ? 100 : 0);
                  setBankIsPrimary(accounts.length === 0);
                  setBankFormError("");
                  setIsBankModalOpen(true);
                }}
                className="flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-semibold transition-colors"
              >
                <Plus className="w-3 h-3" /> Add Bank Account
              </button>
            )}
          </div>
        </div>

        {unmaskError && (
          <div className="mb-2 p-2 bg-rose-950/60 border border-rose-800/60 rounded text-[11px] text-rose-300 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-rose-400" />
            <span>{unmaskError}</span>
          </div>
        )}
        {bankAccountsError && (
          <div className="mb-2 p-2 bg-rose-950/60 border border-rose-800/60 rounded text-[11px] text-rose-300 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-rose-400" />
            <span>{bankAccountsErrorObj instanceof Error ? bankAccountsErrorObj.message : "Failed to load bank accounts."}</span>
          </div>
        )}

        <div className="mb-2">
          <button
            type="button"
            onClick={toggleUnmask}
            disabled={bankAccountsFetching}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
              !canUnmask
                ? "opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800 text-slate-500"
                : unmaskRequested
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
            title={canUnmask ? "Unmasking is audited separately server-side (PAYROLL_MANAGER only)" : "Unmasking requires PAYROLL_MANAGER role"}
          >
            {unmaskRequested ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {unmaskRequested ? "Mask All Account Numbers" : "Unmask All Account Numbers (PAYROLL_MANAGER)"}
          </button>
        </div>

        <div className="space-y-2">
          {bankAccountsFetching && accounts.length === 0 ? (
            <div className="p-3 text-slate-500 text-center">Loading bank accounts…</div>
          ) : (
            accounts.map((account) => (
              <div key={account.id} className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center font-mono font-bold text-xs text-slate-900 dark:text-slate-200">
                    {account.bankName.slice(0, 3)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-200">{account.bankName}</span>
                      {account.isPrimary && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 font-mono">PRIMARY</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-slate-600 dark:text-slate-300 text-[11px]">{account.accountNo}</span>
                      <span className="text-slate-500">•</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{account.accountName}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right flex items-center gap-3">
                  <div>
                    <span className="font-mono text-sm font-bold text-blue-400">{account.splitPct}%</span>
                    {account.isOnHold && (
                      <p className="text-[10px] text-amber-400 flex items-center gap-1 mt-0.5">
                        <AlertTriangle className="w-3 h-3" /> 48h Hold until {formatDate(account.holdUntil)}
                      </p>
                    )}
                  </div>
                  {canManageBankAccounts && !account.isPrimary && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimaryAccount(account.id)}
                      disabled={patchBankAccount.isPending}
                      title="Set as primary payout account"
                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-50"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* New Position / Wage / Grade / Skill Change Modal */}
      {isChangeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitChange}
            className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4 text-xs shadow-2xl animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Update Pay Grade & Compensation
                </h3>
                <p className="text-[11px] text-slate-400">Effective-dated position, salary band, and bonus adjustment.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsChangeModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Effective Date</label>
                <input
                  type="date"
                  value={changeDate}
                  onChange={(e) => setChangeDate(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-slate-900 dark:text-slate-200 font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Change Reason</label>
                <select
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-slate-900 dark:text-slate-200 font-medium"
                >
                  <option value="PROMOTION">PROMOTION (Grade Upgrade)</option>
                  <option value="SKILL_UPGRADE">SKILL_UPGRADE (Skill Acquisition)</option>
                  <option value="ANNUAL_MERIT">ANNUAL_MERIT (Performance Merit)</option>
                  <option value="TRANSFER">TRANSFER (Department/Plant Transfer)</option>
                  <option value="WAGE_ADJUSTMENT">WAGE_ADJUSTMENT (Market Adjustment)</option>
                  <option value="RESTRUCTURE">RESTRUCTURE (Org Restructure)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Job Position</label>
                <select
                  value={selectedPositionId}
                  onChange={(e) => handlePositionSelect(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-slate-900 dark:text-slate-200"
                >
                  <option value="">-- Keep Current Position --</option>
                  {positionsList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Pay Grade Level</label>
                <select
                  value={selectedGradeId}
                  onChange={(e) => handleGradeSelect(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-slate-900 dark:text-slate-200"
                >
                  <option value="">-- Keep Current Grade --</option>
                  {gradesList.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} {g.other_name ? `(${g.other_name})` : ""} {g.point ? `• ${g.point} pts` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Skill Assignment (Optional)</label>
              <select
                value={selectedSkillId}
                onChange={(e) => handleSkillSelect(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-slate-900 dark:text-slate-200"
              >
                <option value="">-- Select Skill to Auto-populate Bonus --</option>
                {skillsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.default_skill_bonus ? `(+$${s.default_skill_bonus} Bonus)` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">Basic Monthly</label>
                <NumericInput
                  value={newWage}
                  onChange={(val) => setNewWage(val)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 font-mono text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">Position Bonus</label>
                <NumericInput
                  value={positionBonus}
                  onChange={(val) => setPositionBonus(val)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">Skill Bonus</label>
                <NumericInput
                  value={skillBonus}
                  onChange={(val) => setSkillBonus(val)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 font-mono text-xs"
                />
              </div>
            </div>

            {/* Total Calculated Banner */}
            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="font-bold text-slate-800 dark:text-slate-200">Total Guaranteed Base:</span>
              </div>
              <span className="font-mono font-extrabold text-sm text-blue-600 dark:text-blue-400">
                {formatCurrency((newWage || 0) + (positionBonus || 0) + (skillBonus || 0), activeCurrency)} / mo
              </span>
            </div>

            {changeFormError && <p className="text-rose-500 font-medium">{changeFormError}</p>}
            {createPositionChange.isError && (
              <p className="text-rose-500 font-medium">
                {createPositionChange.error instanceof Error
                  ? createPositionChange.error.message
                  : "Failed to submit change."}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsChangeModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  createPositionChange.isPending ||
                  (backdateDaysExceeded && !canBackdateFreely) ||
                  newWage > MAX_BASIC_WAGE
                }
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold flex items-center gap-1.5 shadow-sm"
              >
                {createPositionChange.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Apply Compensation Change
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Bank Account Modal */}
      {isBankModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitBankAccount}
            className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-md w-full p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Add Bank Account</h3>
              <button
                type="button"
                onClick={() => setIsBankModalOpen(false)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Account Holder Name</label>
              <input
                type="text"
                value={bankAccountHolder}
                onChange={(e) => setBankAccountHolder(e.target.value)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                required
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Bank Name</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                required
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Account Number</label>
              <input
                type="text"
                value={bankAccountNo}
                onChange={(e) => setBankAccountNo(e.target.value)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Payout Split % (0 - 100)</label>
              <NumericInput
                value={bankSplitPct}
                onChange={(val) => setBankSplitPct(val)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                required
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="isPrimaryAccount"
                checked={bankIsPrimary}
                onChange={(e) => setBankIsPrimary(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="isPrimaryAccount" className="text-slate-700 dark:text-slate-300 cursor-pointer">
                Set as Primary Payout Account
              </label>
            </div>

            {bankFormError && <p className="text-rose-400">{bankFormError}</p>}
            {createBankAccount.isError && (
              <p className="text-rose-400">
                {createBankAccount.error instanceof Error ? createBankAccount.error.message : "Failed to add bank account."}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsBankModalOpen(false)}
                className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createBankAccount.isPending}
                className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5"
              >
                {createBankAccount.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Add Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
