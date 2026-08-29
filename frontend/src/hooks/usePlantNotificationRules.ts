import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchPlantNotificationRules,
  savePlantNotificationRules,
} from "@/lib/api/plantNotificationRules";
import { SavePlantNotificationRulesRequest } from "@/lib/api/types";
import { workforceKeys } from "@/lib/api/queryKeys";

export function usePlantNotificationRulesQuery(plantId: string, enabled = true) {
  return useQuery({
    queryKey: workforceKeys.plantNotificationRules(plantId),
    queryFn: () => fetchPlantNotificationRules(plantId),
    enabled: !!plantId && enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSavePlantNotificationRulesMutation(plantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SavePlantNotificationRulesRequest) =>
      savePlantNotificationRules(plantId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: workforceKeys.plantNotificationRules(plantId),
      });
      queryClient.invalidateQueries({ queryKey: workforceKeys.notificationSummary() });
    },
  });
}
