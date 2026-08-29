import { apiFetch } from "./client";
import {
  EmploymentContractStageSettingDTO,
  ContractNextSuggestionDTO,
  ContractExpiringItemDTO,
  ContractEvaluationItemDTO,
  ContractBatchRenewRequest,
  ContractBatchRenewResponse,
  ContractEvaluationSupervisorScoreRequest,
  ContractEvaluationMgmtDecisionRequest,
  ContractWorkerDecisionRequest,
  PaginatedDTO,
} from "./types";

export async function getContractStageSetting(): Promise<EmploymentContractStageSettingDTO> {
  return apiFetch<EmploymentContractStageSettingDTO>(
    "/settings/employment-contract-stage"
  );
}

export async function putContractStageSetting(
  payload: EmploymentContractStageSettingDTO
): Promise<void> {
  await apiFetch("/settings/employment-contract-stage", {
    method: "PUT",
    body: payload,
  });
}

export async function getContractNextSuggestion(
  employeeId: string
): Promise<ContractNextSuggestionDTO> {
  return apiFetch<ContractNextSuggestionDTO>(
    `/employees/${employeeId}/contracts/next`
  );
}

export async function getContractExpiringList(params?: {
  within_days?: number;
  plant_id?: string;
  department_id?: string;
  urgency_tier?: string;
  contract_type_code?: string;
}): Promise<{ data: ContractExpiringItemDTO[]; total: number }> {
  const query = new URLSearchParams();
  if (params?.within_days) query.set("within_days", String(params.within_days));
  if (params?.plant_id) query.set("plant_id", params.plant_id);
  if (params?.department_id) query.set("department_id", params.department_id);
  if (params?.urgency_tier) query.set("urgency_tier", params.urgency_tier);
  if (params?.contract_type_code) query.set("contract_type_code", params.contract_type_code);
  const qStr = query.toString() ? `?${query.toString()}` : "";
  return apiFetch<{ data: ContractExpiringItemDTO[]; total: number }>(
    `/contracts/expiring${qStr}`
  );
}

export async function getContractEvaluations(params?: {
  status?: string;
  plant_id?: string;
  department_id?: string;
  page?: number;
  page_size?: number;
}): Promise<PaginatedDTO<ContractEvaluationItemDTO>> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.plant_id) query.set("plant_id", params.plant_id);
  if (params?.department_id) query.set("department_id", params.department_id);
  if (params?.page) query.set("page", String(params.page));
  if (params?.page_size) query.set("page_size", String(params.page_size));
  const qStr = query.toString() ? `?${query.toString()}` : "";
  return apiFetch<PaginatedDTO<ContractEvaluationItemDTO>>(
    `/contracts/evaluations${qStr}`
  );
}

export async function generateContractEvaluationBatch(
  withinDays: number = 45
): Promise<{ generated_count: number }> {
  return apiFetch<{ generated_count: number }>(
    "/contracts/evaluations/generate-batch",
    {
      method: "POST",
      body: { within_days: withinDays },
    }
  );
}

export async function submitSupervisorScore(
  id: string,
  payload: ContractEvaluationSupervisorScoreRequest
): Promise<{ id: string; status: string }> {
  return apiFetch<{ id: string; status: string }>(
    `/contracts/evaluations/${id}/supervisor-score`,
    {
      method: "POST",
      body: payload,
    }
  );
}

export async function submitMgmtDecision(
  id: string,
  payload: ContractEvaluationMgmtDecisionRequest
): Promise<{ id: string; status: string }> {
  return apiFetch<{ id: string; status: string }>(
    `/contracts/evaluations/${id}/mgmt-decision`,
    {
      method: "POST",
      body: payload,
    }
  );
}

export async function batchRenewContracts(
  payload: ContractBatchRenewRequest
): Promise<ContractBatchRenewResponse> {
  return apiFetch<ContractBatchRenewResponse>("/contracts/batch-renew", {
    method: "POST",
    body: payload,
  });
}

export async function getMyPendingOffer(): Promise<unknown> {
  return apiFetch("/contracts/my-pending-offer");
}

export async function submitWorkerDecision(
  id: string,
  payload: ContractWorkerDecisionRequest
): Promise<{ id: string; status: string; is_renewed: boolean }> {
  return apiFetch<{ id: string; status: string; is_renewed: boolean }>(
    `/contracts/evaluations/${id}/worker-decision`,
    {
      method: "POST",
      body: payload,
    }
  );
}

export async function printEvaluationCardsPdf(
  employeeIds: string[]
): Promise<{ url: string; expires_in_seconds: number }> {
  return apiFetch<{ url: string; expires_in_seconds: number }>(
    "/contracts/evaluations/print-pdf",
    {
      method: "POST",
      body: { employee_ids: employeeIds },
    }
  );
}
