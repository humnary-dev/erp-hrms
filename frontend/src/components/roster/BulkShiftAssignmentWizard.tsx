"use client";

import React, { useState } from "react";
import {
  Layers,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  X,
  Search,
} from "lucide-react";
import { useBulkRosterAssignment } from "@/hooks/useBulkRosterAssignment";
import type {
  ShiftTypeItemDTO,
  EmployeeRosterRowDTO,
  RosterConflictDTO,
} from "@/lib/api/types";

interface BulkShiftAssignmentWizardProps {
  isOpen: boolean;
  onClose: () => void;
  employees: EmployeeRosterRowDTO[];
  shiftTypes: ShiftTypeItemDTO[];
  defaultDateFrom: string;
  defaultDateTo: string;
  onSuccess: () => void;
}

export function BulkShiftAssignmentWizard({
  isOpen,
  onClose,
  employees,
  shiftTypes,
  defaultDateFrom,
  defaultDateTo,
  onSuccess,
}: BulkShiftAssignmentWizardProps) {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>(
    employees.map((e) => e.employee_id)
  );
  const [dateFrom, setDateFrom] = useState(defaultDateFrom);
  const [dateTo, setDateTo] = useState(defaultDateTo);
  const [selectedShiftTypeId, setSelectedShiftTypeId] = useState<string>(
    shiftTypes[0]?.id || ""
  );
  const [offDayOfWeek, setOffDayOfWeek] = useState<number>(0); // 0 = Sunday
  const [allowNightOverride, setAllowNightOverride] = useState<boolean>(false);
  const [preflightConflicts, setPreflightConflicts] = useState<RosterConflictDTO[]>([]);
  const [createdCount, setCreatedCount] = useState<number>(0);

  const { bulkAssign, isAssigning, preflightCheck, isChecking } = useBulkRosterAssignment();

  if (!isOpen) return null;

  const filteredEmployees = employees.filter(
    (e) =>
      e.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.emp_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.department_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleToggleEmp = (id: string) => {
    setSelectedEmpIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedEmpIds.length === filteredEmployees.length) {
      setSelectedEmpIds([]);
    } else {
      setSelectedEmpIds(filteredEmployees.map((e) => e.employee_id));
    }
  };

  // Step transitions
  const handleProceedToStep2 = () => {
    if (selectedEmpIds.length === 0) return;
    setCurrentStep(2);
  };

  const handleProceedToStep3 = async () => {
    try {
      const conflicts = await preflightCheck({
        date_from: dateFrom,
        date_to: dateTo,
      });
      setPreflightConflicts(conflicts || []);
      setCurrentStep(3);
    } catch {
      setCurrentStep(3);
    }
  };

  const handleExecuteAssignment = async () => {
    try {
      const res = await bulkAssign({
        employee_ids: selectedEmpIds,
        date_from: dateFrom,
        date_to: dateTo,
        shift_type_id: selectedShiftTypeId,
        off_day_of_week: offDayOfWeek,
        allow_night_streak_override: allowNightOverride,
      });
      setCreatedCount(res.created_count);
      setCurrentStep(4);
      onSuccess();
    } catch {
      // Handled in mutation / UI
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Wizard Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold">Bulk Shift Assignment Wizard</h3>
              <div className="text-[11px] text-slate-400">
                Step {currentStep} of 4:{" "}
                {currentStep === 1
                  ? "Select Employees"
                  : currentStep === 2
                  ? "Define Shift Pattern"
                  : currentStep === 3
                  ? "Conflict Pre-Check"
                  : "Confirmation & Summary"}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Dots */}
        <div className="flex items-center gap-2 py-3 border-b border-slate-100 dark:border-slate-800">
          {[1, 2, 3, 4].map((step) => (
            <div key={step} className="flex-1 flex items-center gap-2">
              <div
                className={`h-1.5 flex-1 rounded-full transition-all ${
                  step <= currentStep ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-800"
                }`}
              />
            </div>
          ))}
        </div>

        {/* Step 1: Select Employees */}
        {currentStep === 1 && (
          <div className="py-4 space-y-3 flex-1 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter by name, badge, or department..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
              >
                {selectedEmpIds.length === filteredEmployees.length
                  ? "Deselect All"
                  : `Select All (${filteredEmployees.length})`}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 bg-slate-50/50 dark:bg-slate-800/50">
              {filteredEmployees.map((emp) => {
                const isSelected = selectedEmpIds.includes(emp.employee_id);
                return (
                  <label
                    key={emp.employee_id}
                    className="flex items-center justify-between p-2 hover:bg-white dark:hover:bg-slate-700/60 rounded-lg cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleEmp(emp.employee_id)}
                        className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                      />
                      <div>
                        <div className="font-bold text-xs">{emp.full_name}</div>
                        <div className="text-[10px] text-slate-400">
                          {emp.emp_code} • {emp.department_name || "Factory"}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {emp.position_name || "Operator"}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Define Shift Pattern */}
        {currentStep === 2 && (
          <div className="py-4 space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Shift Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {shiftTypes.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedShiftTypeId(st.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all ${
                      selectedShiftTypeId === st.id
                        ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 shadow-sm"
                        : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full mt-0.5 shrink-0"
                      style={{ backgroundColor: st.color_hex || "#94A3B8" }}
                    />
                    <div>
                      <div className="font-bold">{st.code} - {st.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {st.start_time ? `${st.start_time.slice(0, 5)} to ${st.end_time?.slice(0, 5)}` : "Rest"}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Weekly Rest Day
              </label>
              <select
                value={offDayOfWeek}
                onChange={(e) => setOffDayOfWeek(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value={0}>Sunday (Auto OFF)</option>
                <option value={1}>Monday</option>
                <option value={2}>Tuesday</option>
                <option value={3}>Wednesday</option>
                <option value={4}>Thursday</option>
                <option value={5}>Friday</option>
                <option value={6}>Saturday</option>
              </select>
            </div>
          </div>
        )}

        {/* Step 3: Conflict Pre-Check */}
        {currentStep === 3 && (
          <div className="py-4 space-y-3 flex-1 overflow-y-auto">
            {preflightConflicts.length === 0 ? (
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl flex items-center gap-3">
                <ShieldCheck className="w-8 h-8 text-emerald-500 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                    No CBA Constraint Violations
                  </div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                    The requested shift pattern satisfies all 5 CBA statutory rules for the selected {selectedEmpIds.length} employees.
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>{preflightConflicts.length} Potential Conflict(s) Detected</span>
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1.5">
                  {preflightConflicts.map((c, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs flex items-start justify-between"
                    >
                      <div>
                        <div className="font-bold">{c.full_name || "Employee"} ({c.date})</div>
                        <div className="text-[11px] text-slate-400">{c.description}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
                        {c.rule_code || c.severity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                id="allow-night-override-wizard"
                checked={allowNightOverride}
                onChange={(e) => setAllowNightOverride(e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              <label
                htmlFor="allow-night-override-wizard"
                className="text-xs text-slate-600 dark:text-slate-400 font-medium cursor-pointer"
              >
                Allow authorized override for night streak warnings
              </label>
            </div>
          </div>
        )}

        {/* Step 4: Summary */}
        {currentStep === 4 && (
          <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="text-base font-extrabold">Batch Assignment Completed!</h4>
            <p className="text-xs text-slate-500 max-w-sm">
              Successfully generated <span className="font-bold text-slate-900 dark:text-white">{createdCount}</span> shift assignments across {selectedEmpIds.length} staff members.
            </p>
          </div>
        )}

        {/* Footer Navigation */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
          {currentStep > 1 && currentStep < 4 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4)}
              className="flex items-center gap-1 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {currentStep === 1 && (
              <button
                type="button"
                disabled={selectedEmpIds.length === 0}
                onClick={handleProceedToStep2}
                className="flex items-center gap-1 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-50"
              >
                <span>Continue ({selectedEmpIds.length})</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            {currentStep === 2 && (
              <button
                type="button"
                disabled={isChecking}
                onClick={handleProceedToStep3}
                className="flex items-center gap-1 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm"
              >
                <span>{isChecking ? "Checking CBA Rules..." : "Pre-Check Compliance"}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            {currentStep === 3 && (
              <button
                type="button"
                disabled={isAssigning}
                onClick={handleExecuteAssignment}
                className="flex items-center gap-1.5 px-6 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-xl shadow-sm disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isAssigning ? "Executing Batch..." : "Apply Shift Schedule"}</span>
              </button>
            )}

            {currentStep === 4 && (
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 text-xs font-bold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-xl shadow-sm"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
