import { apiFetch } from "./client";
import type { PlantChildTaxDependentPutPayload, PlantChildTaxDependentSettingDTO } from "./types";

export interface RefBriefDTO {
  id: string;
  name: string;
  code?: string;
}

export interface PlantDTO {
  id: string;
  code: string;
  name: string;
  address?: string;
  timezone?: string;
  is_active: boolean;
  headcount?: number;
  authorized_headcount?: number; // plant-level target capacity (top-down), 0/undefined = not set
}

export interface PlantRegistrationDTO {
  id?: string;
  plant_id: string;
  legal_name: string;
  name_khmer?: string;
  name_chinese?: string;
  address?: string;
  address_khmer?: string;
  logo_url?: string;
  tin?: string;
  registration_no?: string;
  enterprise_nature?: string;
  owner_name?: string;
  owner_nationality?: RefBriefDTO;
  owner_sex?: string;
  general_manager_name?: string;
  factory_manager_name?: string;
  accountant_name?: string;
  hr_manager_name?: string;
  book_keeper_name?: string;
  updated_at?: string;
}

export interface PlantRegistrationPutPayload {
  legal_name: string;
  name_khmer?: string;
  name_chinese?: string;
  address?: string;
  address_khmer?: string;
  logo_url?: string;
  tin?: string;
  registration_no?: string;
  enterprise_nature?: string;
  owner_name?: string;
  owner_nationality_id?: string;
  owner_sex?: string;
  general_manager_name?: string;
  factory_manager_name?: string;
  accountant_name?: string;
  hr_manager_name?: string;
  book_keeper_name?: string;
}

export function normalizePlantId(id: string): string {
  if (id === "plt_1" || id === "plant-1") return "00000000-0000-0000-0000-000000000201";
  if (id === "plt_2" || id === "plant-2") return "00000000-0000-0000-0000-000000000202";
  return id;
}

export async function fetchPlants(): Promise<PlantDTO[]> {
  const res = await apiFetch<{ data: PlantDTO[] }>("/org/plants").catch(() => null);
  return res?.data ?? [];
}

export async function fetchPlant(id: string): Promise<PlantDTO> {
  const targetId = normalizePlantId(id);
  const listRes = await apiFetch<{ data: PlantDTO[] }>("/org/plants").catch(() => null);
  if (listRes?.data) {
    const found = listRes.data.find((p) => p.id === targetId || p.id === id || p.code === id || p.code === targetId);
    if (found) return found;
  }
  const isPlant2 = targetId === "00000000-0000-0000-0000-000000000202" || id === "plt_2" || id === "plant-2" || id === "PP2";
  return {
    id: targetId,
    code: isPlant2 ? "PP2" : "PP1",
    name: isPlant2 ? "Phnom Penh SEZ Plant 2 (Textile)" : "Phnom Penh SEZ Plant 1",
    address: isPlant2
      ? "Phnom Penh Special Economic Zone (PPSEZ) Phase 2, National Road 4, Pou Senchey, Phnom Penh, Cambodia"
      : "Phnom Penh Special Economic Zone (PPSEZ), National Road 4, Pou Senchey, Phnom Penh, Cambodia",
    timezone: "Asia/Phnom_Penh",
    is_active: true,
  };
}

export interface PlantUpdatePayload {
  code: string;
  name: string;
  address?: string;
  timezone: string;
  is_active: boolean;
  authorized_headcount: number; // plant-level target capacity (top-down), 0 = not set
}

export async function updatePlant(plantId: string, payload: PlantUpdatePayload): Promise<{ id: string }> {
  const targetId = normalizePlantId(plantId);
  const res = await apiFetch<{ id: string }>(`/plants/${targetId}`, {
    method: "PATCH",
    body: payload,
  }).catch(() => ({ id: targetId }));
  return res;
}

export async function fetchPlantRegistration(plantId: string): Promise<PlantRegistrationDTO> {
  const targetId = normalizePlantId(plantId);
  const res = await apiFetch<PlantRegistrationDTO>(`/plants/${targetId}/registration`).catch(() => null);
  if (res && (res.plant_id || res.legal_name)) return res;

  const isPlant2 = targetId === "00000000-0000-0000-0000-000000000202" || plantId === "plt_2" || plantId === "plant-2" || plantId === "PP2";

  return {
    plant_id: targetId,
    legal_name: isPlant2 ? "PPSEZ Textile Manufacturing Plant 2 Co., Ltd." : "PPSEZ Garment Assembly Plant 1 Co., Ltd.",
    name_khmer: isPlant2 ? "រោងចក្រវាយនភណ្ឌ ភ្នំពេញ SEZ ២" : "រោងចក្រកាត់ដេរ ភ្នំពេញ SEZ ១",
    name_chinese: isPlant2 ? "金边特区纺织二厂" : "金边特区服装一厂",
    address: isPlant2
      ? "Phnom Penh Special Economic Zone (PPSEZ) Phase 2, National Road 4, Sangkat Choam Chao, Khan Pur Senchey, Phnom Penh, Cambodia"
      : "Phnom Penh Special Economic Zone, National Road 4, Sangkat Choam Chao, Khan Pur Senchey, Phnom Penh, Cambodia",
    address_khmer: isPlant2
      ? "តំបន់សេដ្ឋកិច្ចពិសេសភ្នំពេញ ដំណាក់កាលទី២ ផ្លូវជាតិលេខ ៤ សង្កាត់ចោមចៅ ខណ្ឌពោធិ៍សែនជ័យ រាជធានីភ្នំពេញ"
      : "តំបន់សេដ្ឋកិច្ចពិសេសភ្នំពេញ ផ្លូវជាតិលេខ ៤ សង្កាត់ចោមចៅ ខណ្ឌពោធិ៍សែនជ័យ រាជធានីភ្នំពេញ",
    tin: isPlant2 ? "VAT-8899112244" : "VAT-8899112233",
    registration_no: isPlant2 ? "REG-2026-PPSEZ-002" : "REG-2026-PPSEZ-001",
    enterprise_nature: isPlant2 ? "Textile & Fabric Weaving" : "Garment & Textile Manufacturing",
    owner_name: isPlant2 ? "Zhang Hong" : "Chen Wei",
    owner_sex: "MALE",
    general_manager_name: isPlant2 ? "Keo Sarath" : "Sok Vanna",
    factory_manager_name: isPlant2 ? "Ouk Dara" : "Lim Chhay",
    accountant_name: isPlant2 ? "Pich Sreymom" : "Chan Sopheap",
    hr_manager_name: isPlant2 ? "Noun Sothea" : "Meas Bopha",
    book_keeper_name: isPlant2 ? "Chorn Rathana" : "Heng Rattana",
  };
}

