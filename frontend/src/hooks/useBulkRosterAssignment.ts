import { useMutation, useQueryClient } from "@tanstack/react-query";
import { bulkAssignRoster, fetchRosterConflicts } from "@/lib/api/roster";
import { rosterKeys } from "./useRoster";
import type { RosterBulkAssignReq, RosterConflictDTO } from "@/lib/api/types";

export function useBulkRosterAssignment() {
  const queryClient = useQueryClient();

  const bulkAssignMutation = useMutation({
    mutationFn: (req: RosterBulkAssignReq) => bulkAssignRoster(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
  });

  const preflightCbaCheckMutation = useMutation({
    mutationFn: async (params: {
      department_id?: string;
      plant_id?: string;
      date_from: string;
      date_to: string;
    }): Promise<RosterConflictDTO[]> => {
      return fetchRosterConflicts(params);
    },
  });

  return {
    bulkAssign: bulkAssignMutation.mutateAsync,
    isAssigning: bulkAssignMutation.isPending,
    preflightCheck: preflightCbaCheckMutation.mutateAsync,
    isChecking: preflightCbaCheckMutation.isPending,
  };
}
