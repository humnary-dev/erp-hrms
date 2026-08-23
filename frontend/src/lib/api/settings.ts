import { apiFetch } from "./client";
import {
  AnnualLeavePaymentSettingDTO,
  AnnualLeaveEntitleTierDTO,
  SeniorityBonusTierDTO,
  SalaryTaxBracketDTO,
  MaternityLeavePaymentSettingDTO,
  ContractSeveranceSettingDTO,
  SeniorityPaymentSettingDTO,
  ProfileSettingDTO,
  AttendanceSettingDTO,
  MealAllowancePaymentSettingDTO,
  LunchAllowancePaymentSettingDTO,
  ExceedOvertimePaymentSettingDTO,
} from "./types";

// Settings_Module_backend.md Phase 2 has landed for all 7 routes below — these are plain
// apiFetch wrappers (same shape as employees.ts's fetchEmployeeCodeConfig/fetchPaymentSettings),
// not stubs. No client-side fallback data: the backend's own GET handlers already return each
// table's documented defaults when a tenant has no row yet (02-setting.md), so inventing a second
// set of defaults here would just be a second, driftable source of truth.

// 1. Annual Leave Payment (one row per tenant)
export async function fetchAnnualLeavePaymentSetting(): Promise<AnnualLeavePaymentSettingDTO> {
  return apiFetch<AnnualLeavePaymentSettingDTO>("/settings/annual-leave-payment");
}

export async function updateAnnualLeavePaymentSetting(data: AnnualLeavePaymentSettingDTO): Promise<void> {
  await apiFetch("/settings/annual-leave-payment", { method: "PUT", body: data });
}

// 2. Annual Leave Entitlement Tiers (multi-row)
export async function fetchAnnualLeaveEntitleTiers(): Promise<AnnualLeaveEntitleTierDTO[]> {
  const res = await apiFetch<{ data: AnnualLeaveEntitleTierDTO[] }>("/settings/annual-leave-entitlement-tiers");
  return res.data ?? [];
}

export async function createAnnualLeaveEntitleTier(data: { start_year: number; annual_leave_amount_per_year: number }): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/settings/annual-leave-entitlement-tiers", { method: "POST", body: data });
}

export async function updateAnnualLeaveEntitleTier(
  id: string,
  data: { start_year: number; annual_leave_amount_per_year: number }
): Promise<void> {
  await apiFetch(`/settings/annual-leave-entitlement-tiers/${id}`, { method: "PATCH", body: data });
}

export async function deleteAnnualLeaveEntitleTier(id: string): Promise<void> {
  await apiFetch(`/settings/annual-leave-entitlement-tiers/${id}`, { method: "DELETE" });
}

// 3. Seniority Bonus Tiers (multi-row)
export async function fetchSeniorityBonusTiers(): Promise<SeniorityBonusTierDTO[]> {
  const res = await apiFetch<{ data: SeniorityBonusTierDTO[] }>("/settings/seniority-bonus-tiers");
  return res.data ?? [];
}

export async function createSeniorityBonusTier(data: { seniority_start_year: number; seniority_bonus_per_month: number }): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/settings/seniority-bonus-tiers", { method: "POST", body: data });
}

export async function updateSeniorityBonusTier(
  id: string,
  data: { seniority_start_year: number; seniority_bonus_per_month: number }
): Promise<void> {
  await apiFetch(`/settings/seniority-bonus-tiers/${id}`, { method: "PATCH", body: data });
}

export async function deleteSeniorityBonusTier(id: string): Promise<void> {
  await apiFetch(`/settings/seniority-bonus-tiers/${id}`, { method: "DELETE" });
}

// 4. Salary Tax Brackets (multi-row)
export async function fetchSalaryTaxBrackets(): Promise<SalaryTaxBracketDTO[]> {
  const res = await apiFetch<{ data: SalaryTaxBracketDTO[] }>("/settings/salary-tax-brackets");
  return res.data ?? [];
}

export async function createSalaryTaxBracket(data: { start_amount: number; rate_by_percentage: number; deduction_allowance: number }): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/settings/salary-tax-brackets", { method: "POST", body: data });
}

