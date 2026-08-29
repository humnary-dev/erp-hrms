import { apiFetch } from "./client";
import {
  NotificationListResponse,
  NotificationRulesResponse,
  SaveNotificationRulesRequest,
} from "./types";

export async function fetchNotifications(params?: {
  page?: number;
  page_size?: number;
  unread_only?: boolean;
}): Promise<NotificationListResponse> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.page) query.page = params.page;
  if (params?.page_size) query.page_size = params.page_size;
  if (params?.unread_only !== undefined) query.unread_only = params.unread_only;

  const res = await apiFetch<NotificationListResponse>("/notifications", {
    query,
  });
  return res;
}

export async function markNotificationRead(id: string): Promise<boolean> {
  const res = await apiFetch<{ success: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, {
    method: "POST",
  });
  return res.success;
}

export async function markAllNotificationsRead(): Promise<number> {
  const res = await apiFetch<{ marked_count: number }>("/notifications/mark-all-read", {
    method: "POST",
  });
  return res.marked_count;
}

export async function fetchNotificationRules(): Promise<NotificationRulesResponse> {
  const res = await apiFetch<NotificationRulesResponse>("/settings/notification-rules");
  return res;
}

export async function saveNotificationRules(payload: SaveNotificationRulesRequest): Promise<boolean> {
  const res = await apiFetch<{ success: boolean }>("/settings/notification-rules", {
    method: "PUT",
    body: payload,
  });
  return res.success;
}

export async function fetchNotificationSummary(): Promise<import("./types").NotificationSummaryResponse> {
  return apiFetch<import("./types").NotificationSummaryResponse>("/notifications/summary");
}
