import { useMutation, useQuery } from "@tanstack/react-query";
import {
  exportPositionCompensationBoard,
  fetchPositionCompensationBoard,
  reportPositionCompensationBoard,
} from "@/lib/api/positionCompensationBoard";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  PositionCompensationBoardExportRequest,
  PositionCompensationBoardListQuery,
  PositionCompensationBoardReportRequest,
} from "@/lib/api/types";

export function usePositionCompensationBoardQuery(query: PositionCompensationBoardListQuery) {
  return useQuery({
    queryKey: workforceKeys.positionCompensationBoard(query),
    queryFn: () => fetchPositionCompensationBoard(query),
  });
}

export function useExportPositionCompensationBoardMutation() {
  return useMutation({
    mutationFn: (payload: PositionCompensationBoardExportRequest) => exportPositionCompensationBoard(payload),
  });
}

export function useReportPositionCompensationBoardMutation() {
  return useMutation({
    mutationFn: (payload: PositionCompensationBoardReportRequest) => reportPositionCompensationBoard(payload),
  });
}
