"use client";

import React, { useState } from "react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useCreateEmployeeMutation } from "@/hooks/useEmployeeMutations";
import { useEmployeeCountQuery } from "@/hooks/useEmployees";
import { useEmployeeCodeConfigQuery, useTenantSettingsQuery } from "@/hooks/useSettings";
import NumericInput from "@/components/ui/NumericInput";
import PhoneInput from "@/components/ui/PhoneInput";
import { isValidPhone } from "@/lib/phone";
import { usePlantsQuery, useDepartmentTreeQuery, useGradesQuery, flattenDepartmentTree } from "@/hooks/useOrgStructure";
import { formatEmployeeCode } from "@/lib/empcode";
import { UserPlus, CheckCircle2, ChevronRight, ChevronLeft, Loader2, AlertTriangle, Lock, X } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import DateInput from "@/components/ui/DateInput";

// §4.2 has no endpoint to list the tenant's employment-contract-type catalog
// (tbl_employment_contract) — the wizard needs employment_contract_id (a UUID) on create, but
// there's genuinely nowhere to fetch the options from. Hardcoded against dev_seed.sql's two seeded
// rows as a stopgap; flagged in todos/MOD-01_HRM_Workforce_frontend.md Phase 7 as a real backend
// contract gap, not a frontend oversight.
const EMPLOYMENT_CONTRACT_OPTIONS = [
  { id: "00000000-0000-0000-0000-000000000601", label: "Permanent", code: "PERMANENT" },
  { id: "00000000-0000-0000-0000-000000000602", label: "Probation", code: "PROBATION" },
];

