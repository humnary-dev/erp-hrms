"use client";

import React, { useState } from "react";
import { X, Save, AlertCircle, Plus, Check } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { formatLabel } from "@/lib/formatters";

interface CoreEntityFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (recordData: Record<string, string>) => void;
  entityCode: string;
  entityName: string;
  editingRecord?: Record<string, string> | null;
}

const DEPARTMENT_OPTIONS = [
  { id: "dept_1", name: "Fabric Cutting & Spreading (CUT-01)" },
  { id: "dept_2", name: "Garment Sewing Floor 1 (SEW-01)" },
  { id: "dept_3", name: "Quality Assurance & Inspection (QC-01)" },
  { id: "dept_4", name: "Ironing, Packing & Export (PAK-01)" },
  { id: "dept_5", name: "Sewing Machine & Facility Maintenance (MAINT-01)" },
  { id: "dept_6", name: "Raw Fabric & Accessories Warehouse (LOG-01)" },
  { id: "dept_7", name: "HR, Payroll & Labor Compliance (HR-ADM)" },
];

const PLANT_OPTIONS = [
  { id: "plt_1", name: "Phnom Penh SEZ Plant 1 (PPSEZ-01)" },
  { id: "plt_2", name: "Phnom Penh SEZ Plant 2 Textile (PPSEZ-02)" },
];

const BIOMETRIC_TYPE_OPTIONS = [
  { id: "FINGERPRINT_CARD", name: "Fingerprint & Card Scanner" },
  { id: "FACE_RECOGNITION", name: "Facial Recognition Terminal" },
  { id: "RFID_SCANNER", name: "RFID / Contactless Card Reader" },
  { id: "PALM_VEIN", name: "Palm Vein Scanner" },
];

export default function CoreEntityFormModal({
  isOpen,
  onClose,
  onSave,
  entityCode,
  entityName,
  editingRecord,
}: CoreEntityFormModalProps) {
  const { themeConfig } = useThemeConfig();

  const isEdit = !!editingRecord;

  const [formData, setFormData] = useState<Record<string, string>>((): Record<string, string> => {
    if (editingRecord) return { ...editingRecord };
    if (entityCode === "BIO" || entityCode.includes("BIO")) {
      return {
        id: `bio_${Date.now()}`,
        name: "",
        ip: "192.168.100.10",
        plant_id: "plt_1",
        type: "FINGERPRINT_CARD",
        status: "ONLINE",
      };
    }
    return {
      id: `${entityCode.toLowerCase()}_${Date.now()}`,
      code: `${entityCode.substring(0, 3)}-${Math.floor(100 + Math.random() * 900)}`,
      name: "",
      plant_id: "plt_1",
      department_id: "dept_2",
      capacity: "40",
      status: "ACTIVE",
    };
  });
  const [error, setError] = useState<string>("");

  if (!isOpen) return null;

  const handleChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Basic Validation
    const nameKey = Object.keys(formData).find(
      (k) => k.includes("name") || k === "title" || k === "department" || k === "department_id"
    );
    if (nameKey && !formData[nameKey]?.trim()) {
      setError(`A valid name/department selection is required.`);
      return;
    }

    onSave(formData);
    onClose();
  };

  // Determine form field keys to present. display_order_no is excluded — its value is managed
  // by drag-and-drop reordering in the table, not manual entry (see core-shared/page.tsx's
  // handleReorderDrop), so it round-trips in formData on save but is never rendered as an input.
  const fieldKeys = Object.keys(formData).filter((k) => k !== "id" && k !== "display_order_no");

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
                {isEdit ? `Edit ${entityName}` : `Add New ${entityName}`}
                <span className="font-mono text-[10px] text-slate-400">({formatLabel(entityCode)})</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEdit ? `Update existing master record details.` : `Create a new core-shared master catalog entry.`}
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
            {fieldKeys.map((key) => {
              const label = formatLabel(key);
              const isStatus = key === "status" || key === "is_active";
              const isPlant = key === "plant_id" || key === "plant";
              const isDept = key === "department_id" || key === "department";
              const isCapacity = key === "capacity";

              const isBiometricType = key === "type" || key === "device_type";
              const isFee = key === "fee" || key === "contribute_fee" || key === "base_wage";

              return (
                <div key={key} className="space-y-1">
                  <label className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                    {label}
                  </label>
                  {isStatus ? (
                    <select
                      value={formData[key] || "ACTIVE"}
                      onChange={(e) => handleChange(key, e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="ONLINE">Online</option>
                      <option value="TRUE">True</option>
                      <option value="INACTIVE">Inactive</option>
                      <option value="OFFLINE">Offline</option>
                      <option value="FALSE">False</option>
                    </select>
                  ) : isBiometricType ? (
                    <select
                      value={formData[key] || "FINGERPRINT_CARD"}
                      onChange={(e) => handleChange(key, e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs font-sans text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      {BIOMETRIC_TYPE_OPTIONS.map((bt) => (
                        <option key={bt.id} value={bt.id}>
                          {bt.name}
                        </option>
                      ))}
                    </select>
                  ) : isPlant ? (
                    <select
                      value={formData[key] || "plt_1"}
                      onChange={(e) => handleChange(key, e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs font-sans text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      {PLANT_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  ) : isDept ? (
                    <select
                      value={formData[key] || "dept_2"}
                      onChange={(e) => handleChange(key, e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs font-sans text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      {DEPARTMENT_OPTIONS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  ) : isCapacity ? (
                    <input
                      type="number"
                      min="0"
                      value={formData[key] || ""}
                      onChange={(e) => handleChange(key, e.target.value)}
                      placeholder="Enter capacity number (e.g. 45)..."
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  ) : isFee ? (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={(formData[key] || "").replace(/[^0-9.]/g, "")}
                      onChange={(e) => handleChange(key, e.target.value)}
                      placeholder="Enter amount (e.g. 1.00)..."
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  ) : (
                    <input
                      type="text"
                      value={formData[key] || ""}
                      onChange={(e) => handleChange(key, e.target.value)}
                      placeholder={`Enter ${label.toLowerCase()}...`}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  )}
                </div>
              );
            })}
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
              className={`px-4 py-1.5 rounded font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 transition-opacity flex items-center gap-1.5 shadow-xs`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isEdit ? "Save Changes" : "Create Entry"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
