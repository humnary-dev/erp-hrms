"use client";

import React from "react";
import { X, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useNationalitiesQuery } from "@/hooks/useEmployees";

// ---------------------------------------------------------------------------
// SegmentedRadio — local pill-button row for single-option selection
// ---------------------------------------------------------------------------
function SegmentedRadio<T extends string>({
  options,
  value,
  onChange,
  themeConfig,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
  themeConfig: ReturnType<typeof useThemeConfig>["themeConfig"];
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all border ${
              isActive
                ? `${themeConfig.bgButton} text-white border-transparent shadow-sm`
                : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// AdvancedFilterModal
// ---------------------------------------------------------------------------
export default function AdvancedFilterModal() {
  const {
    isFilterModalOpen,
    setFilterModalOpen,
    sexFilter,
    setSexFilter,
    ageBucketFilter,
    setAgeBucketFilter,
    nationalityFilter,
    setNationalityFilter,
    bankStatusFilter,
    setBankStatusFilter,
    nssfStatusFilter,
    setNssfStatusFilter,
  } = useWorkforceStore();

  const { themeConfig } = useThemeConfig();
  const { data: nationalities } = useNationalitiesQuery();

  // Early return — matches TerminateModal.tsx pattern
  if (!isFilterModalOpen) return null;

  const handleReset = () => {
    setSexFilter("ALL");
    setAgeBucketFilter("ALL");
    setNationalityFilter("ALL");
    setBankStatusFilter("ALL");
    setNssfStatusFilter("ALL");
    // Note: selectedDeptIds / selectedLineIds are treeview state, reset separately via toolbar
  };

  const sexOptions: { label: string; value: "ALL" | "MALE" | "FEMALE" | "OTHER" }[] = [
    { label: "All", value: "ALL" },
    { label: "Male", value: "MALE" },
    { label: "Female", value: "FEMALE" },
    { label: "Other", value: "OTHER" },
  ];

  const ageBucketOptions: { label: string; value: "ALL" | "20-30" | "31-40" | "41-50" | "51+" }[] = [
    { label: "All Ages", value: "ALL" },
    { label: "20–30", value: "20-30" },
    { label: "31–40", value: "31-40" },
    { label: "41–50", value: "41-50" },
    { label: "51+", value: "51+" },
  ];

  const triStatusOptions: { label: string; value: "ALL" | "HAS" | "NOT_YET" }[] = [
    { label: "All", value: "ALL" },
    { label: "Has", value: "HAS" },
    { label: "Not Yet", value: "NOT_YET" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-lg mx-4">

        {/* Header */}
        <div className={`flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800`}>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className={`w-4 h-4 ${themeConfig.textAccent}`} />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Advanced Filters
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setFilterModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-5">

          {/* Sex */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Gender / Sex
            </label>
            <SegmentedRadio
              options={sexOptions}
              value={sexFilter}
              onChange={setSexFilter}
              themeConfig={themeConfig}
            />
          </div>

          {/* Age Bucket */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Age Range
            </label>
            <SegmentedRadio
              options={ageBucketOptions}
              value={ageBucketFilter}
              onChange={setAgeBucketFilter}
              themeConfig={themeConfig}
            />
          </div>

          {/* Nationality */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Nationality
            </label>
            <select
              value={nationalityFilter}
              onChange={(e) => setNationalityFilter(e.target.value)}
              className={`w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs rounded-md px-2.5 py-2 focus:outline-none ${themeConfig.ringFocus}`}
            >
              <option value="ALL">All Nationalities</option>
              {(nationalities ?? []).map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
          </div>

          {/* Bank Status */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Bank Account Status
            </label>
            <SegmentedRadio
              options={triStatusOptions}
              value={bankStatusFilter}
              onChange={setBankStatusFilter}
              themeConfig={themeConfig}
            />
          </div>

          {/* NSSF Status */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              NSSF Status
            </label>
            <SegmentedRadio
              options={triStatusOptions}
              value={nssfStatusFilter}
              onChange={setNssfStatusFilter}
              themeConfig={themeConfig}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 rounded-b-xl">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:text-rose-700 px-3 py-1.5 rounded-md bg-rose-500/10 border border-rose-500/20 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset All
          </button>
          <button
            type="button"
            onClick={() => setFilterModalOpen(false)}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold text-white ${themeConfig.bgButton} ${themeConfig.bgButtonHover} shadow-sm transition-colors`}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
