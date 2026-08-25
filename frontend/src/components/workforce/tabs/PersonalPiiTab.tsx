"use client";

import React, { useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useLocale } from "@/i18n/provider";
import { Employee } from "@/types/workforce";
import { maskPii, formatDate } from "@/lib/utils";
import {
  Eye,
  EyeOff,
  ShieldAlert,
  Fingerprint,
  Smartphone,
  MapPin,
  Pencil,
  AlertTriangle,
  History,
  X,
  Lock,
  Calendar,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import CodeHistoryPanel from "../CodeHistoryPanel";
import { useEmployeeCodeHistoryQuery } from "@/hooks/useEmployeeSubResources";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { usePatchEmployeeMutation } from "@/hooks/useEmployeeMutations";
import { useEmployeesQuery, useNationalitiesQuery } from "@/hooks/useEmployees";
import { EmployeePatchRequest } from "@/lib/api/types";
import { formatLabel } from "@/lib/formatters";
import PhoneInput from "@/components/ui/PhoneInput";
import { isValidPhone } from "@/lib/phone";

const COUNTRIES = [
  { code: "KH", name: "Cambodia" },
  { code: "VN", name: "Vietnam" },
  { code: "CN", name: "China" },
  { code: "TH", name: "Thailand" },
  { code: "LA", name: "Laos" },
  { code: "MM", name: "Myanmar" },
  { code: "MY", name: "Malaysia" },
  { code: "ID", name: "Indonesia" },
  { code: "PH", name: "Philippines" },
  { code: "OTHER", name: "Other" },
];

const CAMBODIA_PROVINCES = [
  "Phnom Penh",
  "Kandal",
  "Kampong Cham",
  "Kampong Chhnang",
  "Kampong Speu",
  "Kampong Thom",
  "Kampot",
  "Kep",
  "Koh Kong",
  "Kratie",
  "Mondulkiri",
  "Oddar Meanchey",
  "Pailin",
  "Preah Vihear",
  "Preah Sihanouk",
  "Prey Veng",
  "Pursat",
  "Ratanakiri",
  "Siem Reap",
  "Stung Treng",
  "Svay Rieng",
  "Takeo",
  "Tbong Khmum",
  "Banteay Meanchey",
  "Battambang",
];

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "UNKNOWN"];

// 3-Language Marital Status (English, Khmer, Chinese) matching Gender pattern
// Now powered by i18n — use getMaritalStatuses(t, showEnglishTag) instead
function getMaritalStatuses(t: (key: string) => string, showEnglishTag: boolean) {
  const tag = (en: string) => showEnglishTag ? ` (${en})` : "";
  return [
  { value: "SINGLE", label: t("SINGLE") + tag("Single") },
  { value: "MARRIED", label: t("MARRIED") + tag("Married") },
  { value: "DIVORCED", label: t("DIVORCED") + tag("Divorced") },
  { value: "WIDOWED", label: t("WIDOWED") + tag("Widowed") },
];
}

// 3-Language Gender (English, Khmer, Chinese)
// Now powered by i18n — use getGenders(t, showEnglishTag) instead
function getGenders(t: (key: string) => string, showEnglishTag: boolean) {
  const tag = (en: string) => showEnglishTag ? ` (${en})` : "";
  return [
  { value: "MALE", label: t("MALE") + tag("Male") },
  { value: "FEMALE", label: t("FEMALE") + tag("Female") },
  { value: "OTHER", label: t("OTHER") + tag("Other") },
];
}

// 3-Language Emergency Contact Relationship (English, Khmer, Chinese)
// Now powered by i18n — use getEmergencyRelationships(t, showEnglishTag) instead
function getEmergencyRelationships(t: (key: string) => string, showEnglishTag: boolean) {
  const tag = (en: string) => showEnglishTag ? ` (${en})` : "";
  return [
  { value: "SPOUSE", label: t("SPOUSE") + tag("Spouse") },
  { value: "PARENT", label: t("PARENT") + tag("Parent") },
  { value: "CHILD", label: t("CHILD") + tag("Child") },
  { value: "SIBLING", label: t("SIBLING") + tag("Sibling") },
  { value: "RELATIVE", label: t("RELATIVE") + tag("Relative") },
  { value: "FRIEND", label: t("FRIEND") + tag("Friend") },
  { value: "OTHER", label: t("OTHER") + tag("Other") },
];
}

