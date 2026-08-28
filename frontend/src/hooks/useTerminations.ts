import { useMutation, useQuery } from "@tanstack/react-query";
import { exportTerminations, fetchTerminations, reportTerminations } from "@/lib/api/terminations";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  TerminationExportRequest,
  TerminationListQuery,
  TerminationReportRequest,
} from "@/lib/api/types";

export function useTerminationsQuery(query: TerminationListQuery) {
  return useQuery({
    queryKey: workforceKeys.terminations(query),
    queryFn: () => fetchTerminations(query),
  });
}

export function useExportTerminationsMutation() {
  return useMutation({
    mutationFn: (payload: TerminationExportRequest) => exportTerminations(payload),
  });
}

export function useReportTerminationsMutation() {
  return useMutation({
    mutationFn: (payload: TerminationReportRequest) => reportTerminations(payload),
  });
}
