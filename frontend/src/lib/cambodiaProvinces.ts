/** Cambodia provinces/capitals — matches MPTC administrative divisions (25 entries). */
export const CAMBODIA_PROVINCES = [
  "Phnom Penh",
  "Kandal",
  "Kampong Cham",
  "Kampong Chhnang",
  "Kampong Speu",
  "Kampong Thom",
  "Kampot",
  "Kep",
  "Koh Kong",
  "Kratie",
  "Mondulkiri",
  "Oddar Meanchey",
  "Pailin",
  "Preah Vihear",
  "Preah Sihanouk",
  "Prey Veng",
  "Pursat",
  "Ratanakiri",
  "Siem Reap",
  "Stung Treng",
  "Svay Rieng",
  "Takeo",
  "Tbong Khmum",
  "Banteay Meanchey",
  "Battambang",
] as const;

export type CambodiaProvince = (typeof CAMBODIA_PROVINCES)[number];

/**
 * Representative province-level postal codes per Prakas No. 77 (6-digit, PP0000 format).
 * One code per province — not commune-level precision.
 */
export const PROVINCE_POSTAL_CODES: Record<CambodiaProvince, string> = {
  "Banteay Meanchey": "010000",
  Battambang: "020000",
  "Kampong Cham": "030000",
  "Kampong Chhnang": "040000",
  "Kampong Speu": "050000",
  "Kampong Thom": "060000",
  Kampot: "070000",
  Kandal: "080000",
  "Koh Kong": "090000",
  Kratie: "100000",
  Mondulkiri: "110000",
  "Phnom Penh": "120000",
  "Preah Vihear": "130000",
  "Prey Veng": "140000",
  Pursat: "150000",
  Ratanakiri: "160000",
  "Siem Reap": "170000",
  "Preah Sihanouk": "180000",
  "Stung Treng": "190000",
  "Svay Rieng": "200000",
  Takeo: "210000",
  "Oddar Meanchey": "220000",
  Kep: "230000",
  Pailin: "240000",
  "Tbong Khmum": "250000",
};

export function autoDetectProvince(addressText: string): string | null {
  if (!addressText) return null;
  const lower = addressText.toLowerCase();
  for (const prov of CAMBODIA_PROVINCES) {
    if (lower.includes(prov.toLowerCase())) {
      return prov;
    }
  }
  return null;
}

export function getProvincePostalCode(province: string): string {
  return PROVINCE_POSTAL_CODES[province as CambodiaProvince] ?? "";
}
