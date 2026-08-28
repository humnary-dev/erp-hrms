import { apiFetch } from "./client";
import {
  DisciplinaryBoardExportRequest,
  DisciplinaryBoardExportResponse,
  DisciplinaryBoardListItemDTO,
  DisciplinaryBoardListQuery,
  DisciplinaryBoardReportRequest,
  DisciplinaryBoardReportResponse,
  PaginatedDTO,
} from "./types";

export async function fetchDisciplinaryBoard(query: DisciplinaryBoardListQuery = {}) {
  const result = await apiFetch<PaginatedDTO<DisciplinaryBoardListItemDTO>>("/disciplinary-board", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}

export async function exportDisciplinaryBoard(payload: DisciplinaryBoardExportRequest) {
  return apiFetch<DisciplinaryBoardExportResponse>("/disciplinary-board/export", {
    method: "POST",
    body: payload,
  });
}

export async function reportDisciplinaryBoard(payload: DisciplinaryBoardReportRequest) {
  return apiFetch<DisciplinaryBoardReportResponse>("/disciplinary-board/report", {
    method: "POST",
    body: payload,
  });
}
