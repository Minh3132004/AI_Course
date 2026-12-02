import type { Event } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export type EventCategory = "WORKSHOP" | "TALKSHOW" | "COMPETITION" | "SOCIAL";
export type EventStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "COMPLETED";

export interface CreateEventInput {
  clubName: string;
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
  category?: EventCategory;
  status?: EventStatus;
}

export async function listEvents(filter: ListEventsFilter = {}): Promise<Event[]> {
  const club = filter.club?.trim();
  return prisma.event.findMany({
    where: {
      ...(club ? { clubName: { contains: club } } : {}),
      ...(filter.category ? { category: filter.category } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    },
    orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
  });
}

export async function getEventById(id: string): Promise<Event | null> {
  return prisma.event.findUnique({ where: { id } });
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  return prisma.event.create({
    data: {
      clubName: input.clubName.trim(),
      title: input.title.trim(),
      category: input.category,
      location: input.location.trim(),
      startsAt: input.startsAt,
      capacity: input.capacity,
      status: input.status ?? "PUBLISHED",
      description: input.description?.trim() ?? "",
    },
  });
}

export async function updateEvent(
  id: string,
  input: UpdateEventInput,
): Promise<Event | null> {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return null;

  return prisma.event.update({
    where: { id },
    data: {
      ...(input.clubName !== undefined ? { clubName: input.clubName.trim() } : {}),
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
  });
}

export async function deleteEvent(id: string): Promise<boolean> {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return false;
  await prisma.event.delete({ where: { id } });
  return true;
}

