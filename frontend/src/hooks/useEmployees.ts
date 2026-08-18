import { useQuery } from "@tanstack/react-query";
import { fetchEmployeeCount, fetchEmployees, fetchNationalities } from "@/lib/api/employees";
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

export function useNationalitiesQuery() {
  return useQuery({
    queryKey: ["nationalities"],
    queryFn: fetchNationalities,
    staleTime: 10 * 60 * 1000,
  });
}
