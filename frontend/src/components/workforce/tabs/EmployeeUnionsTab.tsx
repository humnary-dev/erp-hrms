"use client";

import React, { useState } from "react";
import { Employee } from "@/types/workforce";
import DateInput from "@/components/ui/DateInput";
import { formatDate, formatCurrency } from "@/lib/utils";
import { Handshake, Loader2, Plus, CheckCircle2, XCircle } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { useEmployeeUnionsQuery } from "@/hooks/useEmployeeSubResources";
import { useUnionMasterListQuery } from "@/hooks/useEmployeeUnions";
import {
  useCreateEmployeeUnionMutation,
  usePatchEmployeeUnionMutation,
} from "@/hooks/useEmployeeMutations";

const inputCls =
  "w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 transition-colors";

export default function EmployeeUnionsTab({ employee }: { employee: Employee }) {
  const role = useUserRole();
  const canCreate = hasPermission(role, "union:membership_create") && employee.status !== "TERMINATED";
  const canEdit = hasPermission(role, "union:membership_edit");

  const { data: memberships, isLoading, isError } = useEmployeeUnionsQuery(employee.id);
  const unionsQuery = useUnionMasterListQuery();
  const createMutation = useCreateEmployeeUnionMutation();
  const patchMutation = usePatchEmployeeUnionMutation();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [unionId, setUnionId] = useState("");
  const [dateOfJoined, setDateOfJoined] = useState(new Date().toISOString().slice(0, 10));
  const [formError, setFormError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unionId) {
      setFormError("Select a union.");
      return;
    }
    setFormError("");
    createMutation.mutate(
      {
        employeeId: employee.id,
        payload: { union_id: unionId, date_of_joined: dateOfJoined || undefined },
      },
      {
        onSuccess: () => {
          setIsModalOpen(false);
          setUnionId("");
        },
      }
    );
  };

  const toggleActive = (membershipId: string, nextActive: boolean) => {
    patchMutation.mutate({
      employeeId: employee.id,
      membershipId,
      payload: { is_active: nextActive },
    });
  };

  return (
    <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
          <Handshake className="w-3.5 h-3.5 text-sky-500" />
          Union Memberships
        </h3>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setFormError("");
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1 px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-semibold transition-colors"
          >
            <Plus className="w-3 h-3" /> Add Membership
          </button>
        )}
      </div>

      {isError && (
        <p className="text-rose-500 text-[11px]">Failed to load union memberships.</p>
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 text-slate-500 py-6">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      ) : (memberships ?? []).length === 0 ? (
        <p className="text-slate-500 text-[11px] py-4">No union memberships recorded for this employee.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/80 text-left text-slate-500 uppercase tracking-wide text-[10px]">
                <th className="px-3 py-2.5 font-semibold">Union</th>
                <th className="px-3 py-2.5 font-semibold">Date joined</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                {canEdit && <th className="px-3 py-2.5 font-semibold">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(memberships ?? []).map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                    {row.union?.name ?? "—"}
                  </td>
                  <td className="px-3 py-2.5 font-mono">{row.date_of_joined ? formatDate(row.date_of_joined) : "—"}</td>
                  <td className="px-3 py-2.5">
                    {row.is_active ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" /> Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <XCircle className="w-3 h-3" /> Inactive
                      </span>
                    )}
                  </td>
                  {canEdit && (
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        disabled={patchMutation.isPending}
                        onClick={() => toggleActive(row.id, !row.is_active)}
                        className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50"
                      >
                        {row.is_active ? "Deactivate" : "Reactivate"}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md shadow-2xl">
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Add Union Membership</h3>
              <div>
                <label className="block text-[11px] font-medium mb-1">Union</label>
                <select
                  required
                  value={unionId}
                  onChange={(e) => setUnionId(e.target.value)}
                  className={inputCls}
                  disabled={unionsQuery.isLoading}
                >
                  <option value="">Select union…</option>
                  {(unionsQuery.data ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                      {u.local_no ? ` (${u.local_no})` : ""}
                      {u.contribute_fee != null ? ` — ${formatCurrency(u.contribute_fee)}/mo` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Date joined</label>
                <DateInput
                  value={dateOfJoined}
                  onChange={(e) => setDateOfJoined(e.target.value)}
                  className={inputCls}
                />
              </div>
              {formError && <p className="text-xs text-rose-500">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded bg-slate-100 dark:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-1.5 text-xs rounded bg-sky-600 text-white font-semibold disabled:opacity-50"
                >
                  {createMutation.isPending ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
