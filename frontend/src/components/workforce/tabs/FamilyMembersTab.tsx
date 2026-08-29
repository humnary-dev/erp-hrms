"use client";

import React, { useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useLocale } from "@/i18n/provider";
import { Employee } from "@/types/workforce";
import { formatDate, maskPii } from "@/lib/utils";
import {
  Users,
  UserPlus,
  Heart,
  Baby,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Eye,
  EyeOff,
} from "lucide-react";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { useEmployeeFamilyQuery } from "@/hooks/useEmployeeSubResources";
import {
  useCreateFamilyMemberMutation,
  usePatchFamilyMemberMutation,
  useDeleteFamilyMemberMutation,
} from "@/hooks/useEmployeeMutations";
import { EmployeeFamilyMemberDTO, CreateFamilyMemberRequest } from "@/lib/api/types";
import Modal from "@/components/ui/Modal";
import PhoneInput from "@/components/ui/PhoneInput";
import { isValidPhone } from "@/lib/phone";
import { calculateFamilyMemberAge, childExceedsTaxDependentCutoff, DEFAULT_CHILD_TAX_DEPENDENT_MAX_AGE } from "@/lib/familyAge";
import { fetchPlantChildTaxDependentSetting } from "@/lib/api/plants";
import { useQuery } from "@tanstack/react-query";

// Family types powered by i18n — use getFamilyTypes(t, showEnglishTag)
function getFamilyTypes(t: (key: string) => string, showEnglishTag: boolean): { value: "FATHER" | "MOTHER" | "SPOUSE" | "CHILD"; label: string; icon: React.ComponentType<{ className?: string }> }[] {
  const tag = (en: string) => showEnglishTag ? ` (${en})` : "";
  return [
    { value: "SPOUSE", label: t("SPOUSE") + tag("Spouse"), icon: Heart },
    { value: "CHILD", label: t("CHILD") + tag("Child"), icon: Baby },
    { value: "FATHER", label: t("FATHER") + tag("Father"), icon: Users },
    { value: "MOTHER", label: t("MOTHER") + tag("Mother"), icon: Users },
  ];
}

import { EnglishTag } from "@/i18n/EnglishTag";
import DateInput from "@/components/ui/DateInput";

const inputCls =
  "w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 transition-colors";
const labelCls = "text-[11px] text-slate-600 dark:text-slate-400 block mb-1 font-medium";

