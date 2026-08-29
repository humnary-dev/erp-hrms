"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  Search,
  UserX,
} from "lucide-react";
import { flattenDepartmentTree, useDepartmentTreeQuery } from "@/hooks/useOrgStructure";
import { useNeverTrainedEmployeesQuery } from "@/hooks/useTraining";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { fetchProductionLines } from "@/lib/api/lines";
import { fetchPositions } from "@/lib/api/masterData";
import { workforceKeys } from "@/lib/api/queryKeys";
import { useWorkforceStore } from "@/store/useWorkforceStore";

const selectClass =
  "w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none";

export default function NeverTrainedEmployeesBoard() {
  const router = useRouter();
  const { themeConfig } = useThemeConfig();
  const openTrainingWizardWithPreset = useWorkforceStore((s) => s.openTrainingWizardWithPreset);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [lineId, setLineId] = useState("");
  const [positionId, setPositionId] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const { data: deptTree } = useDepartmentTreeQuery();
  const flatDepts = useMemo(() => (deptTree ? flattenDepartmentTree(deptTree) : []), [deptTree]);

  const linesQuery = useQuery({
    queryKey: ["workforce", "org", "lines", departmentId],
    queryFn: () => fetchProductionLines(undefined, departmentId || undefined),
    enabled: departmentId !== "",
  });
  const lines = departmentId ? linesQuery.data ?? [] : [];

  const positionsQuery = useQuery({
    queryKey: [...workforceKeys.all, "master", "positions"],
    queryFn: fetchPositions,
    staleTime: 5 * 60 * 1000,
  });

  const listQuery = useMemo(
    () => ({
      page,
      page_size: 50,
      search: search || undefined,
      department_id: departmentId || undefined,
      line_id: lineId || undefined,
      position_id: positionId || undefined,
    }),
    [page, search, departmentId, lineId, positionId]
  );

  const employeesQuery = useNeverTrainedEmployeesQuery(listQuery);
  const items = employeesQuery.data?.items ?? [];
  const meta = employeesQuery.data?.meta;

  const toggleEmployee = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllPage = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        for (const emp of items) next.add(emp.id);
      } else {
        for (const emp of items) next.delete(emp.id);
      }
      return next;
    });
  };

  const handleMakeTraining = () => {
    if (selectedIds.size === 0) return;
    openTrainingWizardWithPreset(Array.from(selectedIds));
    router.push("/workforce/training");
  };

  const allPageSelected = items.length > 0 && items.every((emp) => selectedIds.has(emp.id));

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            href="/workforce/training"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Training
          </Link>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <UserX className="w-5 h-5 text-rose-500" />
            Never Trained Employees
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Active employees who have not completed any training session. Select employees to schedule training.
          </p>
        </div>
        <button
          type="button"
          onClick={handleMakeTraining}
          disabled={selectedIds.size === 0}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} shadow-xs disabled:opacity-40 disabled:cursor-not-allowed self-start`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          Make Training ({selectedIds.size})
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
            Department
          </label>
          <select
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setLineId("");
              setPage(1);
            }}
            className={selectClass}
          >
            <option value="">Any department</option>
            {flatDepts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
            Production line
          </label>
          <select
            value={lineId}
            onChange={(e) => {
              setLineId(e.target.value);
              setPage(1);
            }}
            disabled={!departmentId || linesQuery.isLoading}
            className={selectClass}
          >
            <option value="">Any line</option>
            {lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
            Position
          </label>
          <select
            value={positionId}
            onChange={(e) => {
              setPositionId(e.target.value);
              setPage(1);
            }}
            disabled={positionsQuery.isLoading}
            className={selectClass}
          >
            <option value="">Any position</option>
            {(positionsQuery.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by name or employee code..."
          className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-slate-900 dark:text-slate-100"
        />
      </div>

      {employeesQuery.isError && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <p className="text-xs text-red-700 dark:text-red-300">
            {employeesQuery.error instanceof Error
              ? employeesQuery.error.message
              : "Failed to load never-trained employees."}
          </p>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={(e) => handleSelectAllPage(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                    aria-label="Select all employees on this page"
                  />
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Employee
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Code
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Department
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Line
                </th>
                <th className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Position
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {employeesQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading employees...
                    </span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    No never-trained employees match the current filters.
                  </td>
                </tr>
              ) : (
                items.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(emp.id)}
                        onChange={() => toggleEmployee(emp.id)}
                        className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                        aria-label={`Select ${emp.full_name}`}
                      />
                    </td>
                    <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                      {emp.full_name}
                      {emp.preferred_name ? (
                        <span className="text-slate-500 dark:text-slate-400"> ({emp.preferred_name})</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{emp.emp_code}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {emp.department?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{emp.line?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {emp.position?.name ?? "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.total_pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Page {meta.page} of {meta.total_pages} · {meta.total} total
            </span>
            <button
              type="button"
              disabled={page >= meta.total_pages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
