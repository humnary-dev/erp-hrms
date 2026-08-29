"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Baby,
  Filter,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEmployeeFamilyBoardQuery } from "@/hooks/useEmployeeFamilyBoard";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { formatDate } from "@/lib/utils";
import FamilyFilterModal, {
  DEFAULT_FAMILY_FILTER_VALUES,
  type FamilyFilterValues,
} from "./FamilyFilterModal";

export default function EmployeeFamilyBoard() {
  const { themeConfig } = useThemeConfig();
  const t = useTranslations("familyBoard");
  const tFamilyType = useTranslations("family.types");
  const tFamily = useTranslations("family");

  const [filters, setFilters] = useState<FamilyFilterValues>(DEFAULT_FAMILY_FILTER_VALUES);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

  const filterPayload = useMemo(
    () => ({
      search: search || undefined,
      family_type: filters.familyType || undefined,
      tax_dependent:
        filters.taxDependent === "yes" ? "true" : filters.taxDependent === "no" ? "false" : undefined,
      age_min: filters.ageMin ? Number(filters.ageMin) : undefined,
      age_max: filters.ageMax ? Number(filters.ageMax) : undefined,
      under_cutoff: filters.underCutoff || undefined,
      exceeds_cutoff_only: filters.exceedsCutoffOnly || undefined,
    }),
    [search, filters]
  );

  const boardQuery = useEmployeeFamilyBoardQuery({
    page,
    page_size: 50,
    ...filterPayload,
  });

  const items = boardQuery.data?.items ?? [];
  const meta = boardQuery.data?.meta;

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.familyType) count++;
    if (filters.taxDependent !== "ALL") count++;
    if (filters.ageMin) count++;
    if (filters.ageMax) count++;
    if (filters.underCutoff) count++;
    if (filters.exceedsCutoffOnly) count++;
    return count;
  }, [filters]);

  const filterSummary = useMemo(() => {
    const parts: string[] = [];
    if (filters.familyType) {
      parts.push(tFamilyType(filters.familyType as "CHILD" | "SPOUSE" | "FATHER" | "MOTHER"));
    }
    if (filters.taxDependent === "yes") parts.push(t("summaryTaxIncluded"));
    if (filters.taxDependent === "no") parts.push(t("summaryTaxExcluded"));
    if (filters.ageMin || filters.ageMax) {
      parts.push(t("summaryAgeRange", { min: filters.ageMin || "0", max: filters.ageMax || "∞" }));
    }
    if (filters.underCutoff) parts.push(t("summaryUnderCutoff"));
    if (filters.exceedsCutoffOnly) parts.push(t("summaryExceedsCutoff"));
    return parts.join(" · ");
  }, [filters, t, tFamilyType]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Users className={`w-5 h-5 ${themeConfig.textAccent}`} />
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">{t("title")}</h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t("subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => boardQuery.refetch()}
          disabled={boardQuery.isFetching}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${boardQuery.isFetching ? "animate-spin" : ""}`} />
          {t("refresh")}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t("searchPlaceholder")}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setIsFilterModalOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
            activeFilterCount > 0
              ? `${themeConfig.borderAccent} ${themeConfig.bgSoft} ${themeConfig.textAccent}`
              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          {t("filterButton")}
          {activeFilterCount > 0 && (
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${themeConfig.bgButton} text-white`}>
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {filterSummary && (
        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <Filter className="w-3 h-3 shrink-0" />
          <span>{filterSummary}</span>
          <button
            type="button"
            onClick={() => {
              setFilters(DEFAULT_FAMILY_FILTER_VALUES);
              setPage(1);
            }}
            className="inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400 hover:underline"
          >
            <X className="w-3 h-3" />
            {t("clearFilters")}
          </button>
        </div>
      )}

      {boardQuery.isError && (
        <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{boardQuery.error instanceof Error ? boardQuery.error.message : t("loadError")}</span>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t("colEmployee")}</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t("colRelationship")}</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t("colName")}</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t("colDobAge")}</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t("colTaxDependent")}</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t("colPlantCutoff")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {boardQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-slate-500 dark:text-slate-400">
                    {t("loading")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-slate-500 dark:text-slate-400">
                    {t("empty")}
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Link
                        href={`/workforce/employees/${row.employee_id}?tab=family`}
                        className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {row.emp_code}
                      </Link>
                      <div className="text-slate-800 dark:text-slate-200">{row.full_name}</div>
                      {row.department?.name && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{row.department.name}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                        {row.family_type === "CHILD" ? (
                          <Baby className="w-3.5 h-3.5 text-purple-500" />
                        ) : (
                          <Users className="w-3.5 h-3.5 text-blue-500" />
                        )}
                        {tFamilyType(row.family_type as "CHILD" | "SPOUSE" | "FATHER" | "MOTHER")}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{row.name}</div>
                      {row.other_name && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">({row.other_name})</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap font-mono">
                      <div className="text-slate-800 dark:text-slate-200">
                        {row.date_of_birth ? formatDate(row.date_of_birth) : "—"}
                      </div>
                      {row.age != null && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 font-medium">
                          {t("ageYears", { age: row.age })}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {row.is_tax_dependent ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold">
                          {tFamily("eligibleTaxDependent")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[10px] font-medium">
                          {tFamily("nonDependent")}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        {t("maxAge", { age: row.tax_dependent_max_age })}
                      </div>
                      {row.exceeds_age_cutoff ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          {t("exceedsCutoff")}
                        </span>
                      ) : row.family_type === "CHILD" && row.is_tax_dependent ? (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{t("withinCutoff")}</span>
                      ) : (
                        <span className="text-[10px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.total_pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t("pagination", { page: meta.page, totalPages: meta.total_pages, total: meta.total })}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 text-[11px] font-semibold rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                {t("prev")}
              </button>
              <button
                type="button"
                disabled={page >= meta.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 text-[11px] font-semibold rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                {t("next")}
              </button>
            </div>
          </div>
        )}
      </div>

      <FamilyFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        filters={filters}
        onChange={(patch) => {
          setFilters((prev) => ({ ...prev, ...patch }));
          setPage(1);
        }}
        onReset={() => {
          setFilters(DEFAULT_FAMILY_FILTER_VALUES);
          setPage(1);
        }}
      />
    </div>
  );
}
