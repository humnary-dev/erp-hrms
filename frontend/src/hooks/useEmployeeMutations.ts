import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createBankAccount,
  createDisciplinaryRecord,
  createEmployee,
  createEmployeeFamilyMember,
  createPositionChange,
  deleteEmployeeFamilyMember,
  eraseEmployeePii,
  patchBankAccount,
  patchEmployee,
  patchEmployeeFamilyMember,
  reinstateEmployee,
  terminateEmployee,
} from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  CreateBankAccountRequest,
  CreateDisciplinaryRecordRequest,
  CreateEmployeeRequest,
  CreateFamilyMemberRequest,
  CreatePositionChangeRequest,
  EmployeePatchRequest,
  PatchBankAccountRequest,
  PatchFamilyMemberRequest,
  ReinstateEmployeeRequest,
  TerminateEmployeeRequest,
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
      // A SUSPENSION-type record auto-suspends the employee server-side (disciplinary.go), so the
      // detail/list queries need a real refetch, not just the disciplinary-records list — no
      // client-side optimistic guess at status here since the auto-suspension rule lives entirely
      // server-side now.
      queryClient.invalidateQueries({ queryKey: workforceKeys.disciplinary(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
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

