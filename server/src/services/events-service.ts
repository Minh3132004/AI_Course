import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export type EventCategory = "WORKSHOP" | "TALKSHOW" | "COMPETITION" | "SOCIAL";
export type EventStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "COMPLETED";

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
    },
  },
  club: {
    select: {
      id: true,
      name: true,
      code: true,
    },
  },
  _count: {
    select: {
      registrations: true,
    },
  },
} satisfies Prisma.EventInclude;

export type EventWithRelations = Prisma.EventGetPayload<{
  include: typeof EVENT_INCLUDE;
}>;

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
}

export interface ListEventsFilter {
  club?: string;
  clubId?: string;
  category?: EventCategory;
  status?: EventStatus;
}

async function ensureClubExists(clubId: string): Promise<void> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true },
  });
  if (!club) {
    throw new EventServiceError(400, "Selected club does not exist");
  }
}

export async function listEvents(
  filter: ListEventsFilter = {},
): Promise<EventWithRelations[]> {
  const club = filter.club?.trim();
  const clubId = filter.clubId?.trim();
  return prisma.event.findMany({
    where: {
      ...(club ? { clubName: { contains: club } } : {}),
      ...(clubId ? { clubId } : {}),
      ...(filter.category ? { category: filter.category } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    },
    include: EVENT_INCLUDE,
    orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
  });
}

export async function getEventById(id: string): Promise<EventWithRelations | null> {
  return prisma.event.findUnique({
    where: { id },
    include: EVENT_INCLUDE,
  });
}

export async function createEvent(
  input: CreateEventInput,
  organizerId: string,
): Promise<EventWithRelations> {
  if (input.clubId) {
    await ensureClubExists(input.clubId);
  }

  return prisma.event.create({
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
    },
    include: EVENT_INCLUDE,
  });
}

export async function updateEvent(
  id: string,
  input: UpdateEventInput,
  actorId: string,
): Promise<EventWithRelations | null> {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return null;

  if (existing.organizerId !== actorId) {
    throw new EventServiceError(403, "Only the event organizer can modify this event");
  }

  if (input.clubId) {
    await ensureClubExists(input.clubId);
  }

  return prisma.event.update({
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
    },
    include: EVENT_INCLUDE,
  });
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
