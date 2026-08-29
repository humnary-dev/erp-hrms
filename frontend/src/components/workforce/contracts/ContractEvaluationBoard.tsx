"use client";

import React, { useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  FileText,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Users,
  Clock,
  Sparkles,
} from "lucide-react";
import {
  useContractExpiringQuery,
  useContractEvaluationsQuery,
  useGenerateContractEvaluationBatchMutation,
  useSupervisorScoreMutation,
  useMgmtDecisionMutation,
  useBatchRenewContractsMutation,
  usePrintEvaluationCardsMutation,
} from "@/hooks/useContractEvaluations";
import { usePlantsQuery, useDepartmentTreeQuery } from "@/hooks/useOrgStructure";
import { ContractExpiringItemDTO, ContractEvaluationItemDTO } from "@/lib/api/types";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { formatCurrency } from "@/lib/utils";
import EmploymentContractStageSettingModal from "../settings/EmploymentContractStageSettingModal";
import PdfViewerModal from "@/components/ui/PdfViewerModal";

const EVALUATION_STATUS_MAP: Record<string, { label: string; className: string }> = {
  PENDING_EVALUATION: {
    label: "Pending Evaluation",
    className: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
  },
  SUPERVISOR_EVALUATED: {
    label: "Supervisor Evaluated",
    className: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  },
  MGMT_APPROVED: {
    label: "Management Approved",
    className: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  },
  MGMT_REJECTED: {
    label: "Management Rejected",
    className: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
  },
  PENDING_WORKER_ACCEPTANCE: {
    label: "Pending Worker Acceptance",
    className: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  },
  WORKER_ACCEPTED: {
    label: "Worker Accepted",
    className: "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800",
  },
  WORKER_DECLINED: {
    label: "Worker Declined",
    className: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
  },
  COMPLETED_RENEWED: {
    label: "Renewed",
    className: "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800",
  },
  COMPLETED_ENDED: {
    label: "Ended",
    className: "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600",
  },
};

