import { EmployeeCodeConfigDTO } from "@/lib/api/types";

/**
 * Mirrors backend/internal/logic/workforce/empcode.go's formatCode. GET /settings/employee-code-config
 * is real now (Phase 4 landed) and returns number_digit_length/separator/static_prefix directly —
 * confirmed live against the backend (`{"scheme":"PREFIX_GLOBAL_NUMBER","static_prefix":"EMP",
 * "number_digit_length":5,"separator":"-",...}`) — so this reads the tenant's actual config instead
 * of the fixed 5-digit/"-" defaults the Phase 6 mock-era version fell back to.
 */
export function formatEmployeeCode(config: EmployeeCodeConfigDTO, lineName: string, seqNo: number): string {
  const numStr = String(seqNo).padStart(config.number_digit_length || 5, "0");
  const separator = config.separator || "-";
  switch (config.scheme) {
    case "NUMBER_ONLY":
      return numStr;
    case "PREFIX_LINE_SCOPED_NUMBER": {
      const linePrefix = lineName
        .split(/\s+/)
        .map((word) => word[0])
        .join("")
        .toUpperCase() || "LN";
      return `${linePrefix}${separator}${numStr}`;
    }
    case "PREFIX_GLOBAL_NUMBER":
    default:
      return `${config.static_prefix ?? ""}${separator}${numStr}`;
  }
}
