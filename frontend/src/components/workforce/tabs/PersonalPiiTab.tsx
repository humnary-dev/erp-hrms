"use client";

import React, { useState } from "react";
import { Employee } from "@/types/workforce";
import { maskPii, formatDate } from "@/lib/utils";
import { Eye, EyeOff, ShieldAlert, Fingerprint, Smartphone, MapPin, Pencil, AlertTriangle, History, X } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { THEME_CONFIGS } from "@/lib/theme";
import CodeHistoryPanel from "../CodeHistoryPanel";
import { useEmployeeCodeHistoryQuery, useEmployeeContractsQuery } from "@/hooks/useEmployeeSubResources";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { usePatchEmployeeMutation } from "@/hooks/useEmployeeMutations";
import { useEmployeesQuery } from "@/hooks/useEmployees";
import { EmployeePatchRequest } from "@/lib/api/types";
import { formatLabel } from "@/lib/formatters";

interface EditState {
  lastName: string;
  firstName: string;
  preferredName: string;
  mobilePrimary: string;
  mobileSecondary: string;
  emergencyContactName: string;
  emergencyContactMobile: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  laborBookNo: string;
  payFrequency: "MONTHLY" | "WEEKLY" | "BIWEEKLY";
  currency: string;
  reportsToId: string;
  hazardousDutyFlag: boolean;
  changeReason: string;
}

function initEditState(employee: Employee): EditState {
  return {
    lastName: employee.lastName,
    firstName: employee.firstName,
    preferredName: employee.preferredName ?? "",
    mobilePrimary: employee.mobilePrimary,
    mobileSecondary: employee.mobileSecondary ?? "",
    emergencyContactName: employee.emergencyContactName,
    emergencyContactMobile: employee.emergencyContactMobile,
    addressLine1: employee.addressLine1 ?? "",
    addressLine2: employee.addressLine2 ?? "",
    city: employee.city ?? "",
    state: employee.state ?? "",
    postalCode: employee.postalCode ?? "",
    laborBookNo: employee.laborBookNo ?? "",
    payFrequency: employee.payFrequency || "MONTHLY",
    currency: employee.currency || "USD",
    reportsToId: employee.supervisorId ?? "",
    hazardousDutyFlag: employee.hazardousDutyFlag,
    changeReason: "",
  };
}

const inputCls =
  "w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md p-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 transition-colors";
const labelCls = "text-[10px] text-slate-600 dark:text-slate-400 block mb-1 font-medium";

