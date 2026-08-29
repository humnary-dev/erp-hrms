import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  fetchNotificationRules,
  saveNotificationRules,
  fetchNotificationSummary,
} from "@/lib/api/notifications";
import { SaveNotificationRulesRequest } from "@/lib/api/types";
import { workforceKeys } from "@/lib/api/queryKeys";

export function useNotificationsQuery(params?: {
  page?: number;
  page_size?: number;
  unread_only?: boolean;
}) {
  return useQuery({
    queryKey: workforceKeys.notifications(params),
    queryFn: () => fetchNotifications(params),
    refetchInterval: 15000, // 15s polling for open tab in-app updates
    staleTime: 10000,
  });
}

export function useUnreadNotificationsQuery() {
  return useQuery({
    queryKey: workforceKeys.notifications({ unread_only: false, page: 1, page_size: 20 }),
    queryFn: () => fetchNotifications({ unread_only: false, page: 1, page_size: 20 }),
    refetchInterval: 15000, // poll unread count
    staleTime: 10000,
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function useNotificationRulesQuery() {
  return useQuery({
    queryKey: workforceKeys.notificationRules(),
    queryFn: () => fetchNotificationRules(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useSaveNotificationRulesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SaveNotificationRulesRequest) => saveNotificationRules(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.notificationRules() });
    },
  });
}

export function useNotificationSummaryQuery() {
  return useQuery({
    queryKey: workforceKeys.notificationSummary(),
    queryFn: () => fetchNotificationSummary(),
    refetchInterval: 60000,
    staleTime: 30000,
  });
}
