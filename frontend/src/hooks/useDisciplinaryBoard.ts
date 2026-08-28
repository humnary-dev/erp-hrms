import { useMutation, useQuery } from "@tanstack/react-query";
import {
  exportDisciplinaryBoard,
  fetchDisciplinaryBoard,
  reportDisciplinaryBoard,
} from "@/lib/api/disciplinaryBoard";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  DisciplinaryBoardExportRequest,
  DisciplinaryBoardListQuery,
  DisciplinaryBoardReportRequest,
} from "@/lib/api/types";

export function useDisciplinaryBoardQuery(query: DisciplinaryBoardListQuery) {
  return useQuery({
    queryKey: workforceKeys.disciplinaryBoard(query),
    queryFn: () => fetchDisciplinaryBoard(query),
  });
}

export function useExportDisciplinaryBoardMutation() {
  return useMutation({
    mutationFn: (payload: DisciplinaryBoardExportRequest) => exportDisciplinaryBoard(payload),
  });
}

export function useReportDisciplinaryBoardMutation() {
  return useMutation({
    mutationFn: (payload: DisciplinaryBoardReportRequest) => reportDisciplinaryBoard(payload),
  });
}
