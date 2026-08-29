"use client";

import React from "react";
import { X, RotateCcw, SlidersHorizontal, Check } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useTranslations } from "next-intl";

export type TaxDependentFilter = "ALL" | "yes" | "no";

export interface FamilyFilterValues {
  familyType: string;
  taxDependent: TaxDependentFilter;
  ageMin: string;
  ageMax: string;
  underCutoff: boolean;
  exceedsCutoffOnly: boolean;
}

interface FamilyFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: FamilyFilterValues;
  onChange: (patch: Partial<FamilyFilterValues>) => void;
  onReset: () => void;
}

const selectClass =
  "w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none";

const inputClass =
  "w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 focus:outline-none";

export default function FamilyFilterModal({
  isOpen,
  onClose,
  filters,
  onChange,
  onReset,
}: FamilyFilterModalProps) {
  const { themeConfig } = useThemeConfig();
  const t = useTranslations("familyBoard.filters");
  const tFamilyType = useTranslations("family.types");

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const { familyType, taxDependent, ageMin, ageMax, underCutoff, exceedsCutoffOnly } = filters;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-[95vw] sm:w-[500px] max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className={`w-4 h-4 ${themeConfig.textAccent}`} />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t("title")}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              {t("familyType")}
            </label>
            <select
              value={familyType}
              onChange={(e) => onChange({ familyType: e.target.value })}
              className={selectClass}
            >
              <option value="">{t("anyFamilyType")}</option>
              <option value="CHILD">{tFamilyType("CHILD")}</option>
              <option value="SPOUSE">{tFamilyType("SPOUSE")}</option>
              <option value="FATHER">{tFamilyType("FATHER")}</option>
              <option value="MOTHER">{tFamilyType("MOTHER")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              {t("taxDependent")}
            </label>
            <select
              value={taxDependent}
              onChange={(e) => onChange({ taxDependent: e.target.value as TaxDependentFilter })}
              className={selectClass}
            >
              <option value="ALL">{t("anyTaxDependent")}</option>
              <option value="yes">{t("taxDependentYes")}</option>
              <option value="no">{t("taxDependentNo")}</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                {t("ageMin")}
              </label>
              <input
                type="number"
                min={0}
                max={99}
                value={ageMin}
                onChange={(e) => onChange({ ageMin: e.target.value })}
                placeholder="—"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                {t("ageMax")}
              </label>
              <input
                type="number"
                min={0}
                max={99}
                value={ageMax}
                onChange={(e) => onChange({ ageMax: e.target.value })}
                placeholder="—"
                className={inputClass}
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={underCutoff}
              onChange={(e) => onChange({ underCutoff: e.target.checked, exceedsCutoffOnly: e.target.checked ? false : exceedsCutoffOnly })}
              className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500/30"
            />
            <span className="text-xs text-slate-700 dark:text-slate-300">{t("underCutoff")}</span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={exceedsCutoffOnly}
              onChange={(e) => onChange({ exceedsCutoffOnly: e.target.checked, underCutoff: e.target.checked ? false : underCutoff })}
              className="mt-0.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500/30"
            />
            <span className="text-xs text-slate-700 dark:text-slate-300">{t("exceedsCutoffOnly")}</span>
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t("reset")}
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 transition-all`}
          >
            <Check className="w-3.5 h-3.5" />
            {t("apply")}
          </button>
        </div>
      </div>
    </div>
  );
}

export const DEFAULT_FAMILY_FILTER_VALUES: FamilyFilterValues = {
  familyType: "",
  taxDependent: "ALL",
  ageMin: "",
  ageMax: "",
  underCutoff: false,
  exceedsCutoffOnly: false,
};
