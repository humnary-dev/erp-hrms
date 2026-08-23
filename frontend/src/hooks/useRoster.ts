import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchRosterGrid,
  fetchShiftTypes,
  fetchRosterConflicts,
  createRosterEntry,
  updateRosterEntry,
  deleteRosterEntry,
  bulkAssignRoster,
  publishRoster,
  fetchOTRequests,
  authorizeOT,
  rejectOT,
  fetchSwaps,
  createSwap,
  acceptSwap,
  approveSwap,
  rejectSwap,
  fetchHolidays,
} from "@/lib/api/roster";
import type {
  RosterGridQueryParams,
  RosterEntryCreateReq,
  RosterEntryPutReq,
  RosterBulkAssignReq,
  RosterPublishReq,
} from "@/lib/api/types";

export const rosterKeys = {
  all: ["roster"] as const,
  grid: (params: RosterGridQueryParams) => ["roster", "grid", params] as const,
  shiftTypes: () => ["roster", "shift-types"] as const,
  conflicts: (params: { department_id?: string; plant_id?: string; date_from: string; date_to: string }) =>
    ["roster", "conflicts", params] as const,
  otRequests: (params?: { status?: string; plant_id?: string; date_from?: string; date_to?: string }) =>
    ["roster", "ot-requests", params] as const,
  swaps: (status?: string) => ["roster", "swaps", status] as const,
  holidays: (date_from?: string, date_to?: string) => ["roster", "holidays", { date_from, date_to }] as const,
};

export function useShiftTypes() {
  return useQuery({
    queryKey: rosterKeys.shiftTypes(),
    queryFn: fetchShiftTypes,
    staleTime: 5 * 60 * 1000,
  });
}

export function useRosterGrid(params: RosterGridQueryParams) {
  return useQuery({
    queryKey: rosterKeys.grid(params),
    queryFn: () => fetchRosterGrid(params),
    enabled: Boolean(params.date_from && params.date_to),
  });
}

export function useRosterConflicts(params: {
  department_id?: string;
  plant_id?: string;
  date_from: string;
  date_to: string;
}) {
  return useQuery({
    queryKey: rosterKeys.conflicts(params),
    queryFn: () => fetchRosterConflicts(params),
    enabled: Boolean(params.date_from && params.date_to),
  });
}

export function useCreateRosterEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (req: RosterEntryCreateReq) => createRosterEntry(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useUpdateRosterEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (req: RosterEntryPutReq) => updateRosterEntry(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useDeleteRosterEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteRosterEntry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useBulkAssignRoster() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (req: RosterBulkAssignReq) => bulkAssignRoster(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function usePublishRoster() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (req: RosterPublishReq) => publishRoster(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useOTRequests(params?: { status?: string; plant_id?: string; date_from?: string; date_to?: string }) {
  return useQuery({
    queryKey: rosterKeys.otRequests(params),
    queryFn: () => fetchOTRequests(params),
  });
}

export function useAuthorizeOT() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, req }: { id: string; req?: { ot_hours?: number; reason?: string } }) => authorizeOT(id, req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useRejectOT() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => rejectOT(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useSwaps(status?: string) {
  return useQuery({
    queryKey: rosterKeys.swaps(status),
    queryFn: () => fetchSwaps(status),
  });
}

export function useCreateSwap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSwap,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useAcceptSwap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => acceptSwap(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useApproveSwap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => approveSwap(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useRejectSwap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => rejectSwap(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });
}

export function useHolidays(date_from?: string, date_to?: string) {
  return useQuery({
    queryKey: rosterKeys.holidays(date_from, date_to),
    queryFn: () => fetchHolidays(date_from, date_to),
  });
}
