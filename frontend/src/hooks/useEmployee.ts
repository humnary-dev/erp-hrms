import { useQuery } from "@tanstack/react-query";
import { fetchEmployee } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";

export function useEmployeeQuery(id: string | null) {
  return useQuery({
    queryKey: workforceKeys.employeeDetail(id ?? ""),
    queryFn: () => fetchEmployee(id as string),
    enabled: id !== null,
    staleTime: 30 * 1000,
  });
}
