import type { NotificationItem } from "../types/community";
import { apiFetch } from "./http";

type NotificationsResponse =
  | NotificationItem[]
  | { notifications: NotificationItem[]; unreadCount?: number };

export interface NotificationsListResult {
  notifications: NotificationItem[];
  unreadCount: number;
}

export async function fetchNotifications(): Promise<NotificationsListResult> {
  const data = await apiFetch<NotificationsResponse>("/api/notifications");
  if (Array.isArray(data)) {
    return {
      notifications: data,
      unreadCount: data.filter((item) => !item.read).length,
    };
  }
  const list = data.notifications ?? [];
  const unreadCount =
    typeof data.unreadCount === "number"
      ? data.unreadCount
      : list.filter((item) => !item.read).length;
  return {
    notifications: list,
    unreadCount,
  };
}

export async function markNotificationRead(notificationId: string): Promise<NotificationItem> {
  const data = await apiFetch<NotificationItem | { notification: NotificationItem }>(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: "PATCH",
    },
  );
  return "notification" in data ? data.notification : data;
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiFetch<unknown>("/api/notifications/read-all", {
    method: "PATCH",
  });
}
