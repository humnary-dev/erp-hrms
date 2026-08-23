import { useQuery } from "@tanstack/react-query";
import { fetchGlobalAuditLog } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";

export function useGlobalAuditLogQuery(enabled: boolean) {
  return useQuery({
    queryKey: workforceKeys.auditLog(),
    queryFn: fetchGlobalAuditLog,
    enabled,
  });
}