interface EditState {
  fullName: string;
  preferredName: string;
  gender: string;
  bloodType: string;
  nationalityId: string;
  nationality: string;
  isNonExpat: boolean;
  maritalStatus: string;
  nssfNo: string;
  mobilePrimary: string;
  mobileSecondary: string;
  emergencyContactName: string;
  emergencyContactMobile: string;
  emergencyContactRelationship: string;
  birthAddress: string;
  currentAddress: string;
  country: string;
  state: string;
  city: string;
  postalCode: string;
  laborBookNo: string;
  payFrequency: "MONTHLY" | "WEEKLY" | "BIWEEKLY";
  reportsToId: string;
  hazardousDutyFlag: boolean;
  changeReason: string;
}

function autoDetectProvince(addressText: string): string | null {
  if (!addressText) return null;
  const lower = addressText.toLowerCase();
  for (const prov of CAMBODIA_PROVINCES) {
    if (lower.includes(prov.toLowerCase())) {
      return prov;
    }
  }
  return null;
}

function initEditState(employee: Employee): EditState {
  const primaryName = `${employee.lastName || ""} ${employee.firstName || ""}`.trim();
  const currentAddr = employee.addressLine1 || employee.currentAddress || "";
  const birthAddr = employee.addressLine2 || "";

  // Auto-detect province & country if not explicitly set
  const detectedProv = employee.state || autoDetectProvince(currentAddr) || autoDetectProvince(birthAddr) || "Phnom Penh";

  return {
    fullName: primaryName,
    preferredName: employee.preferredName || "",
    gender: employee.gender || "MALE",
    bloodType: employee.bloodType || "O+",
    nationalityId: employee.nationalityId || "",
    nationality: employee.nationality || "Cambodian",
    isNonExpat: employee.isNonExpat !== false,
    maritalStatus: employee.maritalStatus || "SINGLE",
    nssfNo: employee.nssfNo || "",
    mobilePrimary: employee.mobilePrimary || "",
    mobileSecondary: employee.mobileSecondary || "",
    emergencyContactName: employee.emergencyContactName || "",
    emergencyContactMobile: employee.emergencyContactMobile || "",
    emergencyContactRelationship: employee.emergencyContactRelationship || "",
    birthAddress: birthAddr,
    currentAddress: currentAddr,
    country: "Cambodia",
    state: detectedProv,
    city: employee.city || detectedProv,
    postalCode: employee.postalCode || "",
    laborBookNo: employee.laborBookNo || "",
    payFrequency: employee.payFrequency || "MONTHLY",
    reportsToId: employee.supervisorId || "",
    hazardousDutyFlag: employee.hazardousDutyFlag || false,
    changeReason: "",
  };
}

const inputCls =
  "w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md p-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 transition-colors";
const readOnlyControlCls =
  "w-full bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-md p-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-not-allowed select-none transition-colors";
const labelCls = "text-[10px] text-slate-600 dark:text-slate-400 block mb-1 font-medium";