export default function ContractEvaluationBoard() {
  const { themeConfig } = useThemeConfig();
  const searchParams = useSearchParams();

  const withinDays = Number(searchParams.get("within_days") || "60") || 60;
  const contractTypeCode = searchParams.get("contract_type_code") || undefined;

  // Filters
  const [urgencyFilter, setUrgencyFilter] = useState<string>("");
  const [plantFilter, setPlantFilter] = useState<string>("");
  const [deptFilter, setDeptFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");

  // Modals
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBatchRenewOpen, setIsBatchRenewOpen] = useState(false);
  const [scoringItem, setScoringItem] = useState<ContractEvaluationItemDTO | null>(null);
  const [decisionItem, setDecisionItem] = useState<ContractEvaluationItemDTO | null>(null);

  // Selection
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);

  // Queries & Mutations
  const expiringQuery = useContractExpiringQuery({
    within_days: withinDays,
    plant_id: plantFilter || undefined,
    department_id: deptFilter || undefined,
    contract_type_code: contractTypeCode,
  });

  const evaluationsQuery = useContractEvaluationsQuery({
    plant_id: plantFilter || undefined,
    department_id: deptFilter || undefined,
  });

  const plantsQuery = usePlantsQuery();
  const deptsQuery = useDepartmentTreeQuery();

  const generateBatchMutation = useGenerateContractEvaluationBatchMutation();
  const supervisorScoreMutation = useSupervisorScoreMutation();
  const mgmtDecisionMutation = useMgmtDecisionMutation();
  const batchRenewMutation = useBatchRenewContractsMutation();
  const printCardsMutation = usePrintEvaluationCardsMutation();

  // PDF Viewer Modal State
  const [pdfModalState, setPdfModalState] = useState<{
    isOpen: boolean;
    url: string | null;
    title: string;
    subtitle: string;
    filename: string;
    isLoading: boolean;
    errorMessage?: string | null;
  }>({
    isOpen: false,
    url: null,
    title: "Evaluation Cards Report",
    subtitle: "",
    filename: "evaluation_cards.pdf",
    isLoading: false,
  });

  const handlePrintEvaluationCards = async () => {
    if (selectedEmpIds.length === 0) return;
    
    setPdfModalState({
      isOpen: true,
      url: null,
      title: "Contract Evaluation Sheets",
      subtitle: `Bilingual A4 Sheets for ${selectedEmpIds.length} selected workers`,
      filename: `Evaluation_Cards_${selectedEmpIds.length}_Workers.pdf`,
      isLoading: true,
      errorMessage: null,
    });

    try {
      const result = await printCardsMutation.mutateAsync(selectedEmpIds);
      setPdfModalState((prev) => ({
        ...prev,
        url: result.url,
        isLoading: false,
      }));
    } catch (err) {
      setPdfModalState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Failed to generate evaluation cards PDF.",
      }));
    }
  };

  // Supervisor Form State
  const [scoreForm, setScoreForm] = useState({
    score: 85,
    recommendation: "RENEW" as "RENEW" | "RENEW_WITH_PROMOTION" | "END",
    notes: "",
    attendanceRate: 98.5,
  });

  // Management Decision Form State
  const [decisionForm, setDecisionForm] = useState({
    decision: "APPROVE_RENEWAL" as "APPROVE_RENEWAL" | "AUTO_UDC" | "TERMINATE",
    proposedSalary: 0,
    proposedMonths: 6,
    directExecute: true,
  });

  // Batch renewal state
  const [batchReason, setBatchReason] = useState("Bulk Factory Contract Renewal 2026-2027");

  // Metrics
  const metrics = useMemo(() => {
    const data = expiringQuery.data?.data || [];
    const urgent = data.filter((d) => d.days_remaining <= 15).length;
    const soon = data.filter((d) => d.days_remaining > 15 && d.days_remaining <= 30).length;
    const capReached = data.filter((d) => d.is_udc_cap_reached).length;
    return {
      total: data.length,
      urgent,
      soon,
      capReached,
    };
  }, [expiringQuery.data]);

  // Filtered List
  const filteredList = useMemo(() => {
    let list = expiringQuery.data?.data || [];
    if (urgencyFilter) {
      if (urgencyFilter === "UDC_CAP") {
        list = list.filter((item) => item.is_udc_cap_reached);
      } else {
        list = list.filter((item) => item.urgency_tier === urgencyFilter);
      }
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (item) =>
          item.emp_code.toLowerCase().includes(q) ||
          item.full_name.toLowerCase().includes(q) ||
          (item.department && item.department.name.toLowerCase().includes(q))
      );
    }
    return list;
  }, [expiringQuery.data, urgencyFilter, search]);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedEmpIds(filteredList.map((item) => item.employee_id));
    } else {
      setSelectedEmpIds([]);
    }
  };

  const handleToggleSelect = (empId: string) => {
    setSelectedEmpIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const handleOpenScoring = (item: ContractExpiringItemDTO) => {
    const existingEval = evaluationsQuery.data?.data.find((e) => e.employee_id === item.employee_id);
    if (existingEval) {
      setScoringItem(existingEval);
      setScoreForm({
        score: existingEval.supervisor_score || 85,
        recommendation: existingEval.supervisor_recommendation || "RENEW",
        notes: existingEval.supervisor_notes || "",
        attendanceRate: existingEval.attendance_rate || 98.5,
      });
    } else {
      generateBatchMutation.mutate(45, {
        onSuccess: () => {
          evaluationsQuery.refetch().then((res) => {
            const ev = res.data?.data.find((e) => e.employee_id === item.employee_id);
            if (ev) {
              setScoringItem(ev);
              setScoreForm({
                score: 85,
                recommendation: "RENEW",
                notes: "",
                attendanceRate: 98.5,
              });
            }
          });
        },
      });
    }
  };

  const handleOpenDecision = (item: ContractExpiringItemDTO) => {
    const existingEval = evaluationsQuery.data?.data.find((e) => e.employee_id === item.employee_id);
    if (existingEval) {
      setDecisionItem(existingEval);
      setDecisionForm({
        // existingEval.suggested_duration_months is the authoritative open-ended signal (0 =
        // Permanent/UDC per decideNextContract's contract). item.is_udc_cap_reached looks similar
        // but isn't the right check here — it's true both once the FDC cap is merely reached
        // (still a finite bridge term ahead) and once cap+bridge forces real UDC conversion, so
        // using it here would default to "AUTO_UDC" for a still-finite renewal and silently null
        // out an otherwise-correct proposed_end_date on submit (position_compensation_evaluations.go's
        // ContractEvaluationMgmtDecision nulls contract_to whenever mgmt_decision === "AUTO_UDC").
        decision: existingEval.suggested_duration_months === 0 ? "AUTO_UDC" : "APPROVE_RENEWAL",
        proposedSalary: existingEval.proposed_basic_salary || item.basic_salary,
        proposedMonths: existingEval.suggested_duration_months || 6,
        directExecute: true,
      });
    }
  };

  const submitSupervisorReview = () => {
    if (!scoringItem) return;
    supervisorScoreMutation.mutate(
      {
        id: scoringItem.id,
        payload: {
          supervisor_score: scoreForm.score,
          supervisor_recommendation: scoreForm.recommendation,
          supervisor_notes: scoreForm.notes,
          attendance_rate: scoreForm.attendanceRate,
        },
      },
      {
        onSuccess: () => setScoringItem(null),
      }
    );
  };

  const submitMgmtReview = () => {
    if (!decisionItem) return;
    mgmtDecisionMutation.mutate(
      {
        id: decisionItem.id,
        payload: {
          mgmt_decision: decisionForm.decision,
          proposed_basic_salary: decisionForm.proposedSalary,
          proposed_duration_months: decisionForm.proposedMonths,
          proposed_start_date: decisionItem.suggested_contract_from,
          proposed_end_date: decisionItem.suggested_contract_to,
          direct_execute: decisionForm.directExecute,
        },
      },
      {
        onSuccess: () => setDecisionItem(null),
      }
    );
  };

  const executeBatchRenew = () => {
    const selectedItems = (expiringQuery.data?.data || [])
      .filter((item) => selectedEmpIds.includes(item.employee_id))
      .map((item) => {
        const nextStart = new Date(item.contract_to);
        nextStart.setDate(nextStart.getDate() + 1);
        const nextStartStr = nextStart.toISOString().split("T")[0];

        let nextEndStr = "";
        if (!item.is_udc_cap_reached) {
          const nextEnd = new Date(nextStart);
          nextEnd.setMonth(nextEnd.getMonth() + 6);
          nextEnd.setDate(nextEnd.getDate() - 1);
          nextEndStr = nextEnd.toISOString().split("T")[0];
        }

        return {
          employee_id: item.employee_id,
          current_contract_id: item.current_contract_id,
          start_date: nextStartStr,
          end_date: nextEndStr || undefined,
          new_basic_salary: item.basic_salary,
        };
      });

    batchRenewMutation.mutate(
      {
        items: selectedItems,
        change_reason: batchReason,
      },
      {
        onSuccess: () => {
          setIsBatchRenewOpen(false);
          setSelectedEmpIds([]);
        },
      }
    );
  };

  return (
    <div className="space-y-6 text-xs text-slate-700 dark:text-slate-300">
      {/* Top Header & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileText className={`w-5 h-5 ${themeConfig.textAccent}`} />
            Contract Evaluation & Batch Renewal Board (ផ្ទាំងវាយតម្លៃកិច្ចសន្យា)
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Monitor upcoming contract expiries, evaluate performance, and execute high-speed batch renewals (1,000+ workers)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex items-center gap-1.5 transition-colors font-medium cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Progression Rules
          </button>

          <button
            onClick={handlePrintEvaluationCards}
            disabled={selectedEmpIds.length === 0}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex items-center gap-1.5 transition-colors font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Evaluation Cards ({selectedEmpIds.length})
          </button>

          <button
            onClick={() => generateBatchMutation.mutate(45)}
            disabled={generateBatchMutation.isPending}
            className="px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 flex items-center gap-1.5 transition-colors font-medium disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${generateBatchMutation.isPending ? "animate-spin" : ""}`} />
            Sync Evaluation Queue
          </button>

          <button
            onClick={() => setIsBatchRenewOpen(true)}
            disabled={selectedEmpIds.length === 0}
            className={`px-4 py-1.5 rounded-lg text-white font-semibold flex items-center gap-1.5 shadow-sm transition-opacity ${themeConfig.bgButton} hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Batch Renew ({selectedEmpIds.length})
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          onClick={() => setUrgencyFilter("")}
          className={`p-3.5 rounded-xl border transition-all duration-200 cursor-pointer hover:scale-[1.02] hover:shadow-md ${
            urgencyFilter === ""
              ? "border-blue-500 dark:border-blue-600 ring-1 ring-blue-500 dark:ring-blue-600 bg-blue-50/20 dark:bg-blue-950/10"
              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium">Expiring in ≤ 60 Days</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100">{metrics.total}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Active contracts</div>
        </div>

        <div
          onClick={() => setUrgencyFilter("URGENT_15")}
          className={`p-3.5 rounded-xl border transition-all duration-200 cursor-pointer hover:scale-[1.02] hover:shadow-md ${
            urgencyFilter === "URGENT_15"
              ? "border-rose-500 dark:border-rose-400 ring-1 ring-rose-500 dark:ring-rose-400 bg-rose-100/40 dark:bg-rose-950/40"
              : "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 mb-1">
            <span className="text-[11px] font-semibold">Urgent (≤ 15 Days)</span>
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-rose-700 dark:text-rose-300">{metrics.urgent}</div>
          <div className="text-[10px] text-rose-500/80 mt-0.5">Requires immediate notice</div>
        </div>

        <div
          onClick={() => setUrgencyFilter("SOON_30")}
          className={`p-3.5 rounded-xl border transition-all duration-200 cursor-pointer hover:scale-[1.02] hover:shadow-md ${
            urgencyFilter === "SOON_30"
              ? "border-amber-500 dark:border-amber-400 ring-1 ring-amber-500 dark:ring-amber-400 bg-amber-100/40 dark:bg-amber-950/40"
              : "bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 mb-1">
            <span className="text-[11px] font-semibold">Expiring in 16–30 Days</span>
            <AlertCircle className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-amber-700 dark:text-amber-300">{metrics.soon}</div>
          <div className="text-[10px] text-amber-500/80 mt-0.5">Ready for supervisor review</div>
        </div>

        <div
          onClick={() => setUrgencyFilter("UDC_CAP")}
          className={`p-3.5 rounded-xl border transition-all duration-200 cursor-pointer hover:scale-[1.02] hover:shadow-md ${
            urgencyFilter === "UDC_CAP"
              ? "border-purple-500 dark:border-purple-400 ring-1 ring-purple-500 dark:ring-purple-400 bg-purple-100/40 dark:bg-purple-950/40"
              : "bg-purple-50/70 dark:bg-purple-950/30 border-purple-200 dark:border-purple-900/60 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-purple-600 dark:text-purple-400 mb-1">
            <span className="text-[11px] font-semibold">24-Month Cap (Auto-UDC)</span>
            <Users className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-purple-700 dark:text-purple-300">{metrics.capReached}</div>
          <div className="text-[10px] text-purple-500/80 mt-0.5">Art. 67 Permanent conversion</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search employee code, name, department..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:border-blue-500"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
          >
            <option value="">All Urgency Tiers</option>
            <option value="URGENT_15">Urgent (≤ 15 Days)</option>
            <option value="SOON_30">Soon (16–30 Days)</option>
            <option value="NORMAL_45">Normal (31–45 Days)</option>
            <option value="UPCOMING_60">Upcoming (46–60 Days)</option>
            <option value="UDC_CAP">24-Month Cap (Auto-UDC)</option>
          </select>

          <select
            className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
            value={plantFilter}
            onChange={(e) => setPlantFilter(e.target.value)}
          >
            <option value="">All Plants</option>
            {plantsQuery.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="">All Departments</option>
            {deptsQuery.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Showing <span className="font-bold text-slate-800 dark:text-slate-200">{filteredList.length}</span> workers
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                <th className="p-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={selectedEmpIds.length === filteredList.length && filteredList.length > 0}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                  />
                </th>
                <th className="p-3 whitespace-nowrap">Employee ID</th>
                <th className="p-3 whitespace-nowrap">Employee Name</th>
                <th className="p-3 hidden xl:table-cell whitespace-nowrap">Location / Dept</th>
                <th className="p-3 whitespace-nowrap">Current Contract</th>
                <th className="p-3 whitespace-nowrap">Expiry Date</th>
                <th className="p-3 whitespace-nowrap">Days Left</th>
                <th className="p-3 whitespace-nowrap">Next Stage Suggestion</th>
                <th className="p-3 whitespace-nowrap">Evaluation Status</th>
                <th className="p-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-slate-400">
                    No expiring contracts matching the selected filters.
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => {
                  const isSelected = selectedEmpIds.includes(item.employee_id);
                  const isUrgent = item.days_remaining <= 15;

                  return (
                    <tr
                      key={item.employee_id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                        isSelected ? "bg-blue-50/50 dark:bg-blue-950/20" : ""
                      }`}
                    >
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(item.employee_id)}
                          className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                        />
                      </td>

                      <td className="p-3 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">{item.emp_code}</td>
                      <td className="p-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{item.full_name}</td>

                      <td className="p-3 hidden xl:table-cell">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {item.department?.name || "—"}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {item.plant?.name || ""} {item.line ? `• ${item.line.name}` : ""}
                        </div>
                      </td>

                      <td className="p-3 whitespace-nowrap">
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {item.contract_type?.name || "Fixed Duration"}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-0.5 font-mono whitespace-nowrap">
                          {formatCurrency(item.basic_salary)}
                        </div>
                      </td>

                      <td className="p-3 font-mono font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {item.contract_to}
                      </td>

                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            isUrgent
                              ? "bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800"
                              : "bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {item.days_remaining} days
                        </span>
                      </td>

                      <td className="p-3 whitespace-nowrap">
                        {item.is_udc_cap_reached ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
                            Auto-UDC (Permanent)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            FDC 6-Month Renewal
                          </span>
                        )}
                      </td>

                      <td className="p-3 whitespace-nowrap">
                        {item.evaluation_status ? (
                          (() => {
                            const config = EVALUATION_STATUS_MAP[item.evaluation_status] || {
                              label: item.evaluation_status.replace(/_/g, " "),
                              className: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
                            };
                            return (
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-semibold border ${config.className}`}
                              >
                                {config.label}
                              </span>
                            );
                          })()
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Pending Batch Sync</span>
                        )}
                      </td>

                      <td className="p-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenScoring(item)}
                            className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-[10px] font-medium cursor-pointer"
                          >
                            Supervisor Score
                          </button>
                          <button
                            onClick={() => handleOpenDecision(item)}
                            className="px-2 py-1 rounded bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[10px] font-semibold cursor-pointer"
                          >
                            Mgmt Review
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Supervisor Scoring Modal */}
      {scoringItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              Supervisor Performance Scoring (ការវាយតម្លៃថ្នាក់លើ)
            </h2>
            <div className="text-[11px] text-slate-500 border-b border-slate-100 dark:border-slate-800 pb-2">
              Worker: <span className="font-bold text-slate-800 dark:text-slate-200">{scoringItem.full_name}</span> ({scoringItem.emp_code})
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Supervisor Score (0 - 100 ពិន្ទុ)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs"
                  value={scoreForm.score}
                  onChange={(e) => setScoreForm({ ...scoreForm, score: parseFloat(e.target.value) || 0 })}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Attendance Rate (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs"
                  value={scoreForm.attendanceRate}
                  onChange={(e) => setScoreForm({ ...scoreForm, attendanceRate: parseFloat(e.target.value) || 0 })}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Supervisor Recommendation
                </label>
                <select
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs"
                  value={scoreForm.recommendation}
                  onChange={(e) =>
                    setScoreForm({
                      ...scoreForm,
                      recommendation: e.target.value as "RENEW" | "RENEW_WITH_PROMOTION" | "END",
                    })
                  }
                >
                  <option value="RENEW">Recommend Renewal (បន្តកិច្ចសន្យា)</option>
                  <option value="RENEW_WITH_PROMOTION">Recommend Renewal with Promotion (បន្ត + ដំឡើងតួនាទី)</option>
                  <option value="END">Do Not Renew / End Contract (បញ្ចប់កិច្ចសន្យា)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Supervisor Notes
                </label>
                <textarea
                  rows={2}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs"
                  placeholder="Notes regarding worker performance and output efficiency..."
                  value={scoreForm.notes}
                  onChange={(e) => setScoreForm({ ...scoreForm, notes: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setScoringItem(null)}
                className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={submitSupervisorReview}
                disabled={supervisorScoreMutation.isPending}
                className={`px-4 py-1.5 text-xs font-semibold text-white rounded-lg ${themeConfig.bgButton} cursor-pointer`}
              >
                {supervisorScoreMutation.isPending ? "Submitting..." : "Submit Review"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Management Decision Modal */}
      {decisionItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-blue-600" />
              Management Contract Decision (ការសម្រេចរបស់ថ្នាក់ដឹកនាំ)
            </h2>
            <div className="text-[11px] text-slate-500 border-b border-slate-100 dark:border-slate-800 pb-2">
              Worker: <span className="font-bold text-slate-800 dark:text-slate-200">{decisionItem.full_name}</span> ({decisionItem.emp_code})
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Management Decision
                </label>
                <select
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs"
                  value={decisionForm.decision}
                  onChange={(e) =>
                    setDecisionForm({
                      ...decisionForm,
                      decision: e.target.value as "APPROVE_RENEWAL" | "AUTO_UDC" | "TERMINATE",
                    })
                  }
                >
                  <option value="APPROVE_RENEWAL">Approve FDC Renewal (យល់ព្រមបន្តកិច្ចសន្យា)</option>
                  <option value="AUTO_UDC">Approve Permanent Contract UDC (បន្តកិច្ចសន្យាអចិន្ត្រៃយ៍)</option>
                  <option value="TERMINATE">Non-Renewal / Terminate at Expiry (មិនបន្ត / បញ្ចប់កិច្ចសន្យា)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Proposed Basic Monthly Salary ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs"
                  value={decisionForm.proposedSalary}
                  onChange={(e) => setDecisionForm({ ...decisionForm, proposedSalary: parseFloat(e.target.value) || 0 })}
                />
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Direct Contract Execution</p>
                  <p className="text-[10px] text-slate-400">Instantly activate new contract without mobile ESS wait</p>
                </div>
                <input
                  type="checkbox"
                  checked={decisionForm.directExecute}
                  onChange={(e) => setDecisionForm({ ...decisionForm, directExecute: e.target.checked })}
                  className="rounded text-blue-600"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setDecisionItem(null)}
                className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={submitMgmtReview}
                disabled={mgmtDecisionMutation.isPending}
                className={`px-4 py-1.5 text-xs font-semibold text-white rounded-lg ${themeConfig.bgButton} cursor-pointer`}
              >
                {mgmtDecisionMutation.isPending ? "Executing..." : "Confirm Decision"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Renewal Confirmation Modal */}
      {isBatchRenewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className={`w-4 h-4 ${themeConfig.textAccent}`} />
              Confirm Batch Contract Renewal (ដំណើរការបន្តកិច្ចសន្យាជាក្រុម)
            </h2>
            <p className="text-[11px] text-slate-500">
              You are about to renew contracts for <strong>{selectedEmpIds.length}</strong> selected factory workers in a single atomic transaction.
            </p>

            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span>Selected Workers:</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">{selectedEmpIds.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Permanent (UDC) Auto-Conversions:</span>
                <span className="font-bold text-purple-600">
                  {
                    (expiringQuery.data?.data || []).filter(
                      (i) => selectedEmpIds.includes(i.employee_id) && i.is_udc_cap_reached
                    ).length
                  }
                </span>
              </div>
              <div className="flex justify-between">
                <span>Standard FDC Renewals:</span>
                <span className="font-bold text-emerald-600">
                  {
                    (expiringQuery.data?.data || []).filter(
                      (i) => selectedEmpIds.includes(i.employee_id) && !i.is_udc_cap_reached
                    ).length
                  }
                </span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Batch Audit Change Reason
              </label>
              <input
                type="text"
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs"
                value={batchReason}
                onChange={(e) => setBatchReason(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setIsBatchRenewOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={executeBatchRenew}
                disabled={batchRenewMutation.isPending}
                className={`px-5 py-1.5 text-xs font-semibold text-white rounded-lg shadow-sm ${themeConfig.bgButton} cursor-pointer`}
              >
                {batchRenewMutation.isPending ? "Processing 1,000 renewals..." : `Execute ${selectedEmpIds.length} Renewals`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PDF Report Viewer Modal */}
      <PdfViewerModal
        isOpen={pdfModalState.isOpen}
        onClose={() => setPdfModalState((prev) => ({ ...prev, isOpen: false }))}
        url={pdfModalState.url}
        title={pdfModalState.title}
        subtitle={pdfModalState.subtitle}
        filename={pdfModalState.filename}
        isLoading={pdfModalState.isLoading}
        errorMessage={pdfModalState.errorMessage}
      />

      {/* Contract Progression Settings Modal */}
      <EmploymentContractStageSettingModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
