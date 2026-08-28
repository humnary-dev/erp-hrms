import { useMutation, useQuery } from "@tanstack/react-query";
import { exportTransfers, fetchTransfers, reportTransfers } from "@/lib/api/transfers";
import { workforceKeys } from "@/lib/api/queryKeys";
import { TransferExportRequest, TransferListQuery, TransferReportRequest } from "@/lib/api/types";

export function useTransfersQuery(query: TransferListQuery) {
  return useQuery({
    queryKey: workforceKeys.transfers(query),
    queryFn: () => fetchTransfers(query),
  });
}

export function useExportTransfersMutation() {
  return useMutation({
    mutationFn: (payload: TransferExportRequest) => exportTransfers(payload),
  });
}

export function useReportTransfersMutation() {
  return useMutation({
    mutationFn: (payload: TransferReportRequest) => reportTransfers(payload),
  });
}
