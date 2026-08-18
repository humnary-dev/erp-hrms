import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchUserTableSetting, saveUserTableSetting, resetUserTableSetting } from "@/lib/api/userSettings";
import { SaveUserTableSettingRequest } from "@/lib/api/types";
import { workforceKeys } from "@/lib/api/queryKeys";

export function useUserTableSettingQuery(tableKey: string) {
  return useQuery({
    queryKey: workforceKeys.userTableSetting(tableKey),
    queryFn: () => fetchUserTableSetting(tableKey),
    staleTime: 5 * 60 * 1000,
  });
}

export function useSaveUserTableSettingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SaveUserTableSettingRequest) => saveUserTableSetting(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(workforceKeys.userTableSetting(data.table_key), data);
    },
  });
}

export function useResetUserTableSettingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tableKey: string) => resetUserTableSetting(tableKey),
    onSuccess: (_, tableKey) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.userTableSetting(tableKey) });
    },
  });
}
