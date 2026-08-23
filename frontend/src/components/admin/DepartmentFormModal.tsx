"use client";

import React, { useEffect, useState } from "react";
import { X, Save, AlertCircle, Plus, Check, Loader2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { usePlantsQuery } from "@/hooks/useOrgStructure";
import { createDepartment, updateDepartment } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";
import { ApiError } from "@/lib/api/client";
import { DepartmentTreeNodeDTO } from "@/lib/api/types";
import SearchableSelect from "@/components/ui/SearchableSelect";
import NumericInput from "@/components/ui/NumericInput";

interface DepartmentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  editingDepartment?: DepartmentTreeNodeDTO | null;
  /** Count of existing root-level departments, used to append a new one to the end of the manual
   *  display order rather than defaulting to 0 (which would sort it first). Reordering afterward
   *  happens via drag-and-drop in the departments table, not through this form. */
  nextDisplayOrderNo?: number;
}

export default function DepartmentFormModal({
  isOpen,
  onClose,
  onSaved,
  editingDepartment,
  nextDisplayOrderNo = 0,
}: DepartmentFormModalProps) {
  const { themeConfig } = useThemeConfig();
  const queryClient = useQueryClient();

  const isEdit = !!editingDepartment;
  const { data: plants, isLoading: plantsLoading } = usePlantsQuery();

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [plantId, setPlantId] = useState("");
  const [authorizedHeadcount, setAuthorizedHeadcount] = useState<number>(0);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError("");
    if (editingDepartment) {
      setCode(editingDepartment.code);
      setName(editingDepartment.name);
      setPlantId(editingDepartment.plant_id ?? "");
      setAuthorizedHeadcount(editingDepartment.authorized_headcount ?? 0);
      setIsActive(editingDepartment.is_active);
    } else {
      setCode("");
      setName("");
      setPlantId("");
      setAuthorizedHeadcount(0);
      setIsActive(true);
    }
  }, [isOpen, editingDepartment]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        code,
        name,
        plant_id: plantId,
        authorized_headcount: authorizedHeadcount,
        display_order_no: isEdit ? editingDepartment!.display_order_no : nextDisplayOrderNo,
        is_active: isActive,
      };
      return isEdit ? updateDepartment(editingDepartment!.id, payload) : createDepartment(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.departmentTree() });
      onSaved(isEdit ? "Updated Department entry successfully." : "Added new Department entry successfully.");
      onClose();
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : "Failed to save department.");
    },
  });

  if (!isOpen) return null;

  const plantOptions = (plants ?? []).map((p) => ({ id: p.id, label: p.name, sublabel: p.code }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!code.trim() || !name.trim()) {
      setError("Code and name are required.");
      return;
    }
    if (!plantId) {
      setError("Select a plant — departments must belong to an existing plant.");
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl space-y-0 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
              {isEdit ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                {isEdit ? "Edit Department" : "Add New Department"}
                <span className="font-mono text-[10px] text-slate-400">(DEPARTMENTS)</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEdit ? "Update existing department master record." : "Create a new department under an existing plant."}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg p-2.5 flex items-center gap-2 text-xs text-rose-500">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
            <div className="space-y-1">
              <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Code
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. SEW-02"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Garment Sewing Floor 2"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Plant
              </label>
              <SearchableSelect
                options={plantOptions}
                value={plantId}
                onChange={setPlantId}
                placeholder={plantsLoading ? "Loading plants…" : "Search plants by name or code…"}
                emptyMessage="No plants found"
                disabled={plantsLoading}
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Authorized Headcount
              </label>
              <NumericInput
                value={authorizedHeadcount}
                onChange={setAuthorizedHeadcount}
                min={0}
                placeholder="e.g. 420"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Status
              </label>
              <select
                value={isActive ? "ACTIVE" : "INACTIVE"}
                onChange={(e) => setIsActive(e.target.value === "ACTIVE")}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className={`px-4 py-1.5 rounded font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center gap-1.5 shadow-xs`}
            >
              {saveMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{isEdit ? "Save Changes" : "Create Entry"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
