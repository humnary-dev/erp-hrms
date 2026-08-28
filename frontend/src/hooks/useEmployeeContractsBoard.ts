import { useMutation, useQuery } from "@tanstack/react-query";
import {
  exportEmployeeContractBoard,
  fetchEmployeeContractBoard,
  reportEmployeeContractBoard,
} from "@/lib/api/employeeContractsBoard";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  EmployeeContractBoardExportRequest,
  EmployeeContractBoardListQuery,
  EmployeeContractBoardReportRequest,
} from "@/lib/api/types";

export function useEmployeeContractBoardQuery(query: EmployeeContractBoardListQuery) {
  return useQuery({
    queryKey: workforceKeys.employeeContractBoard(query),
    queryFn: () => fetchEmployeeContractBoard(query),
  });
}

export function useExportEmployeeContractBoardMutation() {
  return useMutation({
    mutationFn: (payload: EmployeeContractBoardExportRequest) => exportEmployeeContractBoard(payload),
  });
}

export function useReportEmployeeContractBoardMutation() {
  return useMutation({
    mutationFn: (payload: EmployeeContractBoardReportRequest) => reportEmployeeContractBoard(payload),
  });
}
