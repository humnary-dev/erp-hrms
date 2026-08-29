import { apiFetch } from "./client";
import {
  EmployeeFamilyBoardListItemDTO,
  EmployeeFamilyBoardListQuery,
  PaginatedDTO,
} from "./types";

export async function fetchEmployeeFamilyBoard(query: EmployeeFamilyBoardListQuery = {}) {
  const result = await apiFetch<PaginatedDTO<EmployeeFamilyBoardListItemDTO>>("/employee-family", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}
