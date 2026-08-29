import { ProfileSettingDTO } from "@/lib/api/types";

/** Mirrors backend/internal/logic/workforce/profilevalidation.go's lastDayOfMonth/addMonthsClamped. */
function lastDayOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

function addMonthsClamped(date: Date, months: number): Date {
  const day = date.getDate();
  const total = date.getMonth() + months;
  const targetYear = date.getFullYear() + Math.floor(total / 12);
  const targetMonth = ((total % 12) + 12) % 12;
  const lastDay = lastDayOfMonth(new Date(targetYear, targetMonth, 1)).getDate();
  return new Date(targetYear, targetMonth, Math.min(day, lastDay));
}

/**
 * Mirrors DeriveContractEndDate's three contract_end_pattern rules. `dayThreshold` isn't yet
 * wired to ProfileSettingDTO.contract_end_day_threshold at call sites — defaults to 15, a common
 * mid-month split point, until callers pass the real configured value through.
 */
export function deriveContractEndDate(
  contractFrom: Date,
  durationMonths: number,
  pattern: ProfileSettingDTO["contract_end_pattern"],
  dayThreshold = 15
): Date {
  switch (pattern) {
    case "NORMAL":
      return addMonthsClamped(contractFrom, durationMonths);
    case "ROUND_DOWN_MONTH_END":
      return lastDayOfMonth(addMonthsClamped(contractFrom, durationMonths));
    case "DAY_THRESHOLD_SPLIT": {
      const effectiveMonths = contractFrom.getDate() > dayThreshold ? durationMonths + 1 : durationMonths;
      return lastDayOfMonth(addMonthsClamped(contractFrom, effectiveMonths));
    }
    default:
      return addMonthsClamped(contractFrom, durationMonths);
  }
}
