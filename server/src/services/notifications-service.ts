import type { Notification } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { ServiceError } from "./registrations-service.js";

const ACTIVE_REGISTRATION_STATUSES = ["REGISTERED", "CHECKED_IN"] as const;
const MAX_NOTIFICATIONS_LIMIT = 50;

export interface CreateNotificationInput {
  userId: string;
  type?: string;
  title: string;
  message: string;
  link?: string | null;
}

export interface UserNotificationsResult {
  notifications: Notification[];
  unreadCount: number;
}

export interface MarkAllReadResult {
  updatedCount: number;
}

export interface BroadcastInput {
  title: string;
  message: string;
}

export interface BroadcastResult {
  sentCount: number;
}

export async function createNotification(
  input: CreateNotificationInput,
): Promise<Notification> {
  const normalizedType = input.type?.trim() || "INFO";
  const normalizedLink = input.link?.trim() || null;

  return prisma.notification.create({
    data: {
      userId: input.userId,
      type: normalizedType,
      title: input.title.trim(),
      message: input.message.trim(),
      link: normalizedLink,
    },
  });
}

export async function listUserNotifications(
  userId: string,
): Promise<UserNotificationsResult> {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: MAX_NOTIFICATIONS_LIMIT,
    }),
    prisma.notification.count({
      where: { userId, read: false },
    }),
  ]);

  return { notifications, unreadCount };
}

export async function markNotificationRead(
  notificationId: string,
  userId: string,
): Promise<Notification> {
  const existing = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!existing || existing.userId !== userId) {
    throw new ServiceError(404, "Notification not found");
  }

  if (existing.read) {
    return existing;
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { read: true },
  });
}

export async function markAllNotificationsRead(
  userId: string,
): Promise<MarkAllReadResult> {
  const result = await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });

  return { updatedCount: result.count };
}

export async function broadcastToEventAttendees(
  eventId: string,
  organizerId: string,
  input: BroadcastInput,
): Promise<BroadcastResult> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, title: true, organizerId: true },
  });

  if (!event) {
    throw new ServiceError(404, "Event not found");
  }

  if (event.organizerId !== organizerId) {
    throw new ServiceError(403, "Only the event organizer can broadcast to attendees");
  }

  const registrations = await prisma.eventRegistration.findMany({
    where: {
      eventId,
      status: { in: [...ACTIVE_REGISTRATION_STATUSES] },
    },
    select: { userId: true },
  });

  const attendeeIds = Array.from(new Set(registrations.map((reg) => reg.userId)));
  if (attendeeIds.length === 0) {
    return { sentCount: 0 };
  }

  const title = input.title.trim();
  const message = input.message.trim();
  const link = `/events/${event.id}`;

  const created = await prisma.notification.createMany({
    data: attendeeIds.map((userId) => ({
      userId,
      type: "BROADCAST",
      title,
      message,
      link,
    })),
  });

  return { sentCount: created.count };
}
