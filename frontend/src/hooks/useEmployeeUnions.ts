import { useMutation, useQuery } from "@tanstack/react-query";
import {
  exportEmployeeUnionBoard,
  fetchEmployeeUnionBoard,
  fetchUnionMasterList,
  reportEmployeeUnionBoard,
} from "@/lib/api/unions";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  EmployeeUnionBoardExportRequest,
  EmployeeUnionBoardListQuery,
  EmployeeUnionBoardReportRequest,
} from "@/lib/api/types";

export function useUnionMasterListQuery() {
  return useQuery({
    queryKey: workforceKeys.unionMaster(),
    queryFn: fetchUnionMasterList,
    staleTime: 5 * 60 * 1000,
  });
}

export function useEmployeeUnionBoardQuery(query: EmployeeUnionBoardListQuery) {
  return useQuery({
    queryKey: workforceKeys.employeeUnionBoard(query),
    queryFn: () => fetchEmployeeUnionBoard(query),
  });
}

export function useExportEmployeeUnionBoardMutation() {
  return useMutation({
    mutationFn: (payload: EmployeeUnionBoardExportRequest) => exportEmployeeUnionBoard(payload),
  });
}

export function useReportEmployeeUnionBoardMutation() {
  return useMutation({
    mutationFn: (payload: EmployeeUnionBoardReportRequest) => reportEmployeeUnionBoard(payload),
  });
}
