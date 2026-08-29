import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchEmployeeCodeConfig, fetchPaymentSettings } from "@/lib/api/employees";
import {
  fetchProfileSetting,
  fetchAnnualLeavePaymentSetting,
  updateAnnualLeavePaymentSetting,
  fetchAnnualLeaveEntitleTiers,
  createAnnualLeaveEntitleTier,
  updateAnnualLeaveEntitleTier,
  deleteAnnualLeaveEntitleTier,
  fetchSeniorityBonusTiers,
  createSeniorityBonusTier,
  updateSeniorityBonusTier,
  deleteSeniorityBonusTier,
  fetchSalaryTaxBrackets,
  createSalaryTaxBracket,
  updateSalaryTaxBracket,
  deleteSalaryTaxBracket,
  fetchMaternityLeavePaymentSetting,
  updateMaternityLeavePaymentSetting,
  fetchContractSeveranceSetting,
  updateContractSeveranceSetting,
  fetchSeniorityPaymentSetting,
  updateSeniorityPaymentSetting,
  fetchMealAllowancePaymentSetting,
  updateMealAllowancePaymentSetting,
  fetchLunchAllowancePaymentSetting,
  updateLunchAllowancePaymentSetting,
  fetchExceedOvertimePaymentSetting,
  updateExceedOvertimePaymentSetting,
} from "@/lib/api/settings";
import { workforceKeys } from "@/lib/api/queryKeys";

/** GET /settings/profile — the tenant-configurable national ID length, age restriction, wage
 *  ceiling, and contract-end-pattern policy (the same values Plants → Profile Setting edits via
 *  ProfileSettingsModal). Do not reintroduce a client-side-only fallback source for these: a
 *  hardcoded default that silently diverges from this tenant's actual configured policy is exactly
 *  what caused national-ID-length validation to disagree between the wizard and the real backend
 *  rule (nationalIDLengthRule) before this hook existed. */
export function useProfileSettingQuery() {
  return useQuery({
    queryKey: workforceKeys.profileSetting(),
    queryFn: fetchProfileSetting,
    staleTime: 5 * 60 * 1000,
  });
}

export function useEmployeeCodeConfigQuery() {
  return useQuery({
    queryKey: workforceKeys.employeeCodeConfig(),
    queryFn: fetchEmployeeCodeConfig,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePaymentSettingsQuery() {
  return useQuery({
    queryKey: workforceKeys.paymentSettings(),
    queryFn: fetchPaymentSettings,
  });
}

// ----------------------------------------------------------------------------
// Settings Module — Payroll Policy Config (Settings_Module_frontend.md Phase 1)
// ----------------------------------------------------------------------------

// 1. Annual Leave Payment
export function useAnnualLeavePaymentSettingQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.annualLeavePayment(),
    queryFn: fetchAnnualLeavePaymentSetting,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useUpdateAnnualLeavePaymentSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAnnualLeavePaymentSetting,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.annualLeavePayment() }),
  });
}

// 2. Annual Leave Entitlement Tiers
export function useAnnualLeaveEntitleTiersQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.annualLeaveEntitleTiers(),
    queryFn: fetchAnnualLeaveEntitleTiers,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useCreateAnnualLeaveEntitleTier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAnnualLeaveEntitleTier,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.annualLeaveEntitleTiers() }),
  });
}

export function useUpdateAnnualLeaveEntitleTier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { start_year: number; annual_leave_amount_per_year: number } }) =>
      updateAnnualLeaveEntitleTier(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.annualLeaveEntitleTiers() }),
  });
}

export function useDeleteAnnualLeaveEntitleTier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAnnualLeaveEntitleTier,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.annualLeaveEntitleTiers() }),
  });
}

// 3. Seniority Bonus Tiers
export function useSeniorityBonusTiersQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.seniorityBonusTiers(),
    queryFn: fetchSeniorityBonusTiers,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useCreateSeniorityBonusTier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSeniorityBonusTier,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.seniorityBonusTiers() }),
  });
}

export function useUpdateSeniorityBonusTier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { seniority_start_year: number; seniority_bonus_per_month: number } }) =>
      updateSeniorityBonusTier(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.seniorityBonusTiers() }),
  });
}

export function useDeleteSeniorityBonusTier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteSeniorityBonusTier,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.seniorityBonusTiers() }),
  });
}

// 4. Salary Tax Brackets
export function useSalaryTaxBracketsQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.salaryTaxBrackets(),
    queryFn: fetchSalaryTaxBrackets,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useCreateSalaryTaxBracket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSalaryTaxBracket,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.salaryTaxBrackets() }),
  });
}

export function useUpdateSalaryTaxBracket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { start_amount: number; rate_by_percentage: number; deduction_allowance: number } }) =>
      updateSalaryTaxBracket(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.salaryTaxBrackets() }),
  });
}

export function useDeleteSalaryTaxBracket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteSalaryTaxBracket,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.salaryTaxBrackets() }),
  });
}

// 5. Maternity Leave Payment
export function useMaternityLeavePaymentSettingQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.maternityLeavePayment(),
    queryFn: fetchMaternityLeavePaymentSetting,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useUpdateMaternityLeavePaymentSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateMaternityLeavePaymentSetting,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.maternityLeavePayment() }),
  });
}

// 6. Contract Severance
export function useContractSeveranceSettingQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.contractSeverance(),
    queryFn: fetchContractSeveranceSetting,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useUpdateContractSeveranceSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateContractSeveranceSetting,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.contractSeverance() }),
  });
}

// 7. Seniority Payment
export function useSeniorityPaymentSettingQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.seniorityPayment(),
    queryFn: fetchSeniorityPaymentSetting,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useUpdateSeniorityPaymentSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateSeniorityPaymentSetting,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.seniorityPayment() }),
  });
}

// 8. Meal Allowance Payment
export function useMealAllowancePaymentSettingQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.mealAllowancePayment(),
    queryFn: fetchMealAllowancePaymentSetting,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useUpdateMealAllowancePaymentSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateMealAllowancePaymentSetting,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.mealAllowancePayment() }),
  });
}

// 9. Lunch Allowance Payment
export function useLunchAllowancePaymentSettingQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.lunchAllowancePayment(),
    queryFn: fetchLunchAllowancePaymentSetting,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useUpdateLunchAllowancePaymentSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateLunchAllowancePaymentSetting,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.lunchAllowancePayment() }),
  });
}

// 10. Exceed Overtime Payment
export function useExceedOvertimePaymentSettingQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: workforceKeys.exceedOvertimePayment(),
    queryFn: fetchExceedOvertimePaymentSetting,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useUpdateExceedOvertimePaymentSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateExceedOvertimePaymentSetting,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.exceedOvertimePayment() }),
  });
}
