import { apiFetch } from "./client";
import {
  EmployeeContractBoardExportRequest,
  EmployeeContractBoardExportResponse,
  EmployeeContractBoardListItemDTO,
  EmployeeContractBoardListQuery,
  EmployeeContractBoardReportRequest,
  EmployeeContractBoardReportResponse,
  PaginatedDTO,
} from "./types";

export async function fetchEmployeeContractBoard(query: EmployeeContractBoardListQuery = {}) {
  const result = await apiFetch<PaginatedDTO<EmployeeContractBoardListItemDTO>>("/employee-contracts", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}

export async function exportEmployeeContractBoard(payload: EmployeeContractBoardExportRequest) {
  return apiFetch<EmployeeContractBoardExportResponse>("/employee-contracts/export", {
    method: "POST",
    body: payload,
  });
}

export async function reportEmployeeContractBoard(payload: EmployeeContractBoardReportRequest) {
  return apiFetch<EmployeeContractBoardReportResponse>("/employee-contracts/report", {
    method: "POST",
    body: payload,
  });
}