export default function PersonalPiiTab({ employee }: { employee: Employee }) {
  const [showUnmasked, setShowUnmasked] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<EditState>(() => initEditState(employee));
  const [error, setError] = useState("");
  const { themeConfig } = useThemeConfig();
  const tMarital = useTranslations("personalPii.maritalStatuses");
  const tGender = useTranslations("personalPii.genders");
  const tEmergencyRel = useTranslations("personalPii.emergencyRelationships");
  const { showEnglishTag } = useLocale();
  const maritalStatuses = useMemo(() => getMaritalStatuses(tMarital, showEnglishTag), [tMarital, showEnglishTag]);
  const genders = useMemo(() => getGenders(tGender, showEnglishTag), [tGender, showEnglishTag]);
  const emergencyRelationships = useMemo(() => getEmergencyRelationships(tEmergencyRel, showEnglishTag), [tEmergencyRel, showEnglishTag]);
  const [isCodeHistoryModalOpen, setIsCodeHistoryModalOpen] = useState(false);
  useScrollLock(isCodeHistoryModalOpen);
  const { data: codeHistory } = useEmployeeCodeHistoryQuery(employee.id);
  const nationalitiesQuery = useNationalitiesQuery();
  const role = useUserRole();
  const canEdit = hasPermission(role, "employees:edit") && employee.status !== "TERMINATED";
  const patchMutation = usePatchEmployeeMutation();
  const supervisorOptions = useEmployeesQuery(
    { page: 1, page_size: 100, fields: "id,full_name" },
    { enabled: isEditing }
  );

  const isErased = employee.isErased;

  // Country-aware preferred name title
  const plantCountry = employee.plantName?.toLowerCase().includes("bavet") || employee.plantName?.toLowerCase().includes("vietnam")
    ? "Vietnamese"
    : employee.plantName?.toLowerCase().includes("china")
    ? "Chinese"
    : "Khmer";

  // Marital Status display label helper
  const maritalStatusObj = maritalStatuses.find((m) => m.value === employee.maritalStatus);
  const maritalStatusDisplay = maritalStatusObj ? maritalStatusObj.label : employee.maritalStatus ? formatLabel(employee.maritalStatus) : "Single (នៅលីវ / 未婚)";

  // Gender display label helper
  const genderObj = genders.find((g) => g.value === employee.gender);
  const genderDisplay = genderObj ? genderObj.label : employee.gender || "—";

  // Emergency contact relationship display label helper
  const emergencyRelObj = emergencyRelationships.find((r) => r.value === employee.emergencyContactRelationship);
  const emergencyRelDisplay = emergencyRelObj ? emergencyRelObj.label : employee.emergencyContactRelationship || "";

  const startEdit = () => {
    // If employee has nationality name but not nationalityId, attempt matching against nationalities list
    const initialState = initEditState(employee);
    if (!initialState.nationalityId && nationalitiesQuery.data) {
      const match = nationalitiesQuery.data.find(
        (n) => n.name.toLowerCase() === (employee.nationality || "").toLowerCase()
      );
      if (match) {
        initialState.nationalityId = match.id;
      }
    }
    setForm(initialState);
    setError("");
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setError("");
  };

  const handleCurrentAddressChange = (addr: string) => {
    const updated = { ...form, currentAddress: addr };
    const detected = autoDetectProvince(addr);
    if (detected && (!form.state || form.state === "Phnom Penh")) {
      updated.state = detected;
      updated.city = detected;
    }
    setForm(updated);
  };

  const handleSave = () => {
    if (!form.changeReason.trim()) {
      setError("A change reason is required for the audit trail.");
      return;
    }
    if (form.mobilePrimary.trim() && !isValidPhone(form.mobilePrimary, true)) {
      setError("Primary mobile must be a valid phone number (6–16 digits).");
      return;
    }
    if (form.mobileSecondary.trim() && !isValidPhone(form.mobileSecondary, false)) {
      setError("Secondary mobile must be a valid phone number (6–16 digits).");
      return;
    }
    if (form.emergencyContactMobile.trim() && !isValidPhone(form.emergencyContactMobile, false)) {
      setError("Emergency contact mobile must be a valid phone number (6–16 digits).");
      return;
    }
    setError("");

    const payload: EmployeePatchRequest = {
      full_name: form.fullName.trim(),
      preferred_name: form.preferredName.trim() || form.fullName.trim(),
      gender: form.gender || undefined,
      blood_type: form.bloodType || undefined,
      nationality_id: form.nationalityId || undefined,
      is_non_expat: form.isNonExpat,
      marital_status: form.maritalStatus || undefined,
      nssf_no: form.nssfNo.trim() || undefined,
      mobile_primary: form.mobilePrimary.trim() || undefined,
      mobile_secondary: form.mobileSecondary.trim() || undefined,
      emergency_contact_name: form.emergencyContactName.trim() || undefined,
      emergency_contact_mobile: form.emergencyContactMobile.trim() || undefined,
      emergency_contact_relationship: form.emergencyContactRelationship.trim() || undefined,
      address_line1: form.currentAddress.trim() || undefined,
      address_line2: form.birthAddress.trim() || undefined,
      city: form.city || form.state || undefined,
      state: form.state || undefined,
      postal_code: form.postalCode.trim() || undefined,
      labor_book_no: form.laborBookNo.trim() || undefined,
      pay_frequency: form.payFrequency,
      reports_to_id: form.reportsToId || undefined,
      hazardous_duty_flag: form.hazardousDutyFlag,
      change_reason: form.changeReason,
    };

    patchMutation.mutate(
      { employeeId: employee.id, payload },
      {
        onSuccess: () => setIsEditing(false),
        onError: (err) => setError(err.message || "Failed to update employee profile."),
      }
    );
  };

  return (
    <div className="space-y-6 text-xs text-slate-700 dark:text-slate-300">
      {/* PII Protection Header Alert & Actions */}
      <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
          <ShieldAlert className={`w-4 h-4 ${themeConfig.textAccent}`} />
          <span>
            {isErased
              ? "PII Right-to-Erasure executed — statutory pseudonymized state active."
              : "Field-level PII protection active (AES-256 KMS encrypted). Access is audit logged."}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {!isErased && (
            <button
              type="button"
              onClick={() => setShowUnmasked(!showUnmasked)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-medium transition-colors"
            >
              {showUnmasked ? <EyeOff className="w-3.5 h-3.5 text-amber-500" /> : <Eye className={`w-3.5 h-3.5 ${themeConfig.textAccent}`} />}
              <span>{showUnmasked ? "Mask PII" : "Unmask PII"}</span>
            </button>
          )}
          {canEdit && !isEditing && (
            <button
              type="button"
              onClick={startEdit}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/30 hover:bg-blue-500/20 font-medium transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. IDENTITY DETAILS                                                       */}
      {/* ========================================================================= */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Identity Details
          </h3>
          <button
            type="button"
            onClick={() => setIsCodeHistoryModalOpen(true)}
            className="text-[11px] flex items-center gap-1 text-blue-500 hover:text-blue-600 transition-colors font-medium"
          >
            <History className="w-3.5 h-3.5" />
            <span>Code Audit History</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-800/80">
          {/* Full Name Input (Single box: Last Name + First Name) */}
          {isEditing ? (
            <div>
              <label className={labelCls}>Full Name (Last Name + First Name)</label>
              <input
                className={inputCls}
                value={form.fullName}
                placeholder="e.g. Chea Sokha"
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">Full Name</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                {employee.lastName} {employee.firstName}
              </p>
            </div>
          )}

          {/* Preferred / Native Script Name */}
          {isEditing ? (
            <div>
              <label className={labelCls}>Preferred Name ({plantCountry} / Native Name)</label>
              <input
                className={inputCls}
                value={form.preferredName}
                placeholder={`e.g. ជា សុខា (default: ${form.fullName || "Full Name"})`}
                onChange={(e) => setForm({ ...form, preferredName: e.target.value })}
              />
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">Preferred / {plantCountry} Name</p>
              <p className="font-medium text-slate-800 dark:text-slate-200">
                {employee.preferredName || `${employee.lastName} ${employee.firstName}`}
              </p>
            </div>
          )}

          {/* English Name (Matched Read-Only Form Control in Edit Mode) */}
          {isEditing ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelCls}>English Passport Name</label>
                <span className="text-[9px] text-slate-400 font-medium flex items-center gap-0.5">
                  <Lock className="w-2.5 h-2.5" /> Read-only
                </span>
              </div>
              <input
                readOnly
                disabled
                className={readOnlyControlCls}
                value={`${employee.firstNameEn || ""} ${employee.lastNameEn || ""}`.trim() || "—"}
              />
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">English Passport Name</p>
              <p className="font-medium text-slate-800 dark:text-slate-200">
                {employee.firstNameEn} {employee.lastNameEn}
              </p>
            </div>
          )}

          {/* National ID (Matched Read-Only Form Control with Mask Toggle in Edit Mode) */}
          {isEditing ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelCls}>National ID (AES-256 KMS)</label>
                <span className="text-[9px] text-slate-400 font-medium flex items-center gap-0.5">
                  <Lock className="w-2.5 h-2.5" /> Read-only
                </span>
              </div>
              <div className="relative flex items-center">
                <input
                  readOnly
                  disabled
                  className={`${readOnlyControlCls} pr-8 font-mono`}
                  value={isErased ? "[ERASED]" : maskPii(employee.nationalId, showUnmasked)}
                />
                {!isErased && (
                  <button
                    type="button"
                    onClick={() => setShowUnmasked(!showUnmasked)}
                    className="absolute right-2 text-slate-400 hover:text-blue-500 transition-colors"
                    title={showUnmasked ? "Mask PII" : "Unmask PII"}
                  >
                    {showUnmasked ? <EyeOff className="w-3.5 h-3.5 text-amber-500" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">National ID (AES-256)</p>
              {isErased ? (
                <span className="font-mono px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/30 text-xs font-bold">
                  [ERASED]
                </span>
              ) : (
                <p className={`font-mono ${themeConfig.textAccent} font-semibold`}>
                  {maskPii(employee.nationalId, showUnmasked)}
                </p>
              )}
            </div>
          )}

          {/* Date of Birth (Matched Read-Only Form Control with Calendar Icon in Edit Mode) */}
          {isEditing ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelCls}>Date of Birth</label>
                <span className="text-[9px] text-slate-400 font-medium flex items-center gap-0.5">
                  <Lock className="w-2.5 h-2.5" /> Read-only
                </span>
              </div>
              <div className="relative flex items-center">
                <input
                  readOnly
                  disabled
                  className={`${readOnlyControlCls} pr-8 font-mono`}
                  value={formatDate(employee.dateOfBirth)}
                />
                <Calendar className="w-3.5 h-3.5 absolute right-2 text-slate-400 pointer-events-none" />
              </div>
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">Date of Birth</p>
              <p className="font-medium text-slate-800 dark:text-slate-200 font-mono">
                {formatDate(employee.dateOfBirth)}
              </p>
            </div>
          )}

          {/* Gender / Sex (Editable with Trilingual 3-Language labels) */}
          {isEditing ? (
            <div>
              <label className={labelCls}>Sex / Gender (ភេទ / 性别)</label>
              <select
                className={inputCls}
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                {genders.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">Sex / Gender</p>
              <p className="font-medium text-slate-800 dark:text-slate-200">
                {genderDisplay}
              </p>
            </div>
          )}

          {/* Blood Type (Editable) */}
          {isEditing ? (
            <div>
              <label className={labelCls}>Blood Type (ប្រភេទឈាម / 血型)</label>
              <select
                className={inputCls}
                value={form.bloodType}
                onChange={(e) => setForm({ ...form, bloodType: e.target.value })}
              >
                {BLOOD_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">Blood Type</p>
              <p className="font-medium text-slate-800 dark:text-slate-200 font-mono">
                {employee.bloodType || "—"}
              </p>
            </div>
          )}

          {/* Nationality Dropdown (Editable, Dynamic from tbl_nationality with Non-Expat Status) */}
          {isEditing ? (
            <div>
              <label className={labelCls}>Nationality (សញ្ជាតិ / 国籍)</label>
              <select
                className={inputCls}
                value={form.nationalityId || ""}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  const found = nationalitiesQuery.data?.find((n) => n.id === selectedId);
                  const nonExpatFlag = found ? found.is_non_expat : true;
                  setForm({
                    ...form,
                    nationalityId: selectedId,
                    nationality: found?.name || form.nationality,
                    isNonExpat: nonExpatFlag,
                  });
                }}
              >
                <option value="">Select Nationality...</option>
                {nationalitiesQuery.data && nationalitiesQuery.data.length > 0 ? (
                  nationalitiesQuery.data.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} ({n.iso_code}) {n.is_non_expat ? "— Local" : "— Expat"}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="00000000-0000-0000-0000-000000000701">Cambodian (KH) — Local</option>
                    <option value="00000000-0000-0000-0000-000000000702">Vietnamese (VN) — Expat</option>
                    <option value="00000000-0000-0000-0000-000000000703">Chinese (CN) — Expat</option>
                    <option value="00000000-0000-0000-0000-000000000704">Thai (TH) — Expat</option>
                    <option value="00000000-0000-0000-0000-000000000705">Filipino (PH) — Expat</option>
                    <option value="00000000-0000-0000-0000-000000000706">Malaysian (MY) — Expat</option>
                    <option value="00000000-0000-0000-0000-000000000707">Indonesian (ID) — Expat</option>
                    <option value="00000000-0000-0000-0000-000000000718">Other (XX) — Expat</option>
                  </>
                )}
              </select>

              <div className="mt-2 p-2 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-500 font-medium">Residency & Tax Classification:</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      form.isNonExpat
                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                        : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                    }`}
                  >
                    {form.isNonExpat ? "Non-Expat (Local / ជនជាតិនៃប្រទេស)" : "Expat (ជនបរទេស / 外籍人员)"}
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="checkbox"
                    id="isNonExpatToggle"
                    checked={form.isNonExpat}
                    onChange={(e) => setForm({ ...form, isNonExpat: e.target.checked })}
                    className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="isNonExpatToggle" className="text-[10px] text-slate-600 dark:text-slate-400">
                    Non-Expat status (សម្រាប់គណនាពន្ធ និងការឈប់សម្រាកប្រចាំឆ្នាំ / 用于个税与年假资格) — Standard resident tax rates & statutory 18 days/yr annual leave
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">Nationality & Residency Status</p>
              <div className="flex items-center gap-2 mt-0.5">
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {employee.nationality || "Cambodian"}
                </p>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    employee.isNonExpat !== false
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                      : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                  }`}
                >
                  {employee.isNonExpat !== false ? "Non-Expat (Local / ជនជាតិនៃប្រទេស)" : "Expat (ជនបរទេស / 外籍人员)"}
                </span>
              </div>
              <p className="text-[9px] text-slate-400 mt-0.5">
                {employee.isNonExpat !== false
                  ? "Resident salary tax progressive brackets (0% - 20%) & statutory 18 days/year annual leave."
                  : "Expatriate non-resident withholding tax rules & contract-based leave terms apply."}
              </p>
            </div>
          )}

          {/* Marital Status (Editable with Trilingual 3-Language labels) */}
          {isEditing ? (
            <div>
              <label className={labelCls}>Marital Status (ស្ថានភាពអាពាហ៍ពិពាហ៍ / 婚姻状况)</label>
              <select
                className={inputCls}
                value={form.maritalStatus}
                onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })}
              >
                {maritalStatuses.map((ms) => (
                  <option key={ms.value} value={ms.value}>
                    {ms.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">Marital Status</p>
              <p className="font-medium text-slate-800 dark:text-slate-200">
                {maritalStatusDisplay}
              </p>
            </div>
          )}

          {/* NSSF No (Editable) */}
          {isEditing ? (
            <div>
              <label className={labelCls}>NSSF Card No. (ប.ស.ស / 社保号)</label>
              <input
                className={`${inputCls} font-mono`}
                value={form.nssfNo}
                placeholder="e.g. NSSF-882319"
                onChange={(e) => setForm({ ...form, nssfNo: e.target.value })}
              />
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">NSSF Card No.</p>
              <p className="font-medium font-mono text-slate-800 dark:text-slate-200">
                {employee.nssfNo || "—"}
              </p>
            </div>
          )}

          {/* Labor Book No (Editable) */}
          {isEditing ? (
            <div>
              <label className={labelCls}>Labor Book No. (សៀវភៅការងារ / 劳工证)</label>
              <input
                className={`${inputCls} font-mono`}
                value={form.laborBookNo}
                placeholder="e.g. LB-009182"
                onChange={(e) => setForm({ ...form, laborBookNo: e.target.value })}
              />
            </div>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">Labor Book No.</p>
              <p className="font-medium font-mono text-slate-800 dark:text-slate-200">
                {employee.laborBookNo || "—"}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. CONTACT & RESIDENTIAL ADDRESS                                          */}
      {/* ========================================================================= */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
          Contact & Residential Address
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-800/80">
          {isEditing ? (
            <>
              <div>
                <label className={labelCls}>Primary Mobile</label>
                <PhoneInput
                  className={`${inputCls} font-mono`}
                  value={form.mobilePrimary}
                  onChange={(val) => setForm({ ...form, mobilePrimary: val })}
                  placeholder="012 345 678"
                />
              </div>
              <div>
                <label className={labelCls}>Secondary Mobile</label>
                <PhoneInput
                  className={`${inputCls} font-mono`}
                  value={form.mobileSecondary}
                  onChange={(val) => setForm({ ...form, mobileSecondary: val })}
                  placeholder="012 345 678"
                />
              </div>
              <div>
                <label className={labelCls}>Emergency Contact Name</label>
                <input
                  className={inputCls}
                  value={form.emergencyContactName}
                  onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Emergency Contact Relationship (ទំនាក់ទំនង / 关系)</label>
                <select
                  className={inputCls}
                  value={form.emergencyContactRelationship}
                  onChange={(e) => setForm({ ...form, emergencyContactRelationship: e.target.value })}
                >
                  <option value="">— Select Relationship —</option>
                  {emergencyRelationships.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Emergency Contact Mobile</label>
                <PhoneInput
                  className={`${inputCls} font-mono`}
                  value={form.emergencyContactMobile}
                  onChange={(val) => setForm({ ...form, emergencyContactMobile: val })}
                  placeholder="012 345 678"
                />
              </div>

              {/* Current Residential Address (Multi-Segment) */}
              <div className="sm:col-span-2">
                <label className={labelCls}>
                  Current Residential Address (House, Street, Phum, Sangkat, Khan, Province)
                </label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.currentAddress}
                  placeholder="e.g. House 13B, Street 253, Phum 2, Sangkat Tuek Laak 3, Khan Toul Kork, Phnom Penh"
                  onChange={(e) => handleCurrentAddressChange(e.target.value)}
                />
              </div>

              {/* Place / Address of Birth */}
              <div className="sm:col-span-2">
                <label className={labelCls}>Address / Place of Birth (for Ministry & Contract Reports)</label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.birthAddress}
                  placeholder="e.g. Phum Svay Thom, Sangkat Svay Dangkum, Krong Siem Reap, Siem Reap"
                  onChange={(e) => setForm({ ...form, birthAddress: e.target.value })}
                />
              </div>

              {/* Country Dropdown */}
              <div>
                <label className={labelCls}>Country</label>
                <select
                  className={inputCls}
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Province / State Dropdown */}
              <div>
                <label className={labelCls}>Province / State</label>
                <select
                  className={inputCls}
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value, city: e.target.value })}
                >
                  {CAMBODIA_PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-slate-400 dark:text-slate-500 mt-0.5" />
                <div>
                  <p className="text-[10px] text-slate-500">Primary Mobile</p>
                  {isErased ? (
                    <span className="font-mono text-rose-400 font-bold">[ERASED]</span>
                  ) : (
                    <p className="font-mono text-slate-900 dark:text-slate-100">
                      {maskPii(employee.mobilePrimary, showUnmasked)}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-slate-400 dark:text-slate-500 mt-0.5" />
                <div>
                  <p className="text-[10px] text-slate-500">Secondary Mobile</p>
                  {isErased ? (
                    <span className="font-mono text-rose-400 font-bold">[ERASED]</span>
                  ) : (
                    <p className="font-mono text-slate-900 dark:text-slate-100">
                      {employee.mobileSecondary ? maskPii(employee.mobileSecondary, showUnmasked) : "—"}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-[10px] text-slate-500">Emergency Contact</p>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {employee.emergencyContactName || "—"}{" "}
                  {emergencyRelDisplay && `(${emergencyRelDisplay})`}
                </p>
                {employee.emergencyContactMobile && (
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                    {maskPii(employee.emergencyContactMobile, showUnmasked)}
                  </p>
                )}
              </div>

              <div>
                <p className="text-[10px] text-slate-500">Country & Province</p>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {employee.state || "Phnom Penh"}, Cambodia
                </p>
              </div>

              {/* Current Residential Address */}
              <div className="sm:col-span-2 flex items-start gap-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                <MapPin className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[10px] text-slate-500 font-medium">Current Residential Address</p>
                  {isErased ? (
                    <span className="font-mono text-rose-400 font-bold">[ERASED]</span>
                  ) : (
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {employee.addressLine1 || employee.currentAddress || "—"}
                    </p>
                  )}
                </div>
              </div>

              {/* Address / Place of Birth */}
              {employee.addressLine2 && (
                <div className="sm:col-span-2 flex items-start gap-2.5 pt-1">
                  <MapPin className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-slate-500 font-medium">Address / Place of Birth</p>
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {employee.addressLine2}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. EMPLOYMENT EXTRAS                                                      */}
      {/* ========================================================================= */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
          Employment Extras
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-800/80">
          {isEditing ? (
            <>
              <div>
                <label className={labelCls}>Pay Frequency</label>
                <select
                  className={inputCls}
                  value={form.payFrequency}
                  onChange={(e) => setForm({ ...form, payFrequency: e.target.value as EditState["payFrequency"] })}
                >
                  <option value="MONTHLY">Monthly</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="BIWEEKLY">Biweekly</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Reports To (Supervisor)</label>
                <select
                  className={inputCls}
                  value={form.reportsToId}
                  onChange={(e) => setForm({ ...form, reportsToId: e.target.value })}
                >
                  <option value="">None (Top Level)</option>
                  {supervisorOptions.data?.employees.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.lastName} {s.firstName} ({s.empCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2 pt-4">
                <input
                  type="checkbox"
                  id="hazardousDutyFlag"
                  checked={form.hazardousDutyFlag}
                  onChange={(e) => setForm({ ...form, hazardousDutyFlag: e.target.checked })}
                  className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="hazardousDutyFlag" className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                  Hazardous Duty Flag
                </label>
              </div>
            </>
          ) : (
            <>
              <div>
                <p className="text-[10px] text-slate-500">Pay Frequency</p>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {formatLabel(employee.payFrequency || "MONTHLY")}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Reports To (Supervisor)</p>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {employee.supervisorName || "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Hazardous Duty</p>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {employee.hazardousDutyFlag ? "Yes" : "No"}
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Save / Cancel Action Bar in Edit Mode */}
      {isEditing && (
        <div className="bg-blue-50/50 dark:bg-slate-900 border border-blue-200 dark:border-slate-800 rounded-lg p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-900 dark:text-blue-300">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>Audit Trail Verification</span>
          </div>
          <div>
            <label className={labelCls}>Change Reason (Mandatory for Compliance Audit)</label>
            <input
              className={inputCls}
              placeholder="e.g. Updated employee address, nationality, and marital status per official registration card"
              value={form.changeReason}
              onChange={(e) => setForm({ ...form, changeReason: e.target.value })}
            />
          </div>
          {error && <p className="text-xs text-rose-500 dark:text-rose-400">{error}</p>}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={cancelEdit}
              className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded text-xs transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={patchMutation.isPending || !form.changeReason.trim()}
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded text-xs font-semibold transition-colors shadow-xs"
            >
              {patchMutation.isPending ? "Saving..." : "Save Profile Changes"}
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. BIOMETRIC STATUS                                                       */}
      {/* ========================================================================= */}
      <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg ${themeConfig.bgSoft} border ${themeConfig.borderAccent} flex items-center justify-center ${themeConfig.textAccent}`}>
            <Fingerprint className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-200">Biometric Terminal Enrollment</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {employee.biometricMethod ? `Method: ${formatLabel(employee.biometricMethod)}` : "Not enrolled"}
            </p>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded font-mono text-[10px] border ${
            employee.biometricMethod
              ? `${themeConfig.badgeBg} ${themeConfig.badgeText} ${themeConfig.badgeBorder}`
              : "bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700"
          }`}
        >
          {employee.biometricMethod ? "ENROLLED" : "UNENROLLED"}
        </span>
      </div>

      {/* Code History Modal */}
      {isCodeHistoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] overflow-hidden shadow-2xl flex flex-col animate-in zoom-in-95 duration-150">
            {/* Banded Header */}
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                  <History className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Employee Code & Badge History</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCodeHistoryModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <CodeHistoryPanel history={codeHistory} currentCode={employee.empCode} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