export default function FamilyMembersTab({ employee }: { employee: Employee }) {
  const { themeConfig } = useThemeConfig();
  const tCommon = useTranslations("common");
  const tFamily = useTranslations("family");
  const tLabels = useTranslations("family.labels");
  const tFamilyType = useTranslations("family.types");
  const { showEnglishTag } = useLocale();
  const familyTypes = useMemo(() => getFamilyTypes(tFamilyType, showEnglishTag), [tFamilyType, showEnglishTag]);
  const role = useUserRole();
  const canEdit = hasPermission(role, "employees:edit") && employee.status !== "TERMINATED";

  const { data: familyMembers, isLoading, isError, error } = useEmployeeFamilyQuery(employee.id);
  const plantMaxAgeQuery = useQuery({
    queryKey: ["plant-child-tax-dependent", employee.plantId],
    queryFn: () => fetchPlantChildTaxDependentSetting(employee.plantId!),
    enabled: Boolean(employee.plantId),
  });
  const taxDependentMaxAge = plantMaxAgeQuery.data?.max_age ?? DEFAULT_CHILD_TAX_DEPENDENT_MAX_AGE;
  const createMutation = useCreateFamilyMemberMutation();
  const patchMutation = usePatchFamilyMemberMutation();
  const deleteMutation = useDeleteFamilyMemberMutation();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<EmployeeFamilyMemberDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showUnmasked, setShowUnmasked] = useState(false);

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
    if (form.telephone && form.telephone.trim() && !isValidPhone(form.telephone, false)) {
      setFormError("Telephone must be a valid phone number (6–16 digits).");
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
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">{tFamily("totalFamily")}</p>
          <div className="flex items-center gap-2 mt-1">
            <Users className={`w-4 h-4 ${themeConfig.textAccent}`} />
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{members.length}</p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">{tFamily("taxDependents")}</p>
          <div className="flex items-center gap-2 mt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{taxDependentsCount}</p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">{tFamily("childrenCount")}</p>
          <div className="flex items-center gap-2 mt-1">
            <Baby className="w-4 h-4 text-purple-500" />
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{childrenCount}</p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">{tFamily("spouseStatus")}</p>
          <div className="flex items-center gap-2 mt-1">
            <Heart className="w-4 h-4 text-rose-500" />
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {spouseMember ? spouseMember.name : tFamily("noneRegistered")}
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowUnmasked(!showUnmasked)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-medium transition-colors cursor-pointer"
          >
            {showUnmasked ? <EyeOff className="w-3.5 h-3.5 text-amber-500" /> : <Eye className={`w-3.5 h-3.5 ${themeConfig.textAccent}`} />}
            <span>{showUnmasked ? "Mask PII" : "Unmask PII"}</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={openCreateModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{tFamily("addFamilyMember")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Loading & Error States */}
      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          <p className="text-xs">{tFamily("loadingFamilyRecords")}</p>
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
          <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{tFamily("noFamilyMembersRegistered")}</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
            Register spouse, children, or parents to automatically calculate Cambodian salary tax dependent allowances.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{tFamily("addFamilyMember")}</span>
            </button>
          )}
        </div>
      )}

      {/* Family Members Table */}
      {!isLoading && !isError && members.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-mono font-semibold tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2.5">
                  {tLabels("familyMemberType")}
                  <EnglishTag text="Relationship" />
                </th>
                <th className="px-3 py-2.5">
                  {tLabels("fullName")}
                  <EnglishTag text="Name" />
                </th>
                <th className="px-3 py-2.5">
                  {tLabels("dateOfBirthFamily")}
                  <EnglishTag text="DOB & Age" />
                </th>
                <th className="px-3 py-2.5">
                  {tLabels("occupationJob")}
                  <EnglishTag text="Occupation" />
                </th>
                <th className="px-3 py-2.5">
                  {tLabels("telephone")}
                  <EnglishTag text="Telephone" />
                </th>
                <th className="px-3 py-2.5">
                  {tLabels("livesTogether")}
                  <EnglishTag text="Living Together" />
                </th>
                <th className="px-3 py-2.5">
                  {tFamily("taxDependents")}
                  <EnglishTag text="Tax Relief" />
                </th>
                <th className="px-3 py-2.5 text-right">
                  {tCommon("action") || "Action"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-slate-950/40">
              {members.map((member) => {
                const typeConfig = familyTypes.find((t) => t.value === member.family_type) || familyTypes[0];
                const TypeIcon = typeConfig.icon;
                const childAge = member.family_type === "CHILD" ? calculateFamilyMemberAge(member.date_of_birth) : null;
                const exceedsCutoff = childExceedsTaxDependentCutoff(
                  member.family_type,
                  member.is_tax_dependent,
                  member.date_of_birth,
                  taxDependentMaxAge
                );
                const isDeleting = deletingId === member.id;

                if (isDeleting) {
                  return (
                    <tr
                      key={member.id}
                      className="bg-rose-50/80 dark:bg-rose-950/40 border-y border-rose-200 dark:border-rose-800"
                    >
                      <td colSpan={8} className="px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-medium text-xs">
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                            <span>
                              Delete family member record for <strong>{member.name}</strong>?
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDeletingId(null)}
                              className="px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              {tCommon("cancel")}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(member.id)}
                              disabled={deleteMutation.isPending}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-md transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-xs cursor-pointer"
                            >
                              {deleteMutation.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                              <span>{deleteMutation.isPending ? "Deleting..." : "Confirm Delete"}</span>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={member.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {/* Relationship / Type */}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                          <TypeIcon className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {typeConfig.label}
                        </span>
                      </div>
                    </td>

                    {/* Name */}
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {member.name}
                      </div>
                      {member.other_name && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          ({member.other_name})
                        </div>
                      )}
                    </td>

                    {/* Date of Birth & Age */}
                    <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-800 dark:text-slate-200">
                          {member.date_of_birth ? formatDate(member.date_of_birth) : "—"}
                        </span>
                        {childAge !== null && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 font-medium">
                            {childAge} yrs
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Job / Occupation */}
                    <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                      {member.job || "—"}
                    </td>

                    {/* Telephone */}
                    <td className="px-3 py-2.5 font-mono whitespace-nowrap text-slate-800 dark:text-slate-200">
                      {member.telephone ? maskPii(member.telephone, showUnmasked) : "—"}
                    </td>

                    {/* Living Together */}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          member.is_living_together
                            ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {member.is_living_together ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span>Yes</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3 text-slate-400" />
                            <span>No</span>
                          </>
                        )}
                      </span>
                    </td>

                    {/* Tax Relief Status */}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {member.is_tax_dependent ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{tFamily("eligibleTaxDependent")}</span>
                          </span>
                          {exceedsCutoff && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-semibold">
                              <AlertCircle className="w-3 h-3" />
                              <span>{tFamily("exceedsAgeCutoffWarning", { maxAge: taxDependentMaxAge })}</span>
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[10px] font-medium">
                          <XCircle className="w-3 h-3" />
                          <span>{tFamily("nonDependent")}</span>
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {canEdit && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(member)}
                            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors cursor-pointer"
                            title="Edit family member"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingId(member.id)}
                            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                            title="Delete family member"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Family Member Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingMember ? tFamily("editFamilyMember") : tFamily("addFamilyMember")}
        subtitle={`${employee.lastName || ""} ${employee.firstName || ""}`.trim() || employee.empCode}
        icon={<Users className="w-4 h-4" />}
        size="fit"
        className="sm:w-[480px]"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-3.5 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              {tCommon("cancel")}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={createMutation.isPending || patchMutation.isPending}
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              {(createMutation.isPending || patchMutation.isPending) && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>
                {createMutation.isPending || patchMutation.isPending
                  ? tCommon("saving")
                  : editingMember
                  ? tFamily("saveChanges")
                  : tFamily("addMember")}
              </span>
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {formError && (
            <p className="text-xs text-rose-500 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2 rounded border border-rose-200 dark:border-rose-800">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3">
            {/* Family Member Type */}
            <div>
              <label className={labelCls}>{tLabels("familyMemberType")}</label>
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
                {familyTypes.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Date of Birth */}
            <div>
              <label className={labelCls}>{tLabels("dateOfBirthFamily")}</label>
              <DateInput
                className={inputCls}
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              />
            </div>

            {/* Primary Full Name */}
            <div>
              <label className={labelCls}>{tLabels("fullName")}</label>
              <input
                className={inputCls}
                placeholder="e.g. Sok Vanna"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            {/* Other / Native Name */}
            <div>
              <label className={labelCls}>{tLabels("khmerChineseName")}</label>
              <input
                className={inputCls}
                placeholder="e.g. សុខ វណ្ណា"
                value={form.other_name}
                onChange={(e) => setForm({ ...form, other_name: e.target.value })}
              />
            </div>

            {/* Telephone */}
            <div>
              <label className={labelCls}>{tLabels("telephone")}</label>
              <PhoneInput
                className={`${inputCls} font-mono`}
                placeholder="e.g. 012 345 678"
                value={form.telephone || ""}
                onChange={(val) => setForm({ ...form, telephone: val })}
              />
            </div>

            {/* Occupation / Job */}
            <div>
              <label className={labelCls}>{tLabels("occupationJob")}</label>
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
                className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <label htmlFor="is_living_together" className="text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
                {tLabels("livesTogether")}{tLabels("livesTogetherContext")}
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_tax_dependent"
                checked={form.is_tax_dependent}
                onChange={(e) => setForm({ ...form, is_tax_dependent: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <label htmlFor="is_tax_dependent" className="text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
                {tLabels("taxDependent")}
              </label>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
