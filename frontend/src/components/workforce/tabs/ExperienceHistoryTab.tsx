"use client";

import React, { useEffect, useState } from "react";
import { Employee } from "@/types/workforce";
import {
  Briefcase,
  Building2,
  CalendarRange,
  Award,
  Layers,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { useEmployeeJobHistoryQuery } from "@/hooks/useEmployeeSubResources";
import {
  useCreateJobHistoryMutation,
  usePatchJobHistoryMutation,
  useDeleteJobHistoryMutation,
} from "@/hooks/useEmployeeMutations";
import { EmployeeJobHistoryDTO, CreateJobHistoryRequest } from "@/lib/api/types";
import { fetchPositions, fetchSkills, PositionDTO, SkillDTO } from "@/lib/api/masterData";
import Modal from "@/components/ui/Modal";

const inputCls =
  "w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
const labelCls = "text-[11px] text-slate-600 dark:text-slate-400 block mb-1 font-medium";

export default function ExperienceHistoryTab({ employee }: { employee: Employee }) {
  const role = useUserRole();
  const canEdit = hasPermission(role, "employees:edit") && employee.status !== "TERMINATED";

  const { data: jobHistory, isLoading, isError, error } = useEmployeeJobHistoryQuery(employee.id);
  const createMutation = useCreateJobHistoryMutation();
  const patchMutation = usePatchJobHistoryMutation();
  const deleteMutation = useDeleteJobHistoryMutation();

  const [positionsList, setPositionsList] = useState<PositionDTO[]>([]);
  const [skillsList, setSkillsList] = useState<SkillDTO[]>([]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<EmployeeJobHistoryDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [form, setForm] = useState<CreateJobHistoryRequest>({
    company_name: "",
    employment_year: "",
    position_id: "",
    skill_id: "",
  });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (isModalOpen) {
      fetchPositions().then(setPositionsList).catch(() => setPositionsList([]));
      fetchSkills().then(setSkillsList).catch(() => setSkillsList([]));
    }
  }, [isModalOpen]);

  const openCreateModal = () => {
    setEditingEntry(null);
    setForm({ company_name: "", employment_year: "", position_id: "", skill_id: "" });
    setFormError("");
    setIsModalOpen(true);
  };

  const openEditModal = (entry: EmployeeJobHistoryDTO) => {
    setEditingEntry(entry);
    setForm({
      company_name: entry.company_name,
      employment_year: entry.employment_year || "",
      position_id: entry.position?.id || "",
      skill_id: entry.skill?.id || "",
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company_name.trim()) {
      setFormError("Company / employer name is required.");
      return;
    }
    setFormError("");

    if (editingEntry) {
      // Backend's job-history PATCH only accepts company_name/employment_year — position/skill are
      // set once at creation, so they aren't sent here.
      patchMutation.mutate(
        {
          employeeId: employee.id,
          jobHistoryId: editingEntry.id,
          payload: {
            company_name: form.company_name.trim(),
            employment_year: form.employment_year?.trim() || undefined,
          },
        },
        {
          onSuccess: () => setIsModalOpen(false),
          onError: (err) => setFormError(err.message || "Failed to update experience entry."),
        }
      );
    } else {
      createMutation.mutate(
        {
          employeeId: employee.id,
          payload: {
            company_name: form.company_name.trim(),
            employment_year: form.employment_year?.trim() || undefined,
            position_id: form.position_id || undefined,
            skill_id: form.skill_id || undefined,
          },
        },
        {
          onSuccess: () => setIsModalOpen(false),
          onError: (err) => setFormError(err.message || "Failed to add experience entry."),
        }
      );
    }
  };

  const handleDelete = (jobHistoryId: string) => {
    deleteMutation.mutate(
      { employeeId: employee.id, jobHistoryId },
      { onSuccess: () => setDeletingId(null) }
    );
  };

  const entries = jobHistory || [];

  return (
    <div className="space-y-6 text-xs text-slate-700 dark:text-slate-300">
      {/* Action Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-blue-500" />
            Experience History
          </h3>
          <p className="text-[11px] text-slate-500">
            Prior employers and positions held before joining, for reference during evaluations and reviews.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Add Experience</span>
          </button>
        )}
      </div>

      {/* Loading & Error States */}
      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          <p className="text-xs">Loading experience history…</p>
        </div>
      )}

      {isError && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <p className="text-xs">Failed to load experience history: {error?.message || "Unknown error"}</p>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !isError && entries.length === 0 && (
        <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 p-8">
          <Briefcase className="w-10 h-10 mx-auto text-slate-400 dark:text-slate-600 mb-3" />
          <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">No experience history recorded</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
            Add prior employers and positions this employee held before joining.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Add Experience</span>
            </button>
          )}
        </div>
      )}

      {/* Experience Table */}
      {!isLoading && !isError && entries.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-mono font-semibold tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2.5">Company / Employer</th>
                <th className="px-3 py-2.5">Employment Period</th>
                <th className="px-3 py-2.5">Position Held</th>
                <th className="px-3 py-2.5">Skill</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-slate-950/40">
              {entries.map((entry) => {
                const isDeleting = deletingId === entry.id;

                if (isDeleting) {
                  return (
                    <tr key={entry.id} className="bg-rose-50/80 dark:bg-rose-950/40 border-y border-rose-200 dark:border-rose-800">
                      <td colSpan={5} className="px-3 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-medium text-xs">
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                            <span>
                              Delete experience entry for <strong>{entry.company_name}</strong>?
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDeletingId(null)}
                              className="px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(entry.id)}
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
                  <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                          <Building2 className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{entry.company_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                        <CalendarRange className="w-3.5 h-3.5 text-slate-400" />
                        {entry.employment_year || "—"}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      {entry.position ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-medium">
                          <Layers className="w-3 h-3" />
                          {entry.position.name}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {entry.skill ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 text-[10px] font-medium">
                          <Award className="w-3 h-3" />
                          {entry.skill.name}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {canEdit && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(entry)}
                            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors cursor-pointer"
                            title="Edit experience entry"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingId(entry.id)}
                            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                            title="Delete experience entry"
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

      {/* Add / Edit Experience Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingEntry ? "Edit Experience Entry" : "Add Experience Entry"}
        subtitle={`${employee.lastName || ""} ${employee.firstName || ""}`.trim() || employee.empCode}
        icon={<Briefcase className="w-4 h-4" />}
        size="fit"
        className="sm:w-[480px]"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-3.5 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={createMutation.isPending || patchMutation.isPending}
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              {(createMutation.isPending || patchMutation.isPending) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {createMutation.isPending || patchMutation.isPending
                  ? "Saving..."
                  : editingEntry
                  ? "Save Changes"
                  : "Add Entry"}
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
            <div>
              <label className={labelCls}>Company / Employer Name</label>
              <input
                className={inputCls}
                placeholder="e.g. Sunrise Garment Manufacturing Co."
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>Employment Period</label>
              <input
                className={inputCls}
                placeholder="e.g. 2018 - 2020"
                value={form.employment_year}
                onChange={(e) => setForm({ ...form, employment_year: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>
                Position Held{editingEntry ? " (set at creation, not editable)" : ""}
              </label>
              <select
                className={inputCls}
                value={form.position_id}
                disabled={!!editingEntry}
                onChange={(e) => setForm({ ...form, position_id: e.target.value })}
              >
                <option value="">— None —</option>
                {positionsList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>
                Skill{editingEntry ? " (set at creation, not editable)" : ""}
              </label>
              <select
                className={inputCls}
                value={form.skill_id}
                disabled={!!editingEntry}
                onChange={(e) => setForm({ ...form, skill_id: e.target.value })}
              >
                <option value="">— None —</option>
                {skillsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
