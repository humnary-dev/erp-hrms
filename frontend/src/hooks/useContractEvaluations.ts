import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  getContractStageSetting,
  putContractStageSetting,
  getContractNextSuggestion,
  getContractExpiringList,
  getContractEvaluations,
  generateContractEvaluationBatch,
  submitSupervisorScore,
  submitMgmtDecision,
  batchRenewContracts,
  submitWorkerDecision,
  printEvaluationCardsPdf,
} from "@/lib/api/contractEvaluations";
import {
  EmploymentContractStageSettingDTO,
  ContractBatchRenewRequest,
  ContractEvaluationSupervisorScoreRequest,
  ContractEvaluationMgmtDecisionRequest,
  ContractWorkerDecisionRequest,
} from "@/lib/api/types";

export function useContractStageSettingQuery() {
  return useQuery({
    queryKey: workforceKeys.contractStageSetting(),
    queryFn: getContractStageSetting,
  });
}

export function useContractStageSettingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: EmploymentContractStageSettingDTO) =>
      putContractStageSetting(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.contractStageSetting() });
    },
  });
}

export function useContractNextSuggestionQuery(employeeId: string, enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.contractNextSuggestion(employeeId),
    queryFn: () => getContractNextSuggestion(employeeId),
    enabled: Boolean(employeeId) && enabled,
  });
}

export function useContractExpiringQuery(params?: {
  within_days?: number;
  plant_id?: string;
  department_id?: string;
  urgency_tier?: string;
  contract_type_code?: string;
}) {
  return useQuery({
    queryKey: workforceKeys.contractExpiring(params),
    queryFn: () => getContractExpiringList(params),
  });
}

export function useContractEvaluationsQuery(params?: {
  status?: string;
  plant_id?: string;
  department_id?: string;
  page?: number;
  page_size?: number;
}) {
  return useQuery({
    queryKey: workforceKeys.contractEvaluations(params),
    queryFn: () => getContractEvaluations(params),
  });
}

export function useGenerateContractEvaluationBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (withinDays: number) => generateContractEvaluationBatch(withinDays),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function useSupervisorScoreMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ContractEvaluationSupervisorScoreRequest }) =>
      submitSupervisorScore(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function useMgmtDecisionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ContractEvaluationMgmtDecisionRequest }) =>
      submitMgmtDecision(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function useBatchRenewContractsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ContractBatchRenewRequest) => batchRenewContracts(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function useWorkerDecisionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ContractWorkerDecisionRequest }) =>
      submitWorkerDecision(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function usePrintEvaluationCardsMutation() {
  return useMutation({
    mutationFn: (employeeIds: string[]) => printEvaluationCardsPdf(employeeIds),
  });
}
