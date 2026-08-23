import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchBankAccounts,
  fetchCodeHistory,
  fetchContractHistory,
  fetchDisciplinaryRecordDetail,
  fetchDisciplinaryRecords,
  fetchDocuments,
  fetchEmployeeAuditLog,
  fetchEmployeeFamily,
  fetchEmployeePaymentSettings,
  fetchEmploymentContracts,
  createEmploymentContract,
  patchEmploymentContract,
  deleteEmploymentContract,
  fetchPositionHistory,
  printContract,
} from "@/lib/api/employees";
import { EmploymentContractCreateReq } from "@/lib/api/types";
import { workforceKeys } from "@/lib/api/queryKeys";

/**
 * One hook per §4.2 sub-resource endpoint. The old mock nested all of these under a single
 * `GET /employees/:id` response (Employee.contracts, .bankAccounts, etc.) — the real backend splits
 * each into its own endpoint (backend/api/v1/workforce/{position_compensation,documents,
 * disciplinary}.go), so each drawer tab now fetches its own slice instead of reading it off the
 * Employee object. See todos/MOD-01_HRM_Workforce_frontend.md Phase 7's contract-drift note.
 */

export function useEmployeePositionsQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.positions(employeeId ?? ""),
    queryFn: () => fetchPositionHistory(employeeId as string),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

export function useEmployeeContractsQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.contracts(employeeId ?? ""),
    queryFn: () => fetchContractHistory(employeeId as string),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

// Not a useQuery: every print must hit the server fresh (nothing is cached/persisted — see
// printContract's doc comment), so this is a mutation the caller triggers on each Print click.
export function useContractPrintMutation() {
  return useMutation({
    mutationFn: ({ employeeId, contractId }: { employeeId: string; contractId: string }) =>
      printContract(employeeId, contractId),
  });
}

export function useEmployeeBankAccountsQuery(employeeId: string | null, unmask: boolean) {
  return useQuery({
    queryKey: workforceKeys.bankAccounts(employeeId ?? "", unmask),
    queryFn: () => fetchBankAccounts(employeeId as string, unmask),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

export function useEmployeeDocumentsQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.documents(employeeId ?? ""),
    queryFn: () => fetchDocuments(employeeId as string),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

export function useEmployeeDisciplinaryRecordsQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.disciplinary(employeeId ?? ""),
    queryFn: () => fetchDisciplinaryRecords(employeeId as string),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

export function useDisciplinaryRecordDetailQuery(employeeId: string | null, recordId: string | null) {
  return useQuery({
    queryKey: workforceKeys.disciplinaryDetail(employeeId ?? "", recordId ?? ""),
    queryFn: () => fetchDisciplinaryRecordDetail(employeeId as string, recordId as string),
    enabled: employeeId !== null && recordId !== null,
    staleTime: 30 * 1000,
  });
}

export function useEmployeeCodeHistoryQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.codeHistory(employeeId ?? ""),
    queryFn: () => fetchCodeHistory(employeeId as string),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

export function useEmployeeAuditLogQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.employeeAuditLog(employeeId ?? ""),
    queryFn: () => fetchEmployeeAuditLog(employeeId as string),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

export function useEmployeePaymentSettingsQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.employeePaymentSettings(employeeId ?? ""),
    queryFn: () => fetchEmployeePaymentSettings(employeeId as string),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

export function useEmployeeFamilyQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.family(employeeId ?? ""),
    queryFn: () => fetchEmployeeFamily(employeeId as string),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

export function useEmploymentContractsQuery() {
  return useQuery({
    queryKey: workforceKeys.employmentContracts(),
    queryFn: fetchEmploymentContracts,
    staleTime: 60 * 1000,
  });
}

export function useCreateEmploymentContractMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: EmploymentContractCreateReq) => createEmploymentContract(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employmentContracts() });
    },
  });
}

export function usePatchEmploymentContractMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<EmploymentContractCreateReq> }) =>
      patchEmploymentContract(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employmentContracts() });
      queryClient.invalidateQueries({ queryKey: workforceKeys.contractStageSetting() });
    },
  });
}

export function useDeleteEmploymentContractMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteEmploymentContract(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employmentContracts() });
    },
  });
}



