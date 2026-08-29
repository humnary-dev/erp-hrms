import { apiFetch } from "./client";
import {
  EmployeeDocumentBoardExportRequest,
  EmployeeDocumentBoardExportResponse,
  EmployeeDocumentBoardListItemDTO,
  EmployeeDocumentBoardListQuery,
  EmployeeDocumentBoardReportRequest,
  EmployeeDocumentBoardReportResponse,
  PaginatedDTO,
} from "./types";

export async function fetchEmployeeDocumentBoard(query: EmployeeDocumentBoardListQuery = {}) {
  const result = await apiFetch<PaginatedDTO<EmployeeDocumentBoardListItemDTO>>("/employee-documents", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}

export async function exportEmployeeDocumentBoard(payload: EmployeeDocumentBoardExportRequest) {
  return apiFetch<EmployeeDocumentBoardExportResponse>("/employee-documents/export", {
    method: "POST",
    body: payload,
  });
}

export async function reportEmployeeDocumentBoard(payload: EmployeeDocumentBoardReportRequest) {
  return apiFetch<EmployeeDocumentBoardReportResponse>("/employee-documents/report", {
    method: "POST",
    body: payload,
  });
}
