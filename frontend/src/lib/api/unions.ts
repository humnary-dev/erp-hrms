import { apiFetch } from "./client";
import {
  CreateEmployeeUnionRequest,
  EmployeeUnionBoardExportRequest,
  EmployeeUnionBoardExportResponse,
  EmployeeUnionBoardListItemDTO,
  EmployeeUnionBoardListQuery,
  EmployeeUnionBoardReportRequest,
  EmployeeUnionBoardReportResponse,
  EmployeeUnionMembershipDTO,
  PaginatedDTO,
  PatchEmployeeUnionRequest,
  UnionMasterDTO,
} from "./types";

export async function fetchUnionMasterList() {
  const res = await apiFetch<{ data: UnionMasterDTO[] }>("/unions");
  return res.data ?? [];
}

export async function fetchEmployeeUnionMemberships(employeeId: string) {
  const res = await apiFetch<{ data: EmployeeUnionMembershipDTO[] }>(`/employees/${employeeId}/unions`);
  return res.data ?? [];
}

export async function createEmployeeUnionMembership(employeeId: string, payload: CreateEmployeeUnionRequest) {
  return apiFetch<{ id: string }>(`/employees/${employeeId}/unions`, {
    method: "POST",
    body: payload,
  });
}

export async function patchEmployeeUnionMembership(
  employeeId: string,
  membershipId: string,
  payload: PatchEmployeeUnionRequest
) {
  return apiFetch<{ id: string }>(`/employees/${employeeId}/unions/${membershipId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function fetchEmployeeUnionBoard(query: EmployeeUnionBoardListQuery = {}) {
  const result = await apiFetch<PaginatedDTO<EmployeeUnionBoardListItemDTO>>("/employee-unions", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}

export async function exportEmployeeUnionBoard(payload: EmployeeUnionBoardExportRequest) {
  return apiFetch<EmployeeUnionBoardExportResponse>("/employee-unions/export", {
    method: "POST",
    body: payload,
  });
}

export async function reportEmployeeUnionBoard(payload: EmployeeUnionBoardReportRequest) {
  return apiFetch<EmployeeUnionBoardReportResponse>("/employee-unions/report", {
    method: "POST",
    body: payload,
  });
}