export default function PersonalPiiTab({ employee }: { employee: Employee }) {
  const [showUnmasked, setShowUnmasked] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<EditState>(() => initEditState(employee));
  const [error, setError] = useState("");
  const { theme } = useWorkforceStore();
  const themeConfig = THEME_CONFIGS[theme] || THEME_CONFIGS.blue;
  const [isCodeHistoryModalOpen, setIsCodeHistoryModalOpen] = useState(false);
  const { data: codeHistory } = useEmployeeCodeHistoryQuery(employee.id);
  const { data: contracts } = useEmployeeContractsQuery(employee.id);
  const latestContract = contracts && contracts.length > 0 ? contracts[0] : null;
  const role = useUserRole();
  const canEdit = hasPermission(role, "employees:edit") && employee.status !== "TERMINATED";
  const patchMutation = usePatchEmployeeMutation();
  const supervisorOptions = useEmployeesQuery(
    { page: 1, page_size: 100, fields: "id,full_name" },
    { enabled: isEditing }
  );

  const isErased = employee.isErased;

  const startEdit = () => {
    setForm(initEditState(employee));
    setError("");
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setError("");
  };

  const handleSave = () => {
    if (!form.changeReason.trim()) {
      setError("A change reason is required for the audit trail.");
      return;
    }
    setError("");

    const payload: EmployeePatchRequest = {
      full_name: `${form.lastName} ${form.firstName}`.trim(),
      preferred_name: form.preferredName || undefined,
      mobile_primary: form.mobilePrimary || undefined,
      mobile_secondary: form.mobileSecondary || undefined,
      emergency_contact_name: form.emergencyContactName || undefined,
      emergency_contact_mobile: form.emergencyContactMobile || undefined,
      address_line1: form.addressLine1 || undefined,
      address_line2: form.addressLine2 || undefined,
      city: form.city || undefined,
      state: form.state || undefined,
      postal_code: form.postalCode || undefined,
      labor_book_no: form.laborBookNo || undefined,
      pay_frequency: form.payFrequency,
      currency: form.currency || undefined,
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
      {/* PII Masking Header Alert */}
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
              onClick={() => setShowUnmasked(!showUnmasked)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-medium transition-colors"
            >
              {showUnmasked ? <EyeOff className="w-3.5 h-3.5 text-amber-500" /> : <Eye className={`w-3.5 h-3.5 ${themeConfig.textAccent}`} />}
              <span>{showUnmasked ? "Mask PII" : "Unmask PII"}</span>
            </button>
          )}
          {canEdit && !isEditing && (
            <button
              onClick={startEdit}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/30 hover:bg-blue-500/20 font-medium transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}
        </div>
      </div>

      {/* Identity Grid */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Identity Details</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-800/80">
          {isEditing ? (
            <>
              <div>
                <label className={labelCls}>Last Name</label>
                <input className={inputCls} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>First Name</label>
                <input className={inputCls} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Preferred Name</label>
                <input className={inputCls} value={form.preferredName} onChange={(e) => setForm({ ...form, preferredName: e.target.value })} />
              </div>
            </>
          ) : (
            <div>
              <p className="text-[10px] text-slate-500">Full Name</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                {employee.lastName} {employee.firstName}
                {employee.preferredName && <span className="text-xs text-slate-400 font-normal ml-1">({employee.preferredName})</span>}
              </p>
            </div>
          )}
          <div>
            <p className="text-[10px] text-slate-500">English Name</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">{employee.firstNameEn} {employee.lastNameEn}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Badge No / Code</p>
            <p className="font-mono text-slate-900 dark:text-slate-100 font-semibold">{employee.badgeNo || employee.empCode}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">National ID (AES-256)</p>
            {isErased ? (
              <span className="font-mono px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/30 text-xs font-bold">
                [ERASED]
              </span>
            ) : (
              <p className={`font-mono ${themeConfig.textAccent} font-semibold`}>{maskPii(employee.nationalId, showUnmasked)}</p>
            )}
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Date of Birth</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">{formatDate(employee.dateOfBirth)}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Gender / Blood Type</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">{employee.gender} ({employee.bloodType})</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Nationality</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">{employee.nationality || "—"}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">NSSF No.</p>
            <p className="font-medium font-mono text-slate-800 dark:text-slate-200">{employee.nssfNo || "—"}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Marital Status</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">{employee.maritalStatus ? formatLabel(employee.maritalStatus) : "—"}</p>
          </div>
        </div>
        {isEditing && (
          <p className="text-[10px] text-slate-500 mt-1.5">
            National ID, DOB, gender, blood type, and nationality aren&apos;t editable here — the backend&apos;s PATCH endpoint doesn&apos;t accept them.
          </p>
        )}
      </div>



      {/* Contact & Address */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Contact & Address</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-800/80">
          {isEditing ? (
            <>
              <div>
                <label className={labelCls}>Primary Mobile</label>
                <input className={`${inputCls} font-mono`} value={form.mobilePrimary} onChange={(e) => setForm({ ...form, mobilePrimary: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Secondary Mobile</label>
                <input className={`${inputCls} font-mono`} value={form.mobileSecondary} onChange={(e) => setForm({ ...form, mobileSecondary: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Emergency Contact Name</label>
                <input className={inputCls} value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Emergency Contact Mobile</label>
                <input className={`${inputCls} font-mono`} value={form.emergencyContactMobile} onChange={(e) => setForm({ ...form, emergencyContactMobile: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Address Line 1</label>
                <input className={inputCls} value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Address Line 2</label>
                <input className={inputCls} value={form.addressLine2} onChange={(e) => setForm({ ...form, addressLine2: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>City</label>
                <input className={inputCls} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>State</label>
                <input className={inputCls} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Postal Code</label>
                <input className={`${inputCls} font-mono`} value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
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
                    <p className="font-mono text-slate-900 dark:text-slate-100">{maskPii(employee.mobilePrimary, showUnmasked)}</p>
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
                    <p className="font-mono text-slate-900 dark:text-slate-100">{employee.mobileSecondary ? maskPii(employee.mobileSecondary, showUnmasked) : "—"}</p>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-rose-500 dark:text-rose-400 mt-0.5" />
                <div>
                  <p className="text-[10px] text-slate-500">Emergency Contact</p>
                  {isErased ? (
                    <span className="font-mono text-rose-400 font-bold">[ERASED]</span>
                  ) : (
                    <>
                      <p className="font-medium text-slate-800 dark:text-slate-200">{employee.emergencyContactName}</p>
                      <p className="font-mono text-xs text-rose-600 dark:text-rose-300">{maskPii(employee.emergencyContactMobile, showUnmasked)}</p>
                      {employee.emergencyContactRelationship && (
                        <p className="text-[10px] text-slate-500">Rel: {employee.emergencyContactRelationship}</p>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-2.5 sm:col-span-2">
                <MapPin className="w-4 h-4 text-slate-400 dark:text-slate-500 mt-0.5" />
                <div>
                  <p className="text-[10px] text-slate-500">Residential Address</p>
                  {isErased ? (
                    <span className="font-mono text-rose-400 font-bold">[ERASED]</span>
                  ) : (
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {employee.addressLine1 || employee.currentAddress}
                      {employee.addressLine2 && ` (${employee.addressLine2})`}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Employment Meta */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Employment Meta</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-800/80">
          <div>
            <p className="text-[10px] text-slate-500">Employee Code</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-xs">{employee.empCode}</span>
              <button
                type="button"
                onClick={() => setIsCodeHistoryModalOpen(true)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500 transition-colors"
                title="View Code History"
              >
                <History className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Join Date</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">{formatDate(employee.joinDate)}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Probation End Date</p>
            <p className="font-medium text-amber-600 dark:text-amber-300">{formatDate(employee.probationEndDate)}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Last Contract</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">
              {latestContract?.contractType ? formatLabel(latestContract.contractType) : "—"}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Last Contract End Date</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">
              {latestContract?.toDate ? formatDate(latestContract.toDate) : "—"}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Department</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">{employee.deptName || "—"}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Production Line</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">{employee.lineName || "—"}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Position</p>
            <p className="font-medium text-slate-800 dark:text-slate-200">{employee.position?.name || "—"}</p>
          </div>
        </div>
      </div>

      {/* Employment Extras */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Employment Extras</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-800/80">
          {isEditing ? (
            <>
              <div>
                <label className={labelCls}>Labor Book No</label>
                <input className={`${inputCls} font-mono`} value={form.laborBookNo} onChange={(e) => setForm({ ...form, laborBookNo: e.target.value })} />
              </div>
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
                <label className={labelCls}>Currency</label>
                <input
                  className={`${inputCls} font-mono uppercase`}
                  maxLength={3}
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Reports To (Supervisor)</label>
                <select className={inputCls} value={form.reportsToId} onChange={(e) => setForm({ ...form, reportsToId: e.target.value })}>
                  <option value="">— None —</option>
                  {supervisorOptions.data?.employees
                    .filter((e) => e.id !== employee.id)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.lastName} {e.firstName} ({e.empCode})
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex items-end pb-1.5">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.hazardousDutyFlag}
                    onChange={(e) => setForm({ ...form, hazardousDutyFlag: e.target.checked })}
                    className="rounded text-rose-500"
                  />
                  Hazardous Duty
                </label>
              </div>
            </>
          ) : (
            <>
              <div>
                <p className="text-[10px] text-slate-500">Labor Book No</p>
                <p className="font-mono text-slate-800 dark:text-slate-200">{employee.laborBookNo || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Pay Frequency</p>
                <p className="font-medium text-slate-800 dark:text-slate-200">{employee.payFrequency || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Currency</p>
                <p className="font-mono text-slate-800 dark:text-slate-200">{employee.currency || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Reports To</p>
                <p className="font-medium text-slate-800 dark:text-slate-200">{employee.supervisorName || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Hazardous Duty</p>
                {employee.hazardousDutyFlag ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                    <AlertTriangle className="w-3 h-3" /> YES
                  </span>
                ) : (
                  <span className="text-slate-500">No</span>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {isEditing && (
        <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-800/80 space-y-3">
          <div>
            <label className={labelCls}>Change Reason (required, audit-logged)</label>
            <textarea
              rows={2}
              value={form.changeReason}
              onChange={(e) => setForm({ ...form, changeReason: e.target.value })}
              placeholder="e.g. Corrected mobile number after employee reported a typo"
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
          {error && <p className="text-xs text-rose-500 dark:text-rose-400">{error}</p>}
          <div className="flex items-center justify-end gap-2">
            <button onClick={cancelEdit} className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded text-xs transition-colors font-medium">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={patchMutation.isPending || !form.changeReason.trim()}
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded text-xs font-semibold transition-colors"
            >
              {patchMutation.isPending ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      )}

      {/* Biometric Status */}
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
        <span className={`px-2.5 py-1 rounded font-mono text-[10px] border ${
          employee.biometricMethod
            ? `${themeConfig.badgeBg} ${themeConfig.badgeText} ${themeConfig.badgeBorder}`
            : "bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700"
        }`}>
          {employee.biometricMethod ? "ENROLLED" : "UNENROLLED"}
        </span>
      </div>

      {/* Code History Modal */}
      {isCodeHistoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl p-4 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-blue-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Employee Code & Badge History</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCodeHistoryModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <CodeHistoryPanel history={codeHistory} currentCode={employee.empCode} />
          </div>
        </div>
      )}
    </div>
  );
}
