import { useQuery } from "@tanstack/react-query";
import { fetchEmployeeFamilyBoard } from "@/lib/api/employeeFamilyBoard";
import { workforceKeys } from "@/lib/api/queryKeys";
import { EmployeeFamilyBoardListQuery } from "@/lib/api/types";

export function useEmployeeFamilyBoardQuery(query: EmployeeFamilyBoardListQuery) {
  return useQuery({
    queryKey: workforceKeys.employeeFamilyBoard(query),
    queryFn: () => fetchEmployeeFamilyBoard(query),
  });
}