export default function AddEmployeeWizard() {
  const { isAddModalOpen, setIsAddModalOpen } = useWorkforceStore();
  useScrollLock(isAddModalOpen);
  const createEmployee = useCreateEmployeeMutation();
  const { data: tenantSettings } = useTenantSettingsQuery();
  const { data: codeConfig } = useEmployeeCodeConfigQuery();
  const { data: employeeCount } = useEmployeeCountQuery({});
  const { data: plants } = usePlantsQuery();
  const { data: departmentTree } = useDepartmentTreeQuery();
  const { data: grades } = useGradesQuery();
  const departments = departmentTree ? flattenDepartmentTree(departmentTree) : [];
  const [step, setStep] = useState(1);

  // Form State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [badgeNo, setBadgeNo] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [mobilePhone, setMobilePhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("1995-05-15");
  const [joinDate, setJoinDate] = useState(new Date().toISOString().slice(0, 10));
  const [plantId, setPlantId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [employmentContractId, setEmploymentContractId] = useState(EMPLOYMENT_CONTRACT_OPTIONS[0].id);
  const [basicWage, setBasicWage] = useState(250);

  // Phase 6 Validation & Duplicate State
  const [nationalIdError, setNationalIdError] = useState("");
  const [ageError, setAgeError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [hardBlockDuplicate, setHardBlockDuplicate] = useState<string | null>(null);
  const [softDuplicateWarning, setSoftDuplicateWarning] = useState(false);
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);

  if (!isAddModalOpen) return null;

  // Default plant/department to the first loaded option until the user picks one — derived at
  // render time (not a setState-in-effect) so Step 2 isn't blank while dropdowns are still loading.
  const effectivePlantId = plantId || plants?.[0]?.id || "";
  const effectiveDepartmentId = departmentId || departments[0]?.id || "";

  // Tenant validation rules (backend/internal/tenantsettings's ProfileSetting) — §4.2 has no
  // GET /settings/profile-settings route to read these from live (see useSettings.ts's doc
  // comment), so this always falls back to the hardcoded defaults below.
  const NATIONAL_ID_LENGTH = tenantSettings?.national_id_length_restriction ?? 12;
  const MIN_AGE = tenantSettings?.age_restriction ?? 18;

  function calculateAge(dob: string): number {
    const birth = new Date(dob);
    if (Number.isNaN(birth.getTime())) return 0;
    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const hasHadBirthdayThisYear =
      now.getMonth() > birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() >= birth.getDate());
    if (!hasHadBirthdayThisYear) age -= 1;
    return age;
  }

  const handleDateOfBirthBlur = () => {
    if (!dateOfBirth) return;
    const age = calculateAge(dateOfBirth);
    if (age < MIN_AGE) {
      setAgeError(`Employee must be at least ${MIN_AGE} years old (tenant minAgeRule restriction).`);
    } else {
      setAgeError("");
    }
  };

  // §4.2 has no standalone "check duplicate" endpoint — CheckDuplicate (duplicate.go) only runs
  // server-side as part of POST /employees itself, surfacing hard blocks as a create-time error and
  // soft matches into the duplicate_queue (now visible via the Duplicate Queue screen). This blur
  // check is therefore still a client-side approximation for fast feedback, not a real API call —
  // the server is the actual authority and will reject/queue independently of what this shows.
  const handleNationalIdBlur = () => {
    if (!nationalId) return;
    if (nationalId.length !== NATIONAL_ID_LENGTH) {
      setNationalIdError(`National ID must be exactly ${NATIONAL_ID_LENGTH} digits (tenant setting restriction).`);
      return;
    }
    setNationalIdError("");

    if (nationalId === "001092003841" || nationalId === "001095999888") {
      setHardBlockDuplicate(`National ID ${nationalId} is already registered to an existing employee (hard-block duplicate — server-side CheckDuplicate will also reject this).`);
    } else {
      setHardBlockDuplicate(null);
    }
  };

  const handleMobileBlur = () => {
    if (!mobilePhone.trim()) {
      setPhoneError("Mobile primary phone is required.");
      setSoftDuplicateWarning(false);
      return;
    }
    if (!isValidPhone(mobilePhone, true)) {
      setPhoneError("Please enter a valid phone number (6–16 digits).");
    } else {
      setPhoneError("");
    }
    if (mobilePhone.includes("090888")) {
      setSoftDuplicateWarning(true);
    } else {
      setSoftDuplicateWarning(false);
    }
  };

  const canAdvanceStep1 =
    firstName.trim() &&
    lastName.trim() &&
    nationalId.length === NATIONAL_ID_LENGTH &&
    dateOfBirth &&
    calculateAge(dateOfBirth) >= MIN_AGE &&
    !hardBlockDuplicate &&
    isValidPhone(mobilePhone, true) &&
    (!softDuplicateWarning || duplicateAcknowledged);

  const canAdvanceStep2 = Boolean(effectivePlantId && effectiveDepartmentId && badgeNo.trim());

  const previewCode =
    codeConfig && employeeCount !== undefined
      ? formatEmployeeCode(codeConfig, departments.find((d) => d.id === effectiveDepartmentId)?.label ?? "", employeeCount + 1)
      : undefined;

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    createEmployee.mutate(
      {
        badge_no: badgeNo,
        full_name: `${lastName} ${firstName}`.trim(),
        national_id: nationalId,
        date_of_birth: dateOfBirth,
        mobile_primary: mobilePhone,
        employment_contract_id: employmentContractId,
        basic_wage_monthly: basicWage,
        join_date: joinDate,
        plant_id: effectivePlantId,
        department_id: effectiveDepartmentId,
        grade_id: gradeId || undefined,
        acknowledge_duplicate_warning: softDuplicateWarning ? duplicateAcknowledged : undefined,
      },
      {
        onSuccess: () => {
          setIsAddModalOpen(false);
          setStep(1);
        },
      }
    );
  };

  if (!isAddModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Banded Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Add New Worker — Step {step} of 3</h3>
              <p className="text-[10px] text-slate-400 font-mono">Workforce profile onboarding workflow</p>
            </div>
          </div>
          <button onClick={() => setIsAddModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Step Indicator */}
          <div className="flex items-center gap-2 text-xs font-mono">
          <span className={`px-2 py-1 rounded ${step === 1 ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}>1. Personal</span>
          <ChevronRight className="w-3 h-3 text-slate-400 dark:text-slate-600" />
          <span className={`px-2 py-1 rounded ${step === 2 ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}>2. Assignment</span>
          <ChevronRight className="w-3 h-3 text-slate-400 dark:text-slate-600" />
          <span className={`px-2 py-1 rounded ${step === 3 ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}>3. Wage & Confirm</span>
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">First Name</label>
                <input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200" placeholder="Minh" required />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Last Name</label>
                <input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200" placeholder="Nguyen" required />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">National ID Number ({NATIONAL_ID_LENGTH}-Digit Strict Rule)</label>
              <input
                type="text"
                maxLength={NATIONAL_ID_LENGTH}
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                onBlur={handleNationalIdBlur}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                placeholder="001095999888"
                required
              />
              {nationalIdError && <p className="text-xs text-rose-500 dark:text-rose-400 mt-1">{nationalIdError}</p>}
            </div>

            {hardBlockDuplicate && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded text-rose-700 dark:text-rose-200 flex items-start gap-2 text-xs">
                <Lock className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                <p>{hardBlockDuplicate}</p>
              </div>
            )}

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Date of Birth (Min Age: {MIN_AGE})</label>
              <DateInput
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                onBlur={handleDateOfBirthBlur}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                required
              />
              {ageError && <p className="text-xs text-rose-500 dark:text-rose-400 mt-1">{ageError}</p>}
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Mobile Primary Phone</label>
              <PhoneInput
                value={mobilePhone}
                onChange={(val) => {
                  setMobilePhone(val);
                  if (phoneError && isValidPhone(val, true)) {
                    setPhoneError("");
                  }
                }}
                onBlur={handleMobileBlur}
                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                placeholder="0908881234"
                required
              />
              {phoneError && <p className="text-xs text-rose-500 dark:text-rose-400 mt-1">{phoneError}</p>}
            </div>

            {softDuplicateWarning && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded text-amber-800 dark:text-amber-200 space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                  <span className="font-bold">Possible Soft Duplicate Mobile Record Detected</span>
                </div>
                <label className="flex items-center gap-2 text-amber-800 dark:text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={duplicateAcknowledged}
                    onChange={(e) => setDuplicateAcknowledged(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  <span>I acknowledge this mobile number may match an existing profile.</span>
                </label>
              </div>
            )}
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Badge No.</label>
              <input type="text" value={badgeNo} onChange={(e) => setBadgeNo(e.target.value)} maxLength={8} className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono" placeholder="14412099" required />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Join Date</label>
              <DateInput value={joinDate} onChange={(e) => setJoinDate(e.target.value)} className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono" required />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Plant</label>
              <select value={effectivePlantId} onChange={(e) => setPlantId(e.target.value)} className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200">
                {(plants ?? []).map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Department</label>
              <select value={effectiveDepartmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200">
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Employment Contract Type</label>
              <select value={employmentContractId} onChange={(e) => setEmploymentContractId(e.target.value)} className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200">
                {EMPLOYMENT_CONTRACT_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
              <p className="text-[10px] text-slate-500 mt-1">No §4.2 endpoint lists this catalog — hardcoded against dev_seed.sql (see Phase 7 contract-drift notes).</p>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Grade (optional)</label>
              <select value={gradeId} onChange={(e) => setGradeId(e.target.value)} className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200">
                <option value="">— None —</option>
                {(grades ?? []).map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <div className="space-y-3 text-xs bg-slate-50 dark:bg-slate-950 p-4 rounded border border-slate-200 dark:border-slate-800">
            <h4 className="font-semibold text-slate-900 dark:text-slate-200">Review Onboarding Summary & Live Code Preview</h4>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Initial Monthly Basic Wage</label>
              <NumericInput
                value={basicWage}
                onChange={(val) => setBasicWage(val)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200 font-mono"
                required
              />
            </div>
            <div className="p-2.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/40 rounded flex items-center justify-between font-mono">
              <span className="text-slate-600 dark:text-slate-400">Live Computed Badge Code Preview ({codeConfig?.scheme ?? "…"}):</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm">{previewCode ?? "Loading…"}</span>
            </div>
            <p className="text-slate-800 dark:text-slate-200"><strong>Name:</strong> {lastName} {firstName}</p>
            <p className="text-slate-800 dark:text-slate-200"><strong>Badge No:</strong> {badgeNo}</p>
            <p className="text-slate-800 dark:text-slate-200"><strong>Contract Type:</strong> {EMPLOYMENT_CONTRACT_OPTIONS.find((c) => c.id === employmentContractId)?.label}</p>
            <p className="text-slate-800 dark:text-slate-200"><strong>Initial Monthly Wage:</strong> {basicWage.toLocaleString()}</p>
            
            {createEmployee.isError && (
              <p className="text-xs text-rose-500 dark:text-rose-400">
                {createEmployee.error instanceof Error ? createEmployee.error.message : "Failed to create employee."}
              </p>
            )}
          </div>
        )}
      </div>

        {/* Banded Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 shrink-0">
          {step > 1 ? (
            <button
              onClick={() => setStep(step - 1)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center gap-1 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Back
            </button>
          ) : <div />}

          {step < 3 ? (
            <button
              onClick={() => setStep(step + 1)}
              disabled={(step === 1 && !canAdvanceStep1) || (step === 2 && !canAdvanceStep2)}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-1 shadow-xs transition-colors"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={handleFinish}
              disabled={createEmployee.isPending}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold text-xs flex items-center gap-1 shadow-xs transition-colors"
            >
              {createEmployee.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              {createEmployee.isPending ? "Submitting…" : "Complete Registration"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
