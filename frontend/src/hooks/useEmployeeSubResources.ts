import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchBankAccounts,
  fetchCodeHistory,
  fetchContractHistory,
  createContractHistory,
  fetchDisciplinaryRecordDetail,
  fetchDisciplinaryRecords,
  fetchDocuments,
  fetchEmployeeAuditLog,
  type EmployeeAuditLogQuery,
  fetchEmployeeFamily,
  fetchEmployeeJobHistory,
  fetchEmployeePaymentSettings,
  fetchEmploymentContracts,
  createEmploymentContract,
  patchEmploymentContract,
  deleteEmploymentContract,
  fetchPositionHistory,
  printContract,
  printContractsMerged,
  printEmployeeIdCards,
  printLaborMinistryCertification,
  printNssfForm,
  detectDocument,
  uploadDocument,
  type UploadDocumentPayload,
} from "@/lib/api/employees";
import { fetchEmployeeUnionMemberships } from "@/lib/api/unions";
import { ContractHistoryCreateRequest, EmploymentContractCreateReq } from "@/lib/api/types";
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

// Records a new contract row (initial or renewal) — POST /employees/:id/contracts. The backend
// supersedes whatever was previously ACTIVE for this employee (ContractCreate), so both the
// contract history list and the employee detail header (which surfaces latest_contract) need
// invalidating on success.
export function useCreateContractHistoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: ContractHistoryCreateRequest }) =>
      createContractHistory(employeeId, payload),
    onSuccess: (_data, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.contracts(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employeeId) });
    },
  });
}

// Not a useQuery: every print must hit the server fresh (the URL is a short-lived presign even
// when a stored report is re-served), so this is a mutation the caller triggers on each click.
// Pass regenerate:true to force a fresh generate + overwrite the attached report (used by the
// Actions dropdown's "Last Contract Report"); default re-serves a stored report if one is attached.
export function useContractPrintMutation() {
  return useMutation({
    mutationFn: ({ employeeId, contractId, regenerate }: { employeeId: string; contractId: string; regenerate?: boolean }) =>
      printContract(employeeId, contractId, regenerate ?? false),
  });
}

export function useContractsPrintMergedMutation() {
  return useMutation({
    mutationFn: (employeeIds: string[]) => printContractsMerged(employeeIds),
  });
}

// SelectedActionsDropdown.tsx's report menu — same "hit the server fresh on each click" shape as
// useContractPrintMutation above, nothing cached.
export function useEmployeeIdCardPrintMutation() {
  return useMutation({
    mutationFn: (employeeIds: string[]) => printEmployeeIdCards(employeeIds),
  });
}

export function useLaborMinistryCertificationPrintMutation() {
  return useMutation({
    mutationFn: (employeeId: string) => printLaborMinistryCertification(employeeId),
  });
}

export function useNssfFormPrintMutation() {
  return useMutation({
    mutationFn: (employeeId: string) => printNssfForm(employeeId),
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

// OCR field detection — runs on file selection to prefill the upload form. No invalidation: it
// stores nothing, so the documents list is unaffected.
export function useDetectDocumentMutation(employeeId: string) {
  return useMutation({
    mutationFn: ({ file, docType }: { file: File; docType: string }) => detectDocument(employeeId, file, docType),
  });
}

// Upload a document with the uploader-confirmed values; on success refresh the documents list so the
// vault shows the new row immediately.
export function useUploadDocumentMutation(employeeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UploadDocumentPayload) => uploadDocument(employeeId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.documents(employeeId) });
    },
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

export function useEmployeeAuditLogQuery(employeeId: string | null, filters?: EmployeeAuditLogQuery) {
  return useQuery({
    queryKey: workforceKeys.employeeAuditLog(employeeId ?? "", filters),
    queryFn: () => fetchEmployeeAuditLog(employeeId as string, filters),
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

export function useEmployeeUnionsQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.employeeUnions(employeeId ?? ""),
    queryFn: () => fetchEmployeeUnionMemberships(employeeId as string),
    enabled: employeeId !== null,
    staleTime: 30 * 1000,
  });
}

export function useEmployeeJobHistoryQuery(employeeId: string | null) {
  return useQuery({
    queryKey: workforceKeys.jobHistory(employeeId ?? ""),
    queryFn: () => fetchEmployeeJobHistory(employeeId as string),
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



