import { apiFetch } from "./client";
import type {
  ShiftTypeItemDTO,
  ShiftTypeCreateReq,
  RosterGridResponse,
  RosterGridQueryParams,
  RosterEntryCreateReq,
  RosterEntryPutReq,
  RosterBulkAssignReq,
  RosterPublishReq,
  RosterConflictDTO,
  RosterConflictsResponse,
  OTRequestItemDTO,
  SwapItemDTO,
  HolidayItemDTO,
} from "./types";

const ROSTER_BASE_URL = "/api/v1/roster";

// --- Shift Types ---
export async function fetchShiftTypes(): Promise<ShiftTypeItemDTO[]> {
  const res = await apiFetch<{ data: ShiftTypeItemDTO[] }>("/shift-types", {
    baseUrl: ROSTER_BASE_URL,
  });
  return res?.data ?? [];
}

export async function createShiftType(req: ShiftTypeCreateReq): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/shift-types", {
    method: "POST",
    body: req,
    baseUrl: ROSTER_BASE_URL,
  });
}

// --- Roster Grid ---
export async function fetchRosterGrid(params: RosterGridQueryParams): Promise<RosterGridResponse> {
  return apiFetch<RosterGridResponse>("/roster", {
    query: {
      department_id: params.department_id,
      plant_id: params.plant_id,
      date_from: params.date_from,
      date_to: params.date_to,
      shift_type: params.shift_type,
      status: params.status,
      employee_id: params.employee_id,
      page: params.page,
      page_size: params.page_size,
    },
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function createRosterEntry(req: RosterEntryCreateReq): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/roster/entries", {
    method: "POST",
    body: req,
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function updateRosterEntry(req: RosterEntryPutReq): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/roster/entries/${encodeURIComponent(req.id)}`, {
    method: "PUT",
    body: req,
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function deleteRosterEntry(id: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/roster/entries/${encodeURIComponent(id)}`, {
    method: "DELETE",
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function bulkAssignRoster(req: RosterBulkAssignReq): Promise<{ created_count: number }> {
  return apiFetch<{ created_count: number }>("/roster/bulk-assign", {
    method: "POST",
    body: req,
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function publishRoster(req: RosterPublishReq): Promise<{ published_count: number }> {
  return apiFetch<{ published_count: number }>("/roster/publish", {
    method: "POST",
    body: req,
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function fetchRosterConflicts(params: {
  department_id?: string;
  plant_id?: string;
  date_from: string;
  date_to: string;
}): Promise<RosterConflictDTO[]> {
  const res = await apiFetch<RosterConflictsResponse>("/roster/conflicts", {
    query: {
      department_id: params.department_id,
      plant_id: params.plant_id,
      date_from: params.date_from,
      date_to: params.date_to,
    },
    baseUrl: ROSTER_BASE_URL,
  });
  return res?.conflicts ?? [];
}

// --- Overtime Authorization ---
export async function fetchOTRequests(params?: {
  status?: string;
  plant_id?: string;
  date_from?: string;
  date_to?: string;
}): Promise<OTRequestItemDTO[]> {
  const res = await apiFetch<{ data: OTRequestItemDTO[] }>("/ot/requests", {
    query: {
      status: params?.status,
      plant_id: params?.plant_id,
      date_from: params?.date_from,
      date_to: params?.date_to,
    },
    baseUrl: ROSTER_BASE_URL,
  });
  return res?.data ?? [];
}

export async function authorizeOT(id: string, req?: { ot_hours?: number; reason?: string }): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/ot/requests/${encodeURIComponent(id)}/authorize`, {
    method: "POST",
    body: req ?? {},
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function rejectOT(id: string, reason: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/ot/requests/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: { reason },
    baseUrl: ROSTER_BASE_URL,
  });
}

// --- Shift Swaps ---
export async function fetchSwaps(status?: string): Promise<SwapItemDTO[]> {
  const res = await apiFetch<{ data: SwapItemDTO[] }>("/swaps", {
    query: { status },
    baseUrl: ROSTER_BASE_URL,
  });
  return res?.data ?? [];
}

export async function createSwap(req: {
  target_id?: string;
  requester_date: string;
  target_date: string;
  requester_shift_id: string;
  target_shift_id: string;
  reason?: string;
}): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/swaps", {
    method: "POST",
    body: req,
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function acceptSwap(id: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/swaps/${encodeURIComponent(id)}/accept`, {
    method: "POST",
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function approveSwap(id: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/swaps/${encodeURIComponent(id)}/approve`, {
    method: "POST",
    baseUrl: ROSTER_BASE_URL,
  });
}

export async function rejectSwap(id: string, reason: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/swaps/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: { reason },
    baseUrl: ROSTER_BASE_URL,
  });
}

// --- Holiday Calendar ---
export async function fetchHolidays(date_from?: string, date_to?: string): Promise<HolidayItemDTO[]> {
  const res = await apiFetch<{ data: HolidayItemDTO[] }>("/holidays", {
    query: { date_from, date_to },
    baseUrl: ROSTER_BASE_URL,
  });
  return res?.data ?? [];
}
