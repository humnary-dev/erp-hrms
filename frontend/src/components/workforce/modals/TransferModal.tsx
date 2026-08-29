"use client";

import React, { useState, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import { usePlantsQuery, useDepartmentTreeQuery, flattenDepartmentTree } from "@/hooks/useOrgStructure";
import { fetchProductionLines, ProductionLineDTO } from "@/lib/api/lines";
import { fetchEmployees, createPositionChange } from "@/lib/api/employees";
import { Employee } from "@/types/workforce";
import { CreatePositionChangeRequest } from "@/lib/api/types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { workforceKeys } from "@/lib/api/queryKeys";
import { Loader2 } from "lucide-react";
import DateInput from "@/components/ui/DateInput";

interface TransferModalProps {
  employee: Employee;
  isOpen: boolean;
  onClose: () => void;
}

export default function TransferModal({ employee, isOpen, onClose }: TransferModalProps) {
  const queryClient = useQueryClient();
  const { data: plants } = usePlantsQuery();
  const { data: deptTree } = useDepartmentTreeQuery();

  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [plantId, setPlantId] = useState(employee.plantId || "");
  const [deptId, setDeptId] = useState(employee.deptId || "");
  const [lineId, setLineId] = useState(employee.lineId || "");
  const [reportsToId, setReportsToId] = useState(employee.reportsToId || "");
  const [lines, setLines] = useState<ProductionLineDTO[]>([]);
  const [supervisorList, setSupervisorList] = useState<Employee[]>([]);
  const [isLoadingLines, setIsLoadingLines] = useState(false);
  const [isLoadingSupervisors, setIsLoadingSupervisors] = useState(false);

  const mutation = useMutation({
    mutationFn: (payload: CreatePositionChangeRequest) => createPositionChange(employee.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.positions(employee.id) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employee.id) });
      onClose();
    },
  });

  useEffect(() => {
    if (plantId && deptId) {
      setIsLoadingLines(true);
      fetchProductionLines(plantId, deptId).then((data) => {
        setLines(data);
        setIsLoadingLines(false);
      });
    } else {
      setLines([]);
    }
  }, [plantId, deptId]);

  useEffect(() => {
    if (isOpen) {
      setIsLoadingSupervisors(true);
      fetchEmployees({ employee_status: "ACTIVE", page_size: 100 }).then((res) => {
        setSupervisorList(res.employees);
        setIsLoadingSupervisors(false);
      });
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // ApplyPositionChange (backend) writes a full snapshot, not a partial patch — every field
    // omitted here would overwrite the employee's existing wage/grade/position/shift with empty
    // values, so anything this modal doesn't let the user edit must still be carried over as-is.
    mutation.mutate({
      valid_from: date,
      plant_id: plantId,
      department_id: deptId,
      line_id: lineId || undefined,
      shift_id: employee.shiftId || undefined,
      grade_id: employee.gradeId || undefined,
      position_id: employee.position?.id || undefined,
      reports_to_id: reportsToId || undefined,
      basic_wage_monthly: employee.basicWageMonthly || 0,
      overtime_basic_wage_monthly: employee.overtimeBasicWageMonthly || 0,
      change_reason: "TRANSFER",
    });
  };

  const flatDepts = deptTree ? flattenDepartmentTree(deptTree) : [];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Transfer Employee" size="compact">
      <form onSubmit={handleSubmit} className="space-y-4 p-1 text-xs">
        <div className="grid grid-cols-1 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Effective Date</label>
            <DateInput
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Plant</label>
            <select
              value={plantId}
              onChange={(e) => { setPlantId(e.target.value); setDeptId(""); setLineId(""); }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
              required
            >
              <option value="">Select Plant</option>
              {plants?.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Department</label>
            <select
              value={deptId}
              onChange={(e) => { setDeptId(e.target.value); setLineId(""); }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm disabled:opacity-50"
              disabled={!plantId}
              required
            >
              <option value="">Select Department</option>
              {flatDepts.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Production Line</label>
            <div className="relative">
              <select
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm disabled:opacity-50"
                disabled={!deptId || isLoadingLines}
              >
                <option value="">No Line</option>
                {lines.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
              {isLoadingLines && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Reports To (Supervisor)</label>
            <div className="relative">
              <select
                value={reportsToId}
                onChange={(e) => setReportsToId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm disabled:opacity-50"
                disabled={isLoadingSupervisors}
              >
                <option value="">No Supervisor</option>
                {supervisorList.map((s) => (
                  <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.empCode})</option>
                ))}
              </select>
              {isLoadingSupervisors && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                </div>
              )}
            </div>
          </div>
        </div>

        {mutation.isError && (
          <p className="text-rose-500 font-medium">
            {mutation.error instanceof Error ? mutation.error.message : "Failed to submit transfer."}
          </p>
        )}

        <div className="pt-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending || !plantId || !deptId}
            className="px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50 flex items-center gap-2"
          >
            {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Confirm Transfer
          </button>
        </div>
      </form>
    </Modal>
  );
}
