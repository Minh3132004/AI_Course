import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export class ClubServiceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ClubServiceError";
    this.status = status;
  }
}

const CLUB_LIST_INCLUDE = {
  owner: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
  _count: {
    select: {
      events: true,
    },
  },
} satisfies Prisma.ClubInclude;

const CLUB_DETAIL_INCLUDE = {
  owner: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
  events: {
    orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      clubName: true,
      title: true,
      category: true,
      location: true,
      startsAt: true,
      capacity: true,
      status: true,
      description: true,
      clubId: true,
      organizerId: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  _count: {
    select: {
      events: true,
    },
  },
} satisfies Prisma.ClubInclude;

export type ClubSummary = Prisma.ClubGetPayload<{ include: typeof CLUB_LIST_INCLUDE }>;
export type ClubDetail = Prisma.ClubGetPayload<{ include: typeof CLUB_DETAIL_INCLUDE }>;

export interface ListClubsFilter {
  search?: string;
}

export interface CreateClubInput {
  name: string;
  code?: string;
  description?: string;
}

export interface UpdateClubInput {
  name?: string;
  code?: string;
  description?: string;
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === "P2002"
  );
}

export async function listClubs(filter: ListClubsFilter = {}): Promise<ClubSummary[]> {
  const search = filter.search?.trim();
  return prisma.club.findMany({
    where: search
      ? {
          OR: [{ name: { contains: search } }, { code: { contains: search } }],
        }
      : undefined,
    include: CLUB_LIST_INCLUDE,
    orderBy: [{ name: "asc" }, { createdAt: "desc" }],
  });
}

export async function getClubById(id: string): Promise<ClubDetail | null> {
  return prisma.club.findUnique({
    where: { id },
    include: CLUB_DETAIL_INCLUDE,
  });
}

export async function createClub(
  input: CreateClubInput,
  ownerId: string,
): Promise<ClubSummary> {
  const name = input.name.trim();
  const existing = await prisma.club.findUnique({
    where: { name },
    select: { id: true },
  });
  if (existing) {
    throw new ClubServiceError(409, "Club name already exists");
  }

  try {
    return await prisma.club.create({
      data: {
        name,
        code: input.code?.trim() ?? "",
        description: input.description?.trim() ?? "",
        ownerId,
      },
      include: CLUB_LIST_INCLUDE,
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new ClubServiceError(409, "Club name already exists");
    }
    throw err;
  }
}

export async function updateClub(
  id: string,
  input: UpdateClubInput,
  actorId: string,
): Promise<ClubSummary | null> {
  const existing = await prisma.club.findUnique({ where: { id } });
  if (!existing) return null;

  if (existing.ownerId !== actorId) {
    throw new ClubServiceError(403, "Only the club owner can modify this club");
  }

  const nextName = input.name !== undefined ? input.name.trim() : undefined;
  if (nextName !== undefined && nextName !== existing.name) {
    const conflict = await prisma.club.findUnique({
      where: { name: nextName },
      select: { id: true },
    });
    if (conflict) {
      throw new ClubServiceError(409, "Club name already exists");
    }
  }

  try {
    return await prisma.club.update({
      where: { id },
      data: {
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(input.code !== undefined ? { code: input.code.trim() } : {}),
        ...(input.description !== undefined
          ? { description: input.description.trim() }
          : {}),
      },
      include: CLUB_LIST_INCLUDE,
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new ClubServiceError(409, "Club name already exists");
    }
    throw err;
  }
}

export async function deleteClub(id: string, actorId: string): Promise<boolean> {
  const existing = await prisma.club.findUnique({ where: { id } });
  if (!existing) return false;

  if (existing.ownerId !== actorId) {
    throw new ClubServiceError(403, "Only the club owner can modify this club");
  }

  await prisma.club.delete({ where: { id } });
  return true;
}

