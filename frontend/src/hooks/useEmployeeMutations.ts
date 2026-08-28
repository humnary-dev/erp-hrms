import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createBankAccount,
  createDisciplinaryRecord,
  createEmployee,
  createEmployeeFamilyMember,
  createEmployeeJobHistory,
  createPositionChange,
  deleteEmployeeFamilyMember,
  deleteEmployeeJobHistory,
  eraseEmployeePii,
  exportEmployees,
  patchBankAccount,
  patchEmployee,
  patchEmployeeFamilyMember,
  patchEmployeeJobHistory,
  patchEmployeeNationalId,
  reinstateEmployee,
  terminateEmployee,
  patchDisciplinaryRecord,
  approveDisciplinaryRecord,
  uploadDisciplinaryScan,
  printDisciplinaryRecord,
} from "@/lib/api/employees";
import {
  createEmployeeUnionMembership,
  patchEmployeeUnionMembership,
} from "@/lib/api/unions";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  CreateBankAccountRequest,
  CreateDisciplinaryRecordRequest,
  CreateEmployeeRequest,
  CreateFamilyMemberRequest,
  CreateJobHistoryRequest,
  CreatePositionChangeRequest,
  EmployeeExportReq,
  EmployeePatchRequest,
  PatchBankAccountRequest,
  PatchFamilyMemberRequest,
  PatchJobHistoryRequest,
  ReinstateEmployeeRequest,
  TerminateEmployeeRequest,
  DisciplinaryPatchReq,
  CreateEmployeeUnionRequest,
  PatchEmployeeUnionRequest,
} from "@/lib/api/types";

export function useCreateEmployeeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateEmployeeRequest) => createEmployee(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "employees", "count"] });
    },
  });
}

interface IssueDisciplinaryRecordArgs {
  employeeId: string;
  payload: CreateDisciplinaryRecordRequest;
}

export function useIssueDisciplinaryRecordMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, payload }: IssueDisciplinaryRecordArgs) => createDisciplinaryRecord(employeeId, payload),
    onSettled: (_data, _err, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.disciplinary(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
    },
  });
}

export function usePatchDisciplinaryRecordMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, recordId, payload }: { employeeId: string; recordId: string; payload: DisciplinaryPatchReq }) =>
      patchDisciplinaryRecord(employeeId, recordId, payload),
    onSuccess: (_, { employeeId, recordId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.disciplinary(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.disciplinaryDetail(employeeId, recordId) });
    },
  });
}

export function useApproveDisciplinaryRecordMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, recordId }: { employeeId: string; recordId: string }) =>
      approveDisciplinaryRecord(employeeId, recordId),
    onSuccess: (_, { employeeId, recordId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.disciplinary(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.disciplinaryDetail(employeeId, recordId) });
    },
  });
}

export function useUploadDisciplinaryScanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      employeeId,
      recordId,
      file,
      docCategory,
    }: {
      employeeId: string;
      recordId: string;
      file: File;
      docCategory?: "DAMAGE_PHOTO" | "SIGNED_ACKNOWLEDGEMENT" | "OTHER";
    }) => uploadDisciplinaryScan(employeeId, recordId, file, docCategory),
    onSuccess: (_, { employeeId, recordId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.disciplinary(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.disciplinaryDetail(employeeId, recordId) });
    },
  });
}

export function useTerminateEmployeeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: TerminateEmployeeRequest }) =>
      terminateEmployee(employeeId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "terminations"] });
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "employees", "count"] });
    },
  });
}

export function useReinstateEmployeeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: ReinstateEmployeeRequest }) =>
      reinstateEmployee(employeeId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "terminations"] });
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "employees", "count"] });
    },
  });
}

export function usePatchEmployeeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: EmployeePatchRequest }) =>
      patchEmployee(employeeId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
    },
  });
}

