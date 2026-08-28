import { apiFetch } from "./client";
import {
  PaginatedDTO,
  TerminationExportRequest,
  TerminationExportResponse,
  TerminationListItemDTO,
  TerminationListQuery,
  TerminationReportRequest,
  TerminationReportResponse,
} from "./types";

export async function fetchTerminations(query: TerminationListQuery = {}) {
  const result = await apiFetch<PaginatedDTO<TerminationListItemDTO>>("/terminations", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}

export async function exportTerminations(payload: TerminationExportRequest) {
  return apiFetch<TerminationExportResponse>("/terminations/export", {
    method: "POST",
    body: payload,
  });
}

export async function reportTerminations(payload: TerminationReportRequest) {
  return apiFetch<TerminationReportResponse>("/terminations/report", {
    method: "POST",
    body: payload,
  });
}
