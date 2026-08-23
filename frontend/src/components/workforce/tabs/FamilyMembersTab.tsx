"use client";

import React, { useState } from "react";
import { Employee } from "@/types/workforce";
import { formatDate } from "@/lib/utils";
import {
  Users,
  UserPlus,
  Heart,
  Baby,
  Home,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  X,
  Phone,
  Briefcase,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { useEmployeeFamilyQuery } from "@/hooks/useEmployeeSubResources";
import {
  useCreateFamilyMemberMutation,
  usePatchFamilyMemberMutation,
  useDeleteFamilyMemberMutation,
} from "@/hooks/useEmployeeMutations";
import { EmployeeFamilyMemberDTO, CreateFamilyMemberRequest } from "@/lib/api/types";

const FAMILY_TYPES: { value: "FATHER" | "MOTHER" | "SPOUSE" | "CHILD"; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: "SPOUSE", label: "Spouse (ប្តី/ប្រពន្ធ / 配偶)", icon: Heart },
  { value: "CHILD", label: "Child (កូន / 子女)", icon: Baby },
  { value: "FATHER", label: "Father (ឪពុក / 父亲)", icon: Users },
  { value: "MOTHER", label: "Mother (ម្តាយ / 母亲)", icon: Users },
];

function calculateChildAge(dobStr?: string): number | null {
  if (!dobStr) return null;
  const dob = new Date(dobStr);
  if (isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

const inputCls =
  "w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 transition-colors";
const labelCls = "text-[11px] text-slate-600 dark:text-slate-400 block mb-1 font-medium";

export default function FamilyMembersTab({ employee }: { employee: Employee }) {
  const { themeConfig } = useThemeConfig();
  const role = useUserRole();
  const canEdit = hasPermission(role, "employees:edit") && employee.status !== "TERMINATED";

  const { data: familyMembers, isLoading, isError, error } = useEmployeeFamilyQuery(employee.id);
  const createMutation = useCreateFamilyMemberMutation();
  const patchMutation = usePatchFamilyMemberMutation();
  const deleteMutation = useDeleteFamilyMemberMutation();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<EmployeeFamilyMemberDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useScrollLock(isModalOpen);

  const [form, setForm] = useState<CreateFamilyMemberRequest>({
    family_type: "SPOUSE",
    name: "",
    other_name: "",
    date_of_birth: "",
    telephone: "",
    job: "",
    is_living_together: true,
    is_tax_dependent: true,
  });
  const [formError, setFormError] = useState("");

  const openCreateModal = () => {
    setEditingMember(null);
    setForm({
      family_type: "SPOUSE",
      name: "",
      other_name: "",
      date_of_birth: "",
      telephone: "",
      job: "",
      is_living_together: true,
      is_tax_dependent: true,
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const openEditModal = (member: EmployeeFamilyMemberDTO) => {
    setEditingMember(member);
    setForm({
      family_type: member.family_type,
      name: member.name,
      other_name: member.other_name || "",
      date_of_birth: member.date_of_birth || "",
      telephone: member.telephone || "",
      job: member.job || "",
      is_living_together: member.is_living_together,
      is_tax_dependent: member.is_tax_dependent,
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError("Family member name is required.");
      return;
    }
    setFormError("");

    if (editingMember) {
      patchMutation.mutate(
        {
          employeeId: employee.id,
          familyId: editingMember.id,
          payload: {
            family_type: form.family_type,
            name: form.name.trim(),
            other_name: form.other_name?.trim() || undefined,
            date_of_birth: form.date_of_birth || undefined,
            telephone: form.telephone?.trim() || undefined,
            job: form.job?.trim() || undefined,
            is_living_together: form.is_living_together,
            is_tax_dependent: form.is_tax_dependent,
          },
        },
        {
          onSuccess: () => setIsModalOpen(false),
          onError: (err) => setFormError(err.message || "Failed to update family member."),
        }
      );
    } else {
      createMutation.mutate(
        {
          employeeId: employee.id,
          payload: {
            family_type: form.family_type,
            name: form.name.trim(),
            other_name: form.other_name?.trim() || undefined,
            date_of_birth: form.date_of_birth || undefined,
            telephone: form.telephone?.trim() || undefined,
            job: form.job?.trim() || undefined,
            is_living_together: form.is_living_together,
            is_tax_dependent: form.is_tax_dependent,
          },
        },
        {
          onSuccess: () => setIsModalOpen(false),
          onError: (err) => setFormError(err.message || "Failed to add family member."),
        }
      );
    }
  };

  const handleDelete = (familyId: string) => {
    deleteMutation.mutate(
      { employeeId: employee.id, familyId },
      {
        onSuccess: () => setDeletingId(null),
      }
    );
  };

  const members = familyMembers || [];
  const taxDependentsCount = members.filter((m) => m.is_tax_dependent).length;
  const childrenCount = members.filter((m) => m.family_type === "CHILD").length;
  const spouseMember = members.find((m) => m.family_type === "SPOUSE");

  return (
    <div className="space-y-6 text-xs text-slate-700 dark:text-slate-300">
      {/* Header & Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Total Family</p>
          <div className="flex items-center gap-2 mt-1">
            <Users className={`w-4 h-4 ${themeConfig.textAccent}`} />
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{members.length}</p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Tax Dependents</p>
          <div className="flex items-center gap-2 mt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{taxDependentsCount}</p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Children Count</p>
          <div className="flex items-center gap-2 mt-1">
            <Baby className="w-4 h-4 text-purple-500" />
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{childrenCount}</p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Spouse Status</p>
          <div className="flex items-center gap-2 mt-1">
            <Heart className="w-4 h-4 text-rose-500" />
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {spouseMember ? spouseMember.name : "None registered"}
            </p>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
            Family Members & Tax Dependents
          </h3>
          <p className="text-[11px] text-slate-500">
            Registered family members, living together status, and child date of birth used for statutory salary tax deduction.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Family Member</span>
          </button>
        )}
      </div>

      {/* Loading & Error States */}
      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          <p className="text-xs">Loading family records...</p>
        </div>
      )}

      {isError && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <p className="text-xs">Failed to load family members: {error?.message || "Unknown error"}</p>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !isError && members.length === 0 && (
        <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 p-8">
          <Users className="w-10 h-10 mx-auto text-slate-400 dark:text-slate-600 mb-3" />
          <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">No Family Members Registered</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
            Register spouse, children, or parents to automatically calculate Cambodian salary tax dependent allowances.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add First Family Member</span>
            </button>
          )}
        </div>
      )}

      {/* Family Members Grid */}
      {!isLoading && !isError && members.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {members.map((member) => {
            const typeConfig = FAMILY_TYPES.find((t) => t.value === member.family_type) || FAMILY_TYPES[0];
            const TypeIcon = typeConfig.icon;
            const childAge = member.family_type === "CHILD" ? calculateChildAge(member.date_of_birth) : null;

            return (
              <div
                key={member.id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                {/* Top Row: Type & Actions */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
                      <TypeIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {member.name}
                        {member.other_name && (
                          <span className="text-xs font-normal text-slate-500 ml-1.5">
                            ({member.other_name})
                          </span>
                        )}
                      </h4>
                      <p className="text-[10px] text-slate-500 font-medium">{typeConfig.label}</p>
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(member)}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500 transition-colors"
                        title="Edit family member"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(member.id)}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-500 transition-colors"
                        title="Delete family member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  {/* Date of Birth & Age */}
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      DOB:{" "}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {member.date_of_birth ? formatDate(member.date_of_birth) : "—"}
                      </strong>
                      {childAge !== null && (
                        <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 font-medium">
                          {childAge} yrs
                        </span>
                      )}
                    </span>
                  </div>

                  {/* Occupation / Job */}
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      Job:{" "}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {member.job || "Dependent / None"}
                      </strong>
                    </span>
                  </div>

                  {/* Telephone */}
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono">
                      {member.telephone || "—"}
                    </span>
                  </div>

                  {/* Living Together */}
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Home className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      Live Together:{" "}
                      <strong className={member.is_living_together ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500"}>
                        {member.is_living_together ? "Yes" : "No"}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Tax Relief Pill */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <span className="text-[10px] text-slate-500">Tax Relief Status</span>
                  {member.is_tax_dependent ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Eligible Tax Dependent</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700 text-[10px] font-medium">
                      <XCircle className="w-3 h-3" />
                      <span>Non-Dependent</span>
                    </span>
                  )}
                </div>

                {/* Delete Confirmation in Card */}
                {deletingId === member.id && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg space-y-2">
                    <p className="text-xs text-rose-600 dark:text-rose-300 font-semibold">
                      Delete family record for {member.name}?
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 rounded bg-slate-200 dark:bg-slate-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(member.id)}
                        disabled={deleteMutation.isPending}
                        className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded"
                      >
                        {deleteMutation.isPending ? "Deleting..." : "Confirm Delete"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Family Member Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] overflow-hidden shadow-2xl flex flex-col animate-in zoom-in-95 duration-150">
            {/* Banded Header */}
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                  <Users className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {editingMember ? "Edit Family Member" : "Add Family Member"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              {formError && (
                <p className="text-xs text-rose-500 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2 rounded border border-rose-200 dark:border-rose-800">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Family Member Type */}
                <div>
                  <label className={labelCls}>Family Member Type (ទំនាក់ទំនង / 关系)</label>
                  <select
                    className={inputCls}
                    value={form.family_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        family_type: e.target.value as CreateFamilyMemberRequest["family_type"],
                      })
                    }
                  >
                    {FAMILY_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Date of Birth */}
                <div>
                  <label className={labelCls}>Date of Birth (ថ្ងៃខែឆ្នាំកំណើត / 出生日期)</label>
                  <input
                    type="date"
                    className={inputCls}
                    value={form.date_of_birth}
                    onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                  />
                </div>

                {/* Primary Full Name */}
                <div>
                  <label className={labelCls}>Full Name (ឈ្មោះ / 姓名)</label>
                  <input
                    className={inputCls}
                    placeholder="e.g. Sok Vanna"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>

                {/* Other / Native Name */}
                <div>
                  <label className={labelCls}>Khmer / Chinese Name (ឈ្មោះជាភាសាជាតិ / 别名)</label>
                  <input
                    className={inputCls}
                    placeholder="e.g. សុខ វណ្ណា"
                    value={form.other_name}
                    onChange={(e) => setForm({ ...form, other_name: e.target.value })}
                  />
                </div>

                {/* Telephone */}
                <div>
                  <label className={labelCls}>Telephone (លេខទូរស័ព្ទ / 电话)</label>
                  <input
                    className={`${inputCls} font-mono`}
                    placeholder="e.g. 012 345 678"
                    value={form.telephone}
                    onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                  />
                </div>

                {/* Occupation / Job */}
                <div>
                  <label className={labelCls}>Occupation / Job (មុខរបរ / 职业)</label>
                  <input
                    className={inputCls}
                    placeholder="e.g. Housewife, Student, Farmer"
                    value={form.job}
                    onChange={(e) => setForm({ ...form, job: e.target.value })}
                  />
                </div>
              </div>

              {/* Tax & Living Status Checkboxes */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_living_together"
                    checked={form.is_living_together}
                    onChange={(e) => setForm({ ...form, is_living_together: e.target.checked })}
                    className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="is_living_together" className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                    Lives together with employee (រស់នៅជាមួយគ្នា / 同住) — required for spouse tax allowance
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_tax_dependent"
                    checked={form.is_tax_dependent}
                    onChange={(e) => setForm({ ...form, is_tax_dependent: e.target.checked })}
                    className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="is_tax_dependent" className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                    Qualifies as statutory tax deduction dependent (បន្ទុកពន្ធ / 享受税收减免)
                  </label>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || patchMutation.isPending}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
                >
                  {createMutation.isPending || patchMutation.isPending
                    ? "Saving..."
                    : editingMember
                    ? "Save Changes"
                    : "Add Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
