import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export type EventCategory = "WORKSHOP" | "TALKSHOW" | "COMPETITION" | "SOCIAL";
export type EventStatus = "DRAFT" | "PUBLISHED" | "FULL" | "CLOSED" | "COMPLETED";
export type MyRegistrationStatus = "REGISTERED" | "CHECKED_IN" | null;

const ACTIVE_REGISTRATION_STATUSES: ("REGISTERED" | "CHECKED_IN")[] = [
  "REGISTERED",
  "CHECKED_IN",
];

export class EventServiceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "EventServiceError";
    this.status = status;
  }
}

const EVENT_INCLUDE = {
  organizer: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatarUrl: true,
    },
  },
  club: {
    select: {
      id: true,
      name: true,
      code: true,
      bannerImageUrl: true,
    },
  },
  _count: {
    select: {
      registrations: {
        where: {
          status: {
            in: ACTIVE_REGISTRATION_STATUSES,
          },
        },
      },
    },
  },
} satisfies Prisma.EventInclude;

export type EventWithRelations = Prisma.EventGetPayload<{
  include: typeof EVENT_INCLUDE;
}>;

export type EventWithRegistrationInfo = EventWithRelations & {
  registeredCount: number;
  isRegistered: boolean;
  myRegistrationStatus: MyRegistrationStatus;
};

export interface CreateEventInput {
  clubName: string;
  clubId?: string | null;
  title: string;
  category: EventCategory;
  location: string;
  startsAt: Date;
  capacity: number;
  status?: EventStatus;
  description?: string;
  coverImageUrl?: string | null;
}

export interface UpdateEventInput {
  clubName?: string;
  clubId?: string | null;
  title?: string;
  category?: EventCategory;
  location?: string;
  startsAt?: Date;
  capacity?: number;
  status?: EventStatus;
  description?: string;
  coverImageUrl?: string | null;
}

export interface ListEventsFilter {
  club?: string;
  clubId?: string;
  category?: EventCategory;
  status?: EventStatus;
}

async function ensureClubOwnership(
  clubId: string,
  organizerId: string,
): Promise<void> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, ownerId: true },
  });
  if (!club) {
    throw new EventServiceError(404, "Club not found");
  }
  if (club.ownerId !== organizerId) {
    throw new EventServiceError(
      403,
      "Only the club owner can link events to this club",
    );
  }
}

function toEventWithRegistrationInfo(
  event: EventWithRelations,
  myRegistrationStatus: MyRegistrationStatus,
): EventWithRegistrationInfo {
  return {
    ...event,
    registeredCount: event._count.registrations,
    isRegistered: myRegistrationStatus !== null,
    myRegistrationStatus,
  };
}

function normalizeActiveStatus(status: string | undefined): MyRegistrationStatus {
  if (status === "REGISTERED" || status === "CHECKED_IN") {
    return status;
  }
  return null;
}

export async function listEvents(
  filter: ListEventsFilter = {},
  userId?: string,
): Promise<EventWithRegistrationInfo[]> {
  const club = filter.club?.trim();
  const clubId = filter.clubId?.trim();
  const events = await prisma.event.findMany({
    where: {
      ...(club ? { clubName: { contains: club } } : {}),
      ...(clubId ? { clubId } : {}),
      ...(filter.category ? { category: filter.category } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    },
    include: EVENT_INCLUDE,
    orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
  });

  if (!userId || events.length === 0) {
    return events.map((event) => toEventWithRegistrationInfo(event, null));
  }

  const userRegistrations = await prisma.eventRegistration.findMany({
    where: {
      userId,
      eventId: { in: events.map((event) => event.id) },
      status: { in: ACTIVE_REGISTRATION_STATUSES },
    },
    select: {
      eventId: true,
      status: true,
    },
  });

  const statusByEventId = new Map<string, MyRegistrationStatus>();
  for (const reg of userRegistrations) {
    statusByEventId.set(reg.eventId, normalizeActiveStatus(reg.status));
  }

  return events.map((event) =>
    toEventWithRegistrationInfo(event, statusByEventId.get(event.id) ?? null),
  );
}

export async function getEventById(
  id: string,
  userId?: string,
): Promise<EventWithRegistrationInfo | null> {
  const event = await prisma.event.findUnique({
    where: { id },
    include: EVENT_INCLUDE,
  });
  if (!event) return null;

  if (!userId) {
    return toEventWithRegistrationInfo(event, null);
  }

  const registration = await prisma.eventRegistration.findUnique({
    where: {
      eventId_userId: { eventId: id, userId },
    },
    select: {
      status: true,
    },
  });

  return toEventWithRegistrationInfo(
    event,
    normalizeActiveStatus(registration?.status),
  );
}

export async function createEvent(
  input: CreateEventInput,
  organizerId: string,
): Promise<EventWithRegistrationInfo> {
  if (input.clubId) {
    await ensureClubOwnership(input.clubId, organizerId);
  }

  const created = await prisma.event.create({
    data: {
      clubName: input.clubName.trim(),
      clubId: input.clubId ?? null,
      organizerId,
      title: input.title.trim(),
      category: input.category,
      location: input.location.trim(),
      startsAt: input.startsAt,
      capacity: input.capacity,
      status: input.status ?? "PUBLISHED",
      description: input.description?.trim() ?? "",
      coverImageUrl: input.coverImageUrl ?? null,
    },
    include: EVENT_INCLUDE,
  });

  return toEventWithRegistrationInfo(created, null);
}

export async function updateEvent(
  id: string,
  input: UpdateEventInput,
  actorId: string,
): Promise<EventWithRegistrationInfo | null> {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return null;

  if (existing.organizerId !== actorId) {
    throw new EventServiceError(403, "Only the event organizer can modify this event");
  }

  if (input.clubId) {
    await ensureClubOwnership(input.clubId, actorId);
  }

  const updated = await prisma.event.update({
    where: { id },
    data: {
      ...(input.clubName !== undefined ? { clubName: input.clubName.trim() } : {}),
      ...(input.clubId !== undefined ? { clubId: input.clubId } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.location !== undefined ? { location: input.location.trim() } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.description !== undefined
        ? { description: input.description.trim() }
        : {}),
      ...(input.coverImageUrl !== undefined
        ? { coverImageUrl: input.coverImageUrl }
        : {}),
    },
    include: EVENT_INCLUDE,
  });

  const registration = await prisma.eventRegistration.findUnique({
    where: {
      eventId_userId: { eventId: id, userId: actorId },
    },
    select: {
      status: true,
    },
  });

  return toEventWithRegistrationInfo(
    updated,
    normalizeActiveStatus(registration?.status),
  );
}

export async function deleteEvent(id: string, actorId: string): Promise<boolean> {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return false;

  if (existing.organizerId !== actorId) {
    throw new EventServiceError(403, "Only the event organizer can modify this event");
  }

  await prisma.event.delete({ where: { id } });
  return true;
}