// Backfills the employee's national_id from a confirmed NATIONAL_ID document upload. Backend is
// blank-only (never overwrites), so onSuccess just refreshes the detail/list caches so the Personal
// & PII tab reflects the now-populated field.
export function usePatchEmployeeNationalIdMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, nationalId, changeReason }: { employeeId: string; nationalId: string; changeReason?: string }) =>
      patchEmployeeNationalId(employeeId, nationalId, changeReason),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
    },
  });
}

export function useCreatePositionChangeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: CreatePositionChangeRequest }) =>
      createPositionChange(employeeId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.positions(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
    },
  });
}

export function useCreateBankAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: CreateBankAccountRequest }) =>
      createBankAccount(employeeId, payload),
    onSuccess: (_result, { employeeId }) => {
      // bankAccounts() keys off an `unmask` boolean too — invalidate by prefix so both the masked
      // and unmasked query variants refetch, not just whichever one is currently mounted.
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "employees", employeeId, "bank-accounts"] });
    },
  });
}

export function usePatchBankAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, accountId, payload }: { employeeId: string; accountId: string; payload: PatchBankAccountRequest }) =>
      patchBankAccount(employeeId, accountId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "employees", employeeId, "bank-accounts"] });
    },
  });
}

/** Always fails — see employees.ts's eraseEmployeePii doc comment (no backend route exists). Kept
 *  as a real mutation (rather than deleting the feature outright) so the UI surfaces a clear,
 *  honest error instead of the button silently vanishing. */
export function useErasePiiMutation() {
  return useMutation({
    mutationFn: ({ employeeId, reason }: { employeeId: string; reason: string }) => eraseEmployeePii(employeeId, reason),
  });
}

export function useCreateFamilyMemberMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: CreateFamilyMemberRequest }) =>
      createEmployeeFamilyMember(employeeId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.family(employeeId) });
    },
  });
}

export function usePatchFamilyMemberMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      employeeId,
      familyId,
      payload,
    }: {
      employeeId: string;
      familyId: string;
      payload: PatchFamilyMemberRequest;
    }) => patchEmployeeFamilyMember(employeeId, familyId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.family(employeeId) });
    },
  });
}

export function useDeleteFamilyMemberMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, familyId }: { employeeId: string; familyId: string }) =>
      deleteEmployeeFamilyMember(employeeId, familyId),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.family(employeeId) });
    },
  });
}

export function useCreateJobHistoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: CreateJobHistoryRequest }) =>
      createEmployeeJobHistory(employeeId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.jobHistory(employeeId) });
    },
  });
}

export function usePatchJobHistoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      employeeId,
      jobHistoryId,
      payload,
    }: {
      employeeId: string;
      jobHistoryId: string;
      payload: PatchJobHistoryRequest;
    }) => patchEmployeeJobHistory(employeeId, jobHistoryId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.jobHistory(employeeId) });
    },
  });
}

export function useDeleteJobHistoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, jobHistoryId }: { employeeId: string; jobHistoryId: string }) =>
      deleteEmployeeJobHistory(employeeId, jobHistoryId),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.jobHistory(employeeId) });
    },
  });
}

export function usePrintDisciplinaryRecordMutation() {
  return useMutation({
    mutationFn: ({ employeeId, recordId }: { employeeId: string; recordId: string }) =>
      printDisciplinaryRecord(employeeId, recordId),
  });
}

export function useExportEmployeesMutation() {
  return useMutation({
    mutationFn: (payload: EmployeeExportReq) => exportEmployees(payload),
  });
}

export function useCreateEmployeeUnionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, payload }: { employeeId: string; payload: CreateEmployeeUnionRequest }) =>
      createEmployeeUnionMembership(employeeId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeUnions(employeeId) });
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "employee-union-board"] });
    },
  });
}

export function usePatchEmployeeUnionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      employeeId,
      membershipId,
      payload,
    }: {
      employeeId: string;
      membershipId: string;
      payload: PatchEmployeeUnionRequest;
    }) => patchEmployeeUnionMembership(employeeId, membershipId, payload),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeUnions(employeeId) });
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "employee-union-board"] });
    },
  });
}