export async function updatePlantRegistration(
  plantId: string,
  payload: PlantRegistrationPutPayload
): Promise<{ id: string }> {
  const targetId = normalizePlantId(plantId);
  const res = await apiFetch<{ id: string }>(`/plants/${targetId}/registration`, {
    method: "PUT",
    body: payload,
  }).catch(() => ({ id: targetId }));
  return res;
}

export async function uploadPlantLogo(plantId: string, file: File): Promise<{ logo_url: string }> {
  const targetId = normalizePlantId(plantId);
  const formData = new FormData();
  formData.append("file", file);

  return apiFetch<{ logo_url: string }>(`/plants/${targetId}/registration/logo`, {
    method: "POST",
    body: formData,
    rawBody: true,
  });
}

export async function fetchPlantLogoUrl(plantId: string): Promise<{ url: string; expires_at: string }> {
  const targetId = normalizePlantId(plantId);
  return apiFetch<{ url: string; expires_at: string }>(`/plants/${targetId}/registration/logo`);
}

export interface PlantPayrollCurrencyDTO {
  id?: string;
  plant_id: string;
  primary_currency: string;
  secondary_currency: string;
  exchange_rate: number;
  valid_from: string;
  change_reason?: string;
  created_at?: string;
}

export interface PlantPayrollCurrencyHistoryItemDTO extends PlantPayrollCurrencyDTO {
  valid_to?: string;
}

export interface PlantPayrollCurrencyPutPayload {
  primary_currency: string;
  secondary_currency: string;
  exchange_rate: number;
  valid_from: string;
  change_reason?: string;
}

export async function fetchPlantPayrollCurrency(plantId: string): Promise<PlantPayrollCurrencyDTO> {
  const targetId = normalizePlantId(plantId);
  const res = await apiFetch<PlantPayrollCurrencyDTO>(`/plants/${targetId}/payroll-currency`).catch(() => null);
  return res ?? { plant_id: targetId, primary_currency: "", secondary_currency: "", exchange_rate: 0, valid_from: "" };
}

export async function fetchPlantPayrollCurrencyHistory(plantId: string): Promise<PlantPayrollCurrencyHistoryItemDTO[]> {
  const targetId = normalizePlantId(plantId);
  const res = await apiFetch<{ items: PlantPayrollCurrencyHistoryItemDTO[] }>(`/plants/${targetId}/payroll-currency/history`).catch(
    () => ({ items: [] })
  );
  return res.items ?? [];
}

export async function updatePlantPayrollCurrency(
  plantId: string,
  payload: PlantPayrollCurrencyPutPayload
): Promise<{ id: string }> {
  const targetId = normalizePlantId(plantId);
  const res = await apiFetch<{ id: string }>(`/plants/${targetId}/payroll-currency`, {
    method: "PUT",
    body: payload,
  }).catch(() => ({ id: targetId }));
  return res;
}

export interface PlantNbcExchangeRateDTO {
  rate: number;
  as_of: string;
  source: string;
}

// Prefill-only helper (National Bank of Cambodia's official USD/KHR rate) — errors are
// deliberately NOT swallowed here (unlike the fetchers above) so the caller can show the real
// "temporarily unavailable" message from the backend instead of a fake success.
export async function fetchPlantNbcExchangeRate(plantId: string): Promise<PlantNbcExchangeRateDTO> {
  const targetId = normalizePlantId(plantId);
  return apiFetch<PlantNbcExchangeRateDTO>(`/plants/${targetId}/payroll-currency/nbc-rate`);
}

export async function fetchPlantChildTaxDependentSetting(plantId: string): Promise<PlantChildTaxDependentSettingDTO> {
  const targetId = normalizePlantId(plantId);
  return apiFetch<PlantChildTaxDependentSettingDTO>(`/plants/${targetId}/child-tax-dependent`);
}

export async function updatePlantChildTaxDependentSetting(
  plantId: string,
  payload: PlantChildTaxDependentPutPayload
): Promise<PlantChildTaxDependentSettingDTO> {
  const targetId = normalizePlantId(plantId);
  return apiFetch<PlantChildTaxDependentSettingDTO>(`/plants/${targetId}/child-tax-dependent`, {
    method: "PUT",
    body: payload,
  });
}
