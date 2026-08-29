import { useQuery } from "@tanstack/react-query";
import { fetchEmployeeCodePreview, fetchEmployeeCount, fetchEmployees, fetchNationalities } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";
import { EmployeeListQuery } from "@/lib/api/types";

export function useEmployeesQuery(query: EmployeeListQuery, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: workforceKeys.employeeList(query),
    queryFn: () => fetchEmployees(query),
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000,
    ...options,
  });
}

export function useEmployeeCountQuery(query: Pick<EmployeeListQuery, "employee_status" | "search">) {
  return useQuery({
    queryKey: workforceKeys.employeeCount(query),
    queryFn: () => fetchEmployeeCount(query),
    staleTime: 30 * 1000,
  });
}

/** Preview only — not reserved, see fetchEmployeeCodePreview's doc comment. `enabled` should track
 *  the Add Employee wizard being open, so this doesn't fetch (and isn't cached stale) otherwise. */
export function useEmployeeCodePreviewQuery(lineId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...workforceKeys.all, "settings", "employee-code-preview", lineId] as const,
    queryFn: () => fetchEmployeeCodePreview(lineId || undefined),
    staleTime: 0,
    enabled,
  });
}

export function useNationalitiesQuery() {
  return useQuery({
    queryKey: ["nationalities"],
    queryFn: fetchNationalities,
    staleTime: 10 * 60 * 1000,
  });
}
