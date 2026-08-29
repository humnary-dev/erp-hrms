import { useMutation, useQuery } from "@tanstack/react-query";
import {
  exportEmployeeDocumentBoard,
  fetchEmployeeDocumentBoard,
  reportEmployeeDocumentBoard,
} from "@/lib/api/employeeDocumentsBoard";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  EmployeeDocumentBoardExportRequest,
  EmployeeDocumentBoardListQuery,
  EmployeeDocumentBoardReportRequest,
} from "@/lib/api/types";

export function useEmployeeDocumentBoardQuery(query: EmployeeDocumentBoardListQuery) {
  return useQuery({
    queryKey: workforceKeys.employeeDocumentBoard(query),
    queryFn: () => fetchEmployeeDocumentBoard(query),
  });
}

export function useExportEmployeeDocumentBoardMutation() {
  return useMutation({
    mutationFn: (payload: EmployeeDocumentBoardExportRequest) => exportEmployeeDocumentBoard(payload),
  });
}

export function useReportEmployeeDocumentBoardMutation() {
  return useMutation({
    mutationFn: (payload: EmployeeDocumentBoardReportRequest) => reportEmployeeDocumentBoard(payload),
  });
}
