"use client";

import React, { useState } from "react";
import { BookOpen, CheckCircle, Pencil, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import {
  useCreateTrainingProgrammeMutation,
  useDeleteTrainingProgrammeMutation,
  useTrainingProgrammesSettingsQuery,
  useUpdateTrainingProgrammeMutation,
} from "@/hooks/useTraining";
import { useConfirm } from "@/hooks/useConfirmDialog";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { TrainingProgrammeDTO } from "@/lib/api/types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const inputCls =
  "w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500";

export default function TrainingProgrammeSettingsModal({ isOpen, onClose }: Props) {
  const { themeConfig } = useThemeConfig();
  const confirm = useConfirm();

  useScrollLock(isOpen);

  const programmesQuery = useTrainingProgrammesSettingsQuery(isOpen);
  const createProgramme = useCreateTrainingProgrammeMutation();
  const updateProgramme = useUpdateTrainingProgrammeMutation();
  const deleteProgramme = useDeleteTrainingProgrammeMutation();

  const programmes = programmesQuery.data ?? [];

  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  if (!isOpen) return null;

  const flashSuccess = (message: string) => {
    setFeedback({ type: "success", message });
    setTimeout(() => setFeedback(null), 3000);
  };

  const flashError = (message: string) => {
    setFeedback({ type: "error", message });
  };

  const handleAdd = () => {
    const name = newName.trim();
    if (!name) {
      flashError("Programme name is required.");
      return;
    }
    createProgramme.mutate(
      { name, category: newCategory.trim() || undefined },
      {
        onSuccess: () => {
          setNewName("");
          setNewCategory("");
          flashSuccess("Training programme added.");
        },
        onError: (err) => flashError(err instanceof Error ? err.message : "Failed to add programme."),
      }
    );
  };

  const startEdit = (p: TrainingProgrammeDTO) => {
    setEditingId(p.id);
    setEditName(p.name);
    setEditCategory(p.category ?? "");
  };

  const saveEdit = () => {
    if (!editingId) return;
    const name = editName.trim();
    if (!name) {
      flashError("Programme name is required.");
      return;
    }
    updateProgramme.mutate(
      { id: editingId, data: { name, category: editCategory.trim() } },
      {
        onSuccess: () => {
          setEditingId(null);
          flashSuccess("Training programme updated.");
        },
        onError: (err) => flashError(err instanceof Error ? err.message : "Failed to update programme."),
      }
    );
  };

  const handleDeactivate = async (p: TrainingProgrammeDTO) => {
    const ok = await confirm({
      title: "Deactivate Programme",
      message: `Deactivate "${p.name}"? It will no longer appear in session scheduling or filters, but past sessions will keep their reference.`,
      confirmLabel: "Deactivate",
      danger: true,
    });
    if (!ok) return;
    deleteProgramme.mutate(p.id, {
      onSuccess: () => flashSuccess("Training programme deactivated."),
      onError: (err) => flashError(err instanceof Error ? err.message : "Failed to deactivate programme."),
    });
  };

  const handleReactivate = (p: TrainingProgrammeDTO) => {
    updateProgramme.mutate(
      { id: p.id, data: { is_active: true } },
      {
        onSuccess: () => flashSuccess("Training programme reactivated."),
        onError: (err) => flashError(err instanceof Error ? err.message : "Failed to reactivate programme."),
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-[95vw] sm:w-[85vw] lg:w-[55vw] max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${themeConfig.bgButton} text-white`}>
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Training Programmes</h2>
              <p className="text-[11px] text-slate-500">
                Create and manage programmes used when scheduling training sessions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-700 dark:text-slate-300">
          <div className="flex flex-wrap gap-2 items-end bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex-1 min-w-[140px]">
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Fire Safety Induction"
                className={inputCls}
                maxLength={120}
              />
            </div>
            <div className="flex-1 min-w-[120px]">
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Category</label>
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Optional"
                className={inputCls}
                maxLength={60}
              />
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={createProgramme.isPending}
              className={`px-3 py-1.5 rounded-lg text-white font-semibold ${themeConfig.bgButton} flex items-center gap-1 disabled:opacity-50`}
            >
              <Plus className="w-3.5 h-3.5" /> Add Programme
            </button>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[10px] uppercase">
                <tr>
                  <th className="p-2">Name</th>
                  <th className="p-2">Category</th>
                  <th className="p-2">Status</th>
                  <th className="p-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {programmesQuery.isLoading ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center font-mono text-slate-400">
                      Loading...
                    </td>
                  </tr>
                ) : programmes.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-slate-500 dark:text-slate-400">
                      No programmes yet. Add one above to get started.
                    </td>
                  </tr>
                ) : (
                  programmes.map((p) => {
                    const isActive = p.is_active !== false;
                    const isEditing = editingId === p.id;
                    return (
                      <tr key={p.id} className={!isActive ? "opacity-60" : undefined}>
                        {isEditing ? (
                          <>
                            <td className="p-2">
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className={`${inputCls} max-w-[220px]`}
                                maxLength={120}
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="text"
                                value={editCategory}
                                onChange={(e) => setEditCategory(e.target.value)}
                                className={`${inputCls} max-w-[160px]`}
                                maxLength={60}
                              />
                            </td>
                            <td className="p-2">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  isActive
                                    ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                                    : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                                }`}
                              >
                                {isActive ? "Active" : "Inactive"}
                              </span>
                            </td>
                            <td className="p-2 text-right space-x-1">
                              <button
                                type="button"
                                onClick={saveEdit}
                                disabled={updateProgramme.isPending}
                                className="p-1 text-emerald-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                              >
                                <Save className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="p-2 font-medium text-slate-900 dark:text-slate-100">{p.name}</td>
                            <td className="p-2 text-slate-600 dark:text-slate-400">{p.category || "—"}</td>
                            <td className="p-2">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  isActive
                                    ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                                    : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                                }`}
                              >
                                {isActive ? "Active" : "Inactive"}
                              </span>
                            </td>
                            <td className="p-2 text-right space-x-1">
                              <button
                                type="button"
                                onClick={() => startEdit(p)}
                                className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                                title="Edit"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {isActive ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeactivate(p)}
                                  disabled={deleteProgramme.isPending}
                                  className="p-1 text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                                  title="Deactivate"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleReactivate(p)}
                                  disabled={updateProgramme.isPending}
                                  className="p-1 text-blue-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                                  title="Reactivate"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {feedback?.type === "success" && (
            <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              {feedback.message}
            </div>
          )}
          {feedback?.type === "error" && (
            <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
              {feedback.message}
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
