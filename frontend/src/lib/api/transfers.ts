import { apiFetch } from "./client";
import {
  PaginatedDTO,
  TransferExportRequest,
  TransferExportResponse,
  TransferListItemDTO,
  TransferListQuery,
  TransferReportRequest,
  TransferReportResponse,
} from "./types";

export async function fetchTransfers(query: TransferListQuery = {}) {
  const result = await apiFetch<PaginatedDTO<TransferListItemDTO>>("/transfers", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}

export async function exportTransfers(payload: TransferExportRequest) {
  return apiFetch<TransferExportResponse>("/transfers/export", {
    method: "POST",
    body: payload,
  });
}

export async function reportTransfers(payload: TransferReportRequest) {
  return apiFetch<TransferReportResponse>("/transfers/report", {
    method: "POST",
    body: payload,
  });
}
