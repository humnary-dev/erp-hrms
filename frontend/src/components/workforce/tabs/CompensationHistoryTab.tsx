"use client";

import React, { useState } from "react";
import { Employee } from "@/types/workforce";
import { formatDate, formatCurrency } from "@/lib/utils";
import { Landmark, AlertTriangle, History, Eye, EyeOff, Lock, CheckCircle2, Plus, Loader2, Star } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { useTenantSettingsQuery } from "@/hooks/useSettings";
import { useCreateBankAccountMutation, useCreatePositionChangeMutation, usePatchBankAccountMutation } from "@/hooks/useEmployeeMutations";
import { useEmployeeBankAccountsQuery, useEmployeePositionsQuery } from "@/hooks/useEmployeeSubResources";

import { fetchPositions, fetchGrades, PositionDTO, GradeDTO } from "@/lib/api/masterData";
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

  // Master Data list for position/grade dropdowns
  const [positionsList, setPositionsList] = useState<PositionDTO[]>([]);
  const [gradesList, setGradesList] = useState<GradeDTO[]>([]);

  // The real API's unmask (`GET /employees/:id/bank-accounts?unmask=true`) is all-or-nothing per
  // request, not per-account like the old mock's per-row toggle — adapted to a single "Unmask All"
  // control rather than inventing a per-account unmask the backend doesn't support.
  const [unmaskRequested, setUnmaskRequested] = useState(false);
  const [unmaskError, setUnmaskError] = useState<string | null>(null);
  const { data: bankAccounts, isFetching: bankAccountsFetching, isError: bankAccountsError, error: bankAccountsErrorObj } = useEmployeeBankAccountsQuery(
    employee.id,
    unmaskRequested
  );

  const [isChangeModalOpen, setIsChangeModalOpen] = useState(false);
  const [changeDate, setChangeDate] = useState(new Date().toISOString().slice(0, 10));
  const [changeReason, setChangeReason] = useState("");
  const [newWage, setNewWage] = useState(employee.basicWageMonthly);
  const [selectedPositionId, setSelectedPositionId] = useState(employee.position?.id || "");
  const [selectedGradeId, setSelectedGradeId] = useState(employee.gradeId || "");
  const [selectedShiftId, setSelectedShiftId] = useState(employee.shiftId || "");
  const [selectedReportsToId, setSelectedReportsToId] = useState(employee.reportsToId || "");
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
    }
  }, [isChangeModalOpen]);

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

    // A wage-only change keeps the employee's current plant/department/line/shift/grade — the real
    // endpoint requires plant_id + department_id on every position-history row (it's the full
    // effective-dated position record, not a wage-only delta), so they ride along unchanged here.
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
          shift_id: selectedShiftId || undefined,
          reports_to_id: selectedReportsToId || undefined,
          basic_wage_monthly: newWage,
          change_reason: changeReason,
        },
      },
      {
        onSuccess: () => {
          setIsChangeModalOpen(false);
          setChangeReason("");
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

  return (
    <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300">
      {/* Wage Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-1">
          <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Monthly Basic Wage</p>
          <p className="text-xl font-bold font-mono text-blue-400">{formatCurrency(employee.basicWageMonthly, activeCurrency)}</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">Effective from last grade promotion</p>
          {isWageCeilingExceeded && (
            <p className="text-[10px] text-rose-400 flex items-center gap-1 font-mono">
              <AlertTriangle className="w-3 h-3" /> Exceeds tenant max basic wage monthly limit ({formatCurrency(MAX_BASIC_WAGE, activeCurrency)})
            </p>
          )}
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-1">
          <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Overtime Basic Wage Monthly</p>
          <p className="text-xl font-bold font-mono text-slate-900 dark:text-slate-200">
            {formatCurrency(employee.overtimeBasicWageMonthly > 0 ? employee.overtimeBasicWageMonthly : employee.basicWageMonthly, activeCurrency)}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Calculated rate: <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{formatCurrency((employee.overtimeBasicWageMonthly > 0 ? employee.overtimeBasicWageMonthly : employee.basicWageMonthly) / 130, activeCurrency)} / hr</span> (130 hrs base)
          </p>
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
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${!canUnmask ? "opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800 text-slate-500" : unmaskRequested ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}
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

      {/* Position & Compensation Timeline & Backdating Gate */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Effective-Dated Change Timeline (Max 90-day Backdate Rule)</span>
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono text-slate-500">effectivedating.go</span>
            <button
              type="button"
              onClick={() => {
                setChangeDate(new Date().toISOString().slice(0, 10));
                setNewWage(employee.basicWageMonthly);
                setChangeFormError("");
                setIsChangeModalOpen(true);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-semibold transition-colors"
            >
              <Plus className="w-3 h-3" /> New Position/Wage Change
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {(positionHistory ?? []).map((pos) => (
            <div key={pos.id} className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-200">{pos.changeReason}</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{pos.grade}</span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">{pos.plantName} · {pos.deptName} · {pos.lineName}</p>
              </div>
              <div className="text-right">
                <p className="font-mono font-semibold text-blue-400">{formatCurrency(pos.basicWageMonthly, pos.currency || "USD")}</p>
                <p className="text-[10px] text-slate-500">{formatDate(pos.effectiveDate)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* New Position/Wage Change Modal */}
      {isChangeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSubmitChange} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-md w-full p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">New Position / Wage Change</h3>
              <button type="button" onClick={() => setIsChangeModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">✕</button>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Change Date (effective_date)</label>
              <input
                type="date"
                value={changeDate}
                onChange={(e) => setChangeDate(e.target.value)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                required
              />
              {backdateDaysExceeded && !canBackdateFreely && (
                <p className="text-[10px] text-rose-400 mt-1 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> More than {MAX_BACKDATE_DAYS} days in the past — requires SYSTEM_ADMIN.
                </p>
              )}
              {backdateDaysExceeded && canBackdateFreely && (
                <p className="text-[10px] text-amber-400 mt-1">Backdate override permitted (SYSTEM_ADMIN).</p>
              )}
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Job Position (position_id)</label>
              <select
                value={selectedPositionId}
                onChange={(e) => setSelectedPositionId(e.target.value)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
              >
                <option value="">-- Unchanged / Current Position --</option>
                {positionsList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Pay Grade (grade_id)</label>
              <select
                value={selectedGradeId}
                onChange={(e) => setSelectedGradeId(e.target.value)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
              >
                <option value="">-- Unchanged / Current Grade --</option>
                {gradesList.map((g) => (
                  // MT-03: lookup fields show name only — other_name (Khmer/Chinese) moves to title tooltip
                  <option key={g.id} value={g.id} title={g.other_name}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">New Basic Wage Monthly ({activeCurrency})</label>
              <NumericInput
                value={newWage}
                onChange={(val) => setNewWage(val)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                required
              />
              <p className="text-[10px] text-slate-500 mt-1">Tenant max: {formatCurrency(MAX_BASIC_WAGE, activeCurrency)}</p>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Change Reason</label>
              <input
                type="text"
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                placeholder="e.g. Annual Grade Promotion"
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                required
              />
            </div>

            {changeFormError && <p className="text-rose-400">{changeFormError}</p>}
            {createPositionChange.isError && (
              <p className="text-rose-400">
                {createPositionChange.error instanceof Error ? createPositionChange.error.message : "Failed to submit change."}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setIsChangeModalOpen(false)} className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Cancel
              </button>
              <button
                type="submit"
                disabled={createPositionChange.isPending || (backdateDaysExceeded && !canBackdateFreely) || newWage > MAX_BASIC_WAGE}
                className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5"
              >
                {createPositionChange.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Submit Change
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Bank Account Modal */}
      {isBankModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSubmitBankAccount} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg max-w-md w-full p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Add Bank Account</h3>
              <button type="button" onClick={() => setIsBankModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">✕</button>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Account Holder (account_holder)</label>
              <input
                type="text"
                value={bankAccountHolder}
                onChange={(e) => setBankAccountHolder(e.target.value)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                required
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Bank Name (bank_name)</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200"
                required
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Account Number (account_no)</label>
              <input
                type="text"
                value={bankAccountNo}
                onChange={(e) => setBankAccountNo(e.target.value)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Payout Split % (split_pct)</label>
              <NumericInput
                value={bankSplitPct}
                onChange={(val) => setBankSplitPct(val)}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                required
              />
              <p className="text-[10px] text-slate-500 mt-1">Current total across other accounts: {totalSplitPct}%</p>
            </div>

            <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={bankIsPrimary} onChange={(e) => setBankIsPrimary(e.target.checked)} className="rounded" />
              Set as primary payout account
            </label>

            {bankFormError && <p className="text-rose-400">{bankFormError}</p>}
            {createBankAccount.isError && (
              <p className="text-rose-400">
                {createBankAccount.error instanceof Error ? createBankAccount.error.message : "Failed to add bank account."}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setIsBankModalOpen(false)} className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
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
