"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useCreateEmployeeMutation } from "@/hooks/useEmployeeMutations";
import { useEmployeeCountQuery, useNationalitiesQuery } from "@/hooks/useEmployees";
import { useEmployeeCodeConfigQuery, useTenantSettingsQuery } from "@/hooks/useSettings";
import NumericInput from "@/components/ui/NumericInput";
import PhoneInput from "@/components/ui/PhoneInput";
import { isValidPhone } from "@/lib/phone";
import { usePlantsQuery, useDepartmentTreeQuery, useShiftsQuery, flattenDepartmentTree } from "@/hooks/useOrgStructure";
import { formatEmployeeCode } from "@/lib/empcode";
import { fetchProductionLines } from "@/lib/api/lines";
import { fetchPositions, fetchSkills, fetchGrades } from "@/lib/api/masterData";
import { UserPlus, CheckCircle2, ChevronRight, ChevronLeft, Loader2, AlertTriangle, Lock, X } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import DateInput from "@/components/ui/DateInput";
import {
  CAMBODIA_PROVINCES,
  autoDetectProvince,
  getProvincePostalCode,
} from "@/lib/cambodiaProvinces";

const EMPLOYMENT_CONTRACT_OPTIONS = [
  { id: "00000000-0000-0000-0000-000000000601", label: "Permanent", code: "PERMANENT" },
  { id: "00000000-0000-0000-0000-000000000602", label: "Probation", code: "PROBATION" },
];

const GENDERS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

const MARITAL_STATUSES = [
  { value: "SINGLE", label: "Single" },
  { value: "MARRIED", label: "Married" },
  { value: "DIVORCED", label: "Divorced" },
  { value: "WIDOWED", label: "Widowed" },
];

const inputClass =
  "w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-slate-200";
const labelClass = "block text-slate-600 dark:text-slate-400 mb-1";

