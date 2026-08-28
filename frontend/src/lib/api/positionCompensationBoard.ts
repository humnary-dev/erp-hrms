import { apiFetch } from "./client";
import {
  PaginatedDTO,
  PositionCompensationBoardExportRequest,
  PositionCompensationBoardExportResponse,
  PositionCompensationBoardListItemDTO,
  PositionCompensationBoardListQuery,
  PositionCompensationBoardReportRequest,
  PositionCompensationBoardReportResponse,
} from "./types";

export async function fetchPositionCompensationBoard(query: PositionCompensationBoardListQuery = {}) {
  const result = await apiFetch<PaginatedDTO<PositionCompensationBoardListItemDTO>>("/position-compensation", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}

export async function exportPositionCompensationBoard(payload: PositionCompensationBoardExportRequest) {
  return apiFetch<PositionCompensationBoardExportResponse>("/position-compensation/export", {
    method: "POST",
    body: payload,
  });
}

export async function reportPositionCompensationBoard(payload: PositionCompensationBoardReportRequest) {
  return apiFetch<PositionCompensationBoardReportResponse>("/position-compensation/report", {
    method: "POST",
    body: payload,
  });
}
