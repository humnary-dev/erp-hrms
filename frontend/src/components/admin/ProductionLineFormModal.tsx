"use client";

import React, { useEffect, useState } from "react";
import { X, Save, AlertCircle, Plus, Check, Loader2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { usePlantsQuery, useDepartmentTreeQuery, flattenDepartmentTree } from "@/hooks/useOrgStructure";
import { createProductionLine, updateProductionLine, ProductionLineDTO } from "@/lib/api/lines";
import { ApiError } from "@/lib/api/client";
import SearchableSelect from "@/components/ui/SearchableSelect";

interface ProductionLineFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  editingLine?: ProductionLineDTO | null;
  /** Count of existing lines, used to append a new one to the end of the manual display order
   *  rather than defaulting to 0 — reordering afterward happens via drag-and-drop in the table. */
  nextDisplayOrderNo?: number;
}

export default function ProductionLineFormModal({
  isOpen,
  onClose,
  onSaved,
  editingLine,
  nextDisplayOrderNo = 0,
}: ProductionLineFormModalProps) {
  const { themeConfig } = useThemeConfig();
  const queryClient = useQueryClient();

  const isEdit = !!editingLine;
  const { data: plants, isLoading: plantsLoading } = usePlantsQuery();
  const { data: departmentTree, isLoading: departmentsLoading } = useDepartmentTreeQuery();
  const departmentOptions = flattenDepartmentTree(departmentTree ?? []);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [plantId, setPlantId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [section, setSection] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError("");
    if (editingLine) {
      setCode(editingLine.code);
      setName(editingLine.name);
      setPlantId(editingLine.plant_id ?? "");
      setDepartmentId(editingLine.department_id ?? "");
      setSection(editingLine.section ?? "");
      setIsActive(editingLine.is_active);
    } else {
      setCode("");
      setName("");
      setPlantId("");
      setDepartmentId("");
      setSection("");
      setIsActive(true);
    }
  }, [isOpen, editingLine]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (isEdit) {
        return updateProductionLine(editingLine!.id, {
          code,
          name,
          section,
          display_order_no: editingLine!.display_order_no,
        });
      }
      return createProductionLine({
        code,
        name,
        plant_id: plantId,
        department_id: departmentId,
        section,
        display_order_no: nextDisplayOrderNo,
        is_active: isActive,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["production-lines"] });
      onSaved(isEdit ? "Updated Production Line entry successfully." : "Added new Production Line entry successfully.");
      onClose();
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : "Failed to save production line.");
    },
  });

  if (!isOpen) return null;

  const plantOptions = (plants ?? []).map((p) => ({ id: p.id, label: p.name, sublabel: p.code }));
  const deptSelectOptions = departmentOptions.map((d) => ({ id: d.id, label: d.label }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!code.trim() || !name.trim()) {
      setError("Code and name are required.");
      return;
    }
    if (!isEdit && !plantId) {
      setError("Select a plant — production lines must belong to an existing plant.");
      return;
    }
    if (!isEdit && !departmentId) {
      setError("Select a department — production lines must belong to an existing department.");
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl space-y-0 animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
              {isEdit ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                {isEdit ? "Edit Production Line" : "Add New Production Line"}
                <span className="font-mono text-[10px] text-slate-400">(PRODUCTION_LINES)</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEdit ? "Update existing production line master record." : "Create a new production line under an existing plant and department."}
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
                placeholder="e.g. SEW-LINE-05"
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
                placeholder="e.g. Line 5 - Knitwear"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Section
              </label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. assembly"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            {!isEdit && (
              <>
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
                    Department
                  </label>
                  <SearchableSelect
                    options={deptSelectOptions}
                    value={departmentId}
                    onChange={setDepartmentId}
                    placeholder={departmentsLoading ? "Loading departments…" : "Search departments…"}
                    emptyMessage="No departments found"
                    disabled={departmentsLoading}
                  />
                </div>
              </>
            )}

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