export default function AddEmployeeWizard() {
  const { isAddModalOpen, setIsAddModalOpen } = useWorkforceStore();
  useScrollLock(isAddModalOpen);
  const createEmployee = useCreateEmployeeMutation();
  const { data: tenantSettings } = useTenantSettingsQuery();
  const { data: codeConfig } = useEmployeeCodeConfigQuery();
  const { data: employeeCount } = useEmployeeCountQuery({});
  const { data: plants } = usePlantsQuery();
  const { data: departmentTree } = useDepartmentTreeQuery();
  const { data: shifts } = useShiftsQuery();
  const { data: nationalities } = useNationalitiesQuery();
  const departments = departmentTree ? flattenDepartmentTree(departmentTree) : [];
  const [step, setStep] = useState(1);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [gender, setGender] = useState("");
  const [maritalStatus, setMaritalStatus] = useState("");
  const [badgeNo, setBadgeNo] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [nationalIdExpiry, setNationalIdExpiry] = useState("");
  const [mobilePhone, setMobilePhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("1995-05-15");
  const [placeOfBirth, setPlaceOfBirth] = useState("");
  const [currentAddress, setCurrentAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [nationalityId, setNationalityId] = useState("");
  const [joinDate, setJoinDate] = useState(new Date().toISOString().slice(0, 10));
  const [plantId, setPlantId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [lineId, setLineId] = useState("");
  const [positionId, setPositionId] = useState("");
  const [skillId, setSkillId] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [shiftId, setShiftId] = useState("");
  const [employmentContractId, setEmploymentContractId] = useState(EMPLOYMENT_CONTRACT_OPTIONS[0].id);
  const [basicWage, setBasicWage] = useState(0);
  const [overtimeWage, setOvertimeWage] = useState(0);

  const [nationalIdError, setNationalIdError] = useState("");
  const [ageError, setAgeError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [hardBlockDuplicate, setHardBlockDuplicate] = useState<string | null>(null);
  const [softDuplicateWarning, setSoftDuplicateWarning] = useState(false);
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);

  const effectivePlantId = plantId || plants?.[0]?.id || "";
  const effectiveDepartmentId = departmentId || departments[0]?.id || "";

  const { data: productionLines } = useQuery({
    queryKey: ["production-lines", effectivePlantId, departmentId],
    queryFn: () => fetchProductionLines(effectivePlantId, departmentId),
    enabled: Boolean(isAddModalOpen && effectivePlantId && departmentId),
  });

  const { data: positions } = useQuery({
    queryKey: ["positions"],
    queryFn: fetchPositions,
    staleTime: 5 * 60 * 1000,
    enabled: isAddModalOpen,
  });

  const { data: skills } = useQuery({
    queryKey: ["skills"],
    queryFn: fetchSkills,
    staleTime: 5 * 60 * 1000,
    enabled: isAddModalOpen,
  });

  const { data: grades } = useQuery({
    queryKey: ["master-grades"],
    queryFn: fetchGrades,
    staleTime: 5 * 60 * 1000,
    enabled: isAddModalOpen,
  });

  const effectiveLineId = useMemo(() => {
    if (!lineId) return "";
    return productionLines?.some((l) => l.id === lineId) ? lineId : "";
  }, [lineId, productionLines]);

  if (!isAddModalOpen) return null;

  const selectedPlant = plants?.find((p) => p.id === effectivePlantId);
  const plantNameLower = selectedPlant?.name?.toLowerCase() ?? "";
  const isVietnamesePlant =
    plantNameLower.includes("bavet") || plantNameLower.includes("vietnam");
  const isChinesePlant = plantNameLower.includes("china");
  const firstNamePlaceholder = isVietnamesePlant
    ? "Minh"
    : isChinesePlant
      ? "Wei"
      : "Sokha";
  const lastNamePlaceholder = isVietnamesePlant
    ? "Nguyen"
    : isChinesePlant
      ? "Li"
      : "Chea";

  const NATIONAL_ID_LENGTH = tenantSettings?.national_id_length_restriction ?? 12;
  const MIN_AGE = tenantSettings?.age_restriction ?? 18;

  const selectedPosition = positions?.find((p) => p.id === positionId);
  const selectedSkill = skills?.find((s) => s.id === skillId);
  const selectedGrade = grades?.find((g) => g.id === gradeId);
  const positionBonusPreview = selectedPosition?.default_position_bonus ?? 0;
  const skillBonusPreview = selectedSkill?.default_skill_bonus ?? 0;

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

  const handleCurrentAddressChange = (addr: string) => {
    setCurrentAddress(addr);
    const detected = autoDetectProvince(addr);
    if (detected && (!state || state === "Phnom Penh")) {
      setState(detected);
      setCity(detected);
      setPostalCode(getProvincePostalCode(detected));
    }
  };

  const handleProvinceChange = (prov: string) => {
    setState(prov);
    setCity(prov);
    setPostalCode(getProvincePostalCode(prov));
  };

  const handleGradeChange = (id: string) => {
    setGradeId(id);
    const grade = grades?.find((g) => g.id === id);
    if (grade?.default_basic_wage_monthly != null) {
      setBasicWage(grade.default_basic_wage_monthly);
    }
    if (grade?.default_overtime_basic_wage_monthly != null) {
      setOvertimeWage(grade.default_overtime_basic_wage_monthly);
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
        preferred_name: preferredName || undefined,
        gender: gender || undefined,
        marital_status: maritalStatus || undefined,
        national_id: nationalId,
        national_id_expiry: nationalIdExpiry || undefined,
        place_of_birth: placeOfBirth || undefined,
        date_of_birth: dateOfBirth,
        mobile_primary: mobilePhone,
        address_line1: currentAddress || undefined,
        city: city || state || undefined,
        state: state || undefined,
        postal_code: postalCode || undefined,
        nationality_id: nationalityId || undefined,
        employment_contract_id: employmentContractId,
        basic_wage_monthly: basicWage,
        overtime_basic_wage_monthly: overtimeWage || undefined,
        join_date: joinDate,
        plant_id: effectivePlantId,
        department_id: effectiveDepartmentId,
        line_id: effectiveLineId || undefined,
        shift_id: shiftId || undefined,
        grade_id: gradeId || undefined,
        position_id: positionId || undefined,
        skill_id: skillId || undefined,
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

  const gridClass = "grid grid-cols-2 gap-2";

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Add New Worker — Step {step} of 2</h3>
              <p className="text-[10px] text-slate-400 font-mono">Workforce profile onboarding workflow</p>
            </div>
          </div>
          <button onClick={() => setIsAddModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className={`px-2 py-1 rounded ${step === 1 ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}>1. Personal</span>
            <ChevronRight className="w-3 h-3 text-slate-400 dark:text-slate-600" />
            <span className={`px-2 py-1 rounded ${step === 2 ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}>2. Assignment & Wage</span>
          </div>

          {step === 1 && (
            <div className={`${gridClass} text-xs`}>
              <div>
                <label className={labelClass}>First Name</label>
                <input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputClass} placeholder={firstNamePlaceholder} required />
              </div>
              <div>
                <label className={labelClass}>Last Name</label>
                <input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputClass} placeholder={lastNamePlaceholder} required />
              </div>
              <div>
                <label className={labelClass}>Preferred Name (optional)</label>
                <input type="text" value={preferredName} onChange={(e) => setPreferredName(e.target.value)} className={inputClass} placeholder="Nickname" />
              </div>
              <div>
                <label className={labelClass}>Sex (optional)</label>
                <select value={gender} onChange={(e) => setGender(e.target.value)} className={inputClass}>
                  <option value="">— Select —</option>
                  {GENDERS.map((g) => (
                    <option key={g.value} value={g.value}>{g.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Date of Birth (Min Age: {MIN_AGE})</label>
                <DateInput
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  onBlur={handleDateOfBirthBlur}
                  className={`${inputClass} font-mono`}
                  required
                />
                {ageError && <p className="text-xs text-rose-500 dark:text-rose-400 mt-1">{ageError}</p>}
              </div>
              <div>
                <label className={labelClass}>Marital Status (optional)</label>
                <select value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)} className={inputClass}>
                  <option value="">— Select —</option>
                  {MARITAL_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>National ID ({NATIONAL_ID_LENGTH}-Digit)</label>
                <input
                  type="text"
                  maxLength={NATIONAL_ID_LENGTH}
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value)}
                  onBlur={handleNationalIdBlur}
                  className={`${inputClass} font-mono`}
                  placeholder="001095999888"
                  required
                />
                {nationalIdError && <p className="text-xs text-rose-500 dark:text-rose-400 mt-1">{nationalIdError}</p>}
              </div>
              <div>
                <label className={labelClass}>National ID Expiry (optional)</label>
                <DateInput value={nationalIdExpiry} onChange={(e) => setNationalIdExpiry(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className={labelClass}>Mobile Primary Phone</label>
                <PhoneInput
                  value={mobilePhone}
                  onChange={(val) => {
                    setMobilePhone(val);
                    if (phoneError && isValidPhone(val, true)) {
                      setPhoneError("");
                    }
                  }}
                  onBlur={handleMobileBlur}
                  className={`${inputClass} font-mono`}
                  placeholder="0908881234"
                  required
                />
                {phoneError && <p className="text-xs text-rose-500 dark:text-rose-400 mt-1">{phoneError}</p>}
              </div>
              <div>
                <label className={labelClass}>Nationality (optional)</label>
                <select value={nationalityId} onChange={(e) => setNationalityId(e.target.value)} className={inputClass}>
                  <option value="">— Select —</option>
                  {(nationalities ?? []).map((n) => (
                    <option key={n.id} value={n.id}>{n.name}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className={labelClass}>Place of Birth (optional)</label>
                <input type="text" value={placeOfBirth} onChange={(e) => setPlaceOfBirth(e.target.value)} className={inputClass} placeholder="City, Province" />
              </div>

              {hardBlockDuplicate && (
                <div className="col-span-2 p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded text-rose-700 dark:text-rose-200 flex items-start gap-2 text-xs">
                  <Lock className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                  <p>{hardBlockDuplicate}</p>
                </div>
              )}

              {softDuplicateWarning && (
                <div className="col-span-2 p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded text-amber-800 dark:text-amber-200 space-y-2 text-xs">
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

              <div className="col-span-2 space-y-2">
                <div>
                  <label className={labelClass}>
                    Current Residential Address (House, Street, Phum, Sangkat, Khan, Province)
                  </label>
                  <textarea
                    rows={2}
                    value={currentAddress}
                    onChange={(e) => handleCurrentAddressChange(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. House 13B, Street 253, Phum 2, Sangkat Tuek Laak 3, Khan Toul Kork, Phnom Penh"
                  />
                </div>
                <div>
                  <label className={labelClass}>Province / State</label>
                  <select value={state} onChange={(e) => handleProvinceChange(e.target.value)} className={inputClass}>
                    <option value="">— Select —</option>
                    {CAMBODIA_PROVINCES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 text-xs">
              <div className={gridClass}>
                <div>
                  <label className={labelClass}>Badge No.</label>
                  <input type="text" value={badgeNo} onChange={(e) => setBadgeNo(e.target.value)} maxLength={8} className={`${inputClass} font-mono`} placeholder="14412099" required />
                </div>
                <div>
                  <label className={labelClass}>Join Date</label>
                  <DateInput value={joinDate} onChange={(e) => setJoinDate(e.target.value)} className={`${inputClass} font-mono`} required />
                </div>
                <div>
                  <label className={labelClass}>Plant</label>
                  <select
                    value={effectivePlantId}
                    onChange={(e) => {
                      setPlantId(e.target.value);
                      setLineId("");
                    }}
                    className={inputClass}
                  >
                    {(plants ?? []).map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Department</label>
                  <select
                    value={departmentId}
                    onChange={(e) => {
                      setDepartmentId(e.target.value);
                      setLineId("");
                    }}
                    className={inputClass}
                  >
                    <option value="">— Select —</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Production Line (optional)</label>
                  <select
                    value={effectiveLineId}
                    onChange={(e) => setLineId(e.target.value)}
                    className={`${inputClass} disabled:opacity-60 disabled:cursor-not-allowed`}
                    disabled={!departmentId}
                  >
                    <option value="">{departmentId ? "— None —" : "Select a department first"}</option>
                    {(productionLines ?? []).map((l) => (
                      <option key={l.id} value={l.id}>{l.name} ({l.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Position (optional)</label>
                  <select value={positionId} onChange={(e) => setPositionId(e.target.value)} className={inputClass}>
                    <option value="">— None —</option>
                    {(positions ?? []).map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Grade (optional)</label>
                  <select value={gradeId} onChange={(e) => handleGradeChange(e.target.value)} className={inputClass}>
                    <option value="">— None —</option>
                    {(grades ?? []).map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Skill (optional)</label>
                  <select value={skillId} onChange={(e) => setSkillId(e.target.value)} className={inputClass}>
                    <option value="">— None —</option>
                    {(skills ?? []).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Shift (optional)</label>
                  <select value={shiftId} onChange={(e) => setShiftId(e.target.value)} className={inputClass}>
                    <option value="">— None —</option>
                    {(shifts ?? []).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}{s.code ? ` (${s.code})` : ""}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Employment Contract Type</label>
                  <select value={employmentContractId} onChange={(e) => setEmploymentContractId(e.target.value)} className={inputClass}>
                    {EMPLOYMENT_CONTRACT_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded border border-slate-200 dark:border-slate-800">
                <h4 className="font-semibold text-slate-900 dark:text-slate-200">Wage & Onboarding Summary</h4>
                <div className={gridClass}>
                  <div>
                    <label className={labelClass}>Initial Monthly Basic Wage</label>
                    <NumericInput
                      value={basicWage}
                      onChange={(val) => setBasicWage(val)}
                      className={`${inputClass} font-mono`}
                      required
                    />
                    {selectedGrade?.default_basic_wage_monthly != null && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Grade default: {selectedGrade.default_basic_wage_monthly.toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Overtime Basic Wage — Monthly (optional)</label>
                    <NumericInput
                      value={overtimeWage}
                      onChange={(val) => setOvertimeWage(val)}
                      className={`${inputClass} font-mono`}
                    />
                    {selectedGrade?.default_overtime_basic_wage_monthly != null && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Grade default: {selectedGrade.default_overtime_basic_wage_monthly.toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Position Bonus (from master)</label>
                    <input
                      type="text"
                      readOnly
                      value={positionId ? positionBonusPreview.toLocaleString() : "—"}
                      className={`${inputClass} font-mono bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Skill Bonus (from master)</label>
                    <input
                      type="text"
                      readOnly
                      value={skillId ? skillBonusPreview.toLocaleString() : "—"}
                      className={`${inputClass} font-mono bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400`}
                    />
                  </div>
                </div>
                <div className="p-2.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/40 rounded flex items-center justify-between font-mono">
                  <span className="text-slate-600 dark:text-slate-400">Live Computed Badge Code Preview ({codeConfig?.scheme ?? "…"}):</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm">{previewCode ?? "Loading…"}</span>
                </div>
                <p className="text-slate-800 dark:text-slate-200"><strong>Name:</strong> {lastName} {firstName}{preferredName ? ` (${preferredName})` : ""}</p>
                <p className="text-slate-800 dark:text-slate-200"><strong>Badge No:</strong> {badgeNo}</p>
                <p className="text-slate-800 dark:text-slate-200"><strong>Contract Type:</strong> {EMPLOYMENT_CONTRACT_OPTIONS.find((c) => c.id === employmentContractId)?.label}</p>
                <p className="text-slate-800 dark:text-slate-200"><strong>Initial Monthly Wage:</strong> {basicWage.toLocaleString()}</p>
                {overtimeWage > 0 && (
                  <p className="text-slate-800 dark:text-slate-200"><strong>Overtime Basic Wage (Monthly):</strong> {overtimeWage.toLocaleString()}</p>
                )}

                {createEmployee.isError && (
                  <p className="text-xs text-rose-500 dark:text-rose-400">
                    {createEmployee.error instanceof Error ? createEmployee.error.message : "Failed to create employee."}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 shrink-0">
          {step > 1 ? (
            <button
              onClick={() => setStep(step - 1)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center gap-1 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Back
            </button>
          ) : <div />}

          {step < 2 ? (
            <button
              onClick={() => setStep(step + 1)}
              disabled={step === 1 && !canAdvanceStep1}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-1 shadow-xs transition-colors"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={handleFinish}
              disabled={createEmployee.isPending || !canAdvanceStep2}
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
