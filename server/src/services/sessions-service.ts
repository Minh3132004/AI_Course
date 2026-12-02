import type { StudySession } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export type SessionStatus = "OPEN" | "FULL" | "COMPLETED";

export interface CreateSessionInput {
  courseCode: string;
  topic: string;
  hostName: string;
  location: string;
  startsAt: Date;
  maxSeats: number;
  status?: SessionStatus;
  notes?: string;
}

export interface UpdateSessionInput {
  courseCode?: string;
  topic?: string;
  hostName?: string;
  location?: string;
  startsAt?: Date;
  maxSeats?: number;
  status?: SessionStatus;
  notes?: string;
}

export interface ListSessionsFilter {
  course?: string;
  status?: SessionStatus;
}

export async function listSessions(
  filter: ListSessionsFilter = {},
): Promise<StudySession[]> {
  const course = filter.course?.trim().toUpperCase();
  return prisma.studySession.findMany({
    where: {
      ...(course ? { courseCode: { contains: course } } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    },
    orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
  });
}

export async function getSessionById(id: string): Promise<StudySession | null> {
  return prisma.studySession.findUnique({ where: { id } });
}

export async function createSession(
  input: CreateSessionInput,
): Promise<StudySession> {
  return prisma.studySession.create({
    data: {
      courseCode: input.courseCode.trim().toUpperCase(),
      topic: input.topic.trim(),
      hostName: input.hostName.trim(),
      location: input.location.trim(),
      startsAt: input.startsAt,
      maxSeats: input.maxSeats,
      status: input.status ?? "OPEN",
      notes: input.notes?.trim() ?? "",
    },
  });
}

export async function updateSession(
  id: string,
  input: UpdateSessionInput,
): Promise<StudySession | null> {
  const existing = await prisma.studySession.findUnique({ where: { id } });
  if (!existing) return null;

  return prisma.studySession.update({
    where: { id },
    data: {
      ...(input.courseCode !== undefined
        ? { courseCode: input.courseCode.trim().toUpperCase() }
        : {}),
      ...(input.topic !== undefined ? { topic: input.topic.trim() } : {}),
      ...(input.hostName !== undefined ? { hostName: input.hostName.trim() } : {}),
      ...(input.location !== undefined ? { location: input.location.trim() } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.maxSeats !== undefined ? { maxSeats: input.maxSeats } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.notes !== undefined ? { notes: input.notes.trim() } : {}),
    },
  });
}

export async function deleteSession(id: string): Promise<boolean> {
  const existing = await prisma.studySession.findUnique({ where: { id } });
  if (!existing) return false;
  await prisma.studySession.delete({ where: { id } });
  return true;
}