export async function updateSalaryTaxBracket(
  id: string,
  data: { start_amount: number; rate_by_percentage: number; deduction_allowance: number }
): Promise<void> {
  await apiFetch(`/settings/salary-tax-brackets/${id}`, { method: "PATCH", body: data });
}

export async function deleteSalaryTaxBracket(id: string): Promise<void> {
  await apiFetch(`/settings/salary-tax-brackets/${id}`, { method: "DELETE" });
}

// 5. Maternity Leave Payment (one row per tenant)
export async function fetchMaternityLeavePaymentSetting(): Promise<MaternityLeavePaymentSettingDTO> {
  return apiFetch<MaternityLeavePaymentSettingDTO>("/settings/maternity-leave-payment");
}

export async function updateMaternityLeavePaymentSetting(data: MaternityLeavePaymentSettingDTO): Promise<void> {
  await apiFetch("/settings/maternity-leave-payment", { method: "PUT", body: data });
}

// 6. Contract Severance (one row per tenant)
export async function fetchContractSeveranceSetting(): Promise<ContractSeveranceSettingDTO> {
  return apiFetch<ContractSeveranceSettingDTO>("/settings/contract-severance");
}

export async function updateContractSeveranceSetting(data: ContractSeveranceSettingDTO): Promise<void> {
  await apiFetch("/settings/contract-severance", { method: "PUT", body: data });
}

// 7. Seniority Payment (one row per tenant)
export async function fetchSeniorityPaymentSetting(): Promise<SeniorityPaymentSettingDTO> {
  return apiFetch<SeniorityPaymentSettingDTO>("/settings/seniority-payment");
}

export async function updateSeniorityPaymentSetting(data: SeniorityPaymentSettingDTO): Promise<void> {
  await apiFetch("/settings/seniority-payment", { method: "PUT", body: data });
}

// 8. Profile Setting (one row per tenant)
export async function fetchProfileSetting(): Promise<ProfileSettingDTO> {
  return apiFetch<ProfileSettingDTO>("/settings/profile");
}

export async function updateProfileSetting(data: ProfileSettingDTO): Promise<void> {
  await apiFetch("/settings/profile", { method: "PUT", body: data });
}

// 9. Attendance Setting (one row per tenant)
export async function fetchAttendanceSetting(): Promise<AttendanceSettingDTO> {
  return apiFetch<AttendanceSettingDTO>("/settings/attendance");
}

export async function updateAttendanceSetting(data: AttendanceSettingDTO): Promise<void> {
  await apiFetch("/settings/attendance", { method: "PUT", body: data });
}

// 10. Meal Allowance Payment Setting (one row per tenant)
export async function fetchMealAllowancePaymentSetting(): Promise<MealAllowancePaymentSettingDTO> {
  return apiFetch<MealAllowancePaymentSettingDTO>("/settings/meal-allowance-payment");
}

export async function updateMealAllowancePaymentSetting(data: MealAllowancePaymentSettingDTO): Promise<void> {
  await apiFetch("/settings/meal-allowance-payment", { method: "PUT", body: data });
}

// 11. Lunch Allowance Payment Setting (one row per tenant)
export async function fetchLunchAllowancePaymentSetting(): Promise<LunchAllowancePaymentSettingDTO> {
  return apiFetch<LunchAllowancePaymentSettingDTO>("/settings/lunch-allowance-payment");
}

export async function updateLunchAllowancePaymentSetting(data: LunchAllowancePaymentSettingDTO): Promise<void> {
  await apiFetch("/settings/lunch-allowance-payment", { method: "PUT", body: data });
}

// 12. Exceed Overtime Payment Setting (one row per tenant)
export async function fetchExceedOvertimePaymentSetting(): Promise<ExceedOvertimePaymentSettingDTO> {
  return apiFetch<ExceedOvertimePaymentSettingDTO>("/settings/exceed-overtime-payment");
}

export async function updateExceedOvertimePaymentSetting(data: ExceedOvertimePaymentSettingDTO): Promise<void> {
  await apiFetch("/settings/exceed-overtime-payment", { method: "PUT", body: data });
}
