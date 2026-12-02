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

export type MyMembershipStatus = "PENDING" | "APPROVED" | "REJECTED" | null;

const CLUB_LIST_INCLUDE = {
  owner: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatarUrl: true,
    },
  },
  _count: {
    select: {
      events: true,
      follows: true,
      memberships: {
        where: {
          status: "APPROVED",
        },
      },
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
      avatarUrl: true,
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
      coverImageUrl: true,
      clubId: true,
      organizerId: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  _count: {
    select: {
      events: true,
      follows: true,
      memberships: {
        where: {
          status: "APPROVED",
        },
      },
    },
  },
} satisfies Prisma.ClubInclude;

type ClubSummaryPayload = Prisma.ClubGetPayload<{ include: typeof CLUB_LIST_INCLUDE }>;
type ClubDetailPayload = Prisma.ClubGetPayload<{ include: typeof CLUB_DETAIL_INCLUDE }>;

export interface ClubCommunityMeta {
  followerCount: number;
  approvedMemberCount: number;
  isFollowing: boolean;
  myMembershipStatus: MyMembershipStatus;
}

export type ClubSummary = ClubSummaryPayload & ClubCommunityMeta;
export type ClubDetail = ClubDetailPayload & ClubCommunityMeta;

export interface ListClubsFilter {
  search?: string;
}

export interface CreateClubInput {
  name: string;
  code?: string;
  description?: string;
  bannerImageUrl?: string | null;
}

export interface UpdateClubInput {
  name?: string;
  code?: string;
  description?: string;
  bannerImageUrl?: string | null;
}

function normalizeMembershipStatus(status: string | undefined): MyMembershipStatus {
  if (status === "PENDING" || status === "APPROVED" || status === "REJECTED") {
    return status;
  }
  return null;
}

function attachCommunityMeta<T extends { _count: { follows: number; memberships: number } }>(
  club: T,
  isFollowing: boolean,
  myMembershipStatus: MyMembershipStatus,
): T & ClubCommunityMeta {
  return {
    ...club,
    followerCount: club._count.follows,
    approvedMemberCount: club._count.memberships,
    isFollowing,
    myMembershipStatus,
  };
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === "P2002"
  );
}

export async function listClubs(
  filter: ListClubsFilter = {},
  userId?: string,
): Promise<ClubSummary[]> {
  const search = filter.search?.trim();
  const clubs = await prisma.club.findMany({
    where: search
      ? {
          OR: [{ name: { contains: search } }, { code: { contains: search } }],
        }
      : undefined,
    include: CLUB_LIST_INCLUDE,
    orderBy: [{ name: "asc" }, { createdAt: "desc" }],
  });

  if (!userId || clubs.length === 0) {
    return clubs.map((club) => attachCommunityMeta(club, false, null));
  }

  const clubIds = clubs.map((club) => club.id);
  const [follows, memberships] = await Promise.all([
    prisma.clubFollow.findMany({
      where: {
        userId,
        clubId: { in: clubIds },
      },
      select: { clubId: true },
    }),
    prisma.clubMembership.findMany({
      where: {
        userId,
        clubId: { in: clubIds },
      },
      select: { clubId: true, status: true },
    }),
  ]);

  const followedSet = new Set(follows.map((f) => f.clubId));
  const membershipMap = new Map<string, MyMembershipStatus>();
  for (const membership of memberships) {
    membershipMap.set(membership.clubId, normalizeMembershipStatus(membership.status));
  }

  return clubs.map((club) =>
    attachCommunityMeta(
      club,
      followedSet.has(club.id),
      membershipMap.get(club.id) ?? null,
    ),
  );
}

export async function getClubById(
  id: string,
  userId?: string,
): Promise<ClubDetail | null> {
  const club = await prisma.club.findUnique({
    where: { id },
    include: CLUB_DETAIL_INCLUDE,
  });

  if (!club) return null;

  if (!userId) {
    return attachCommunityMeta(club, false, null);
  }

  const [follow, membership] = await Promise.all([
    prisma.clubFollow.findUnique({
      where: {
        clubId_userId: { clubId: id, userId },
      },
      select: { id: true },
    }),
    prisma.clubMembership.findUnique({
      where: {
        clubId_userId: { clubId: id, userId },
      },
      select: { status: true },
    }),
  ]);

  return attachCommunityMeta(
    club,
    Boolean(follow),
    normalizeMembershipStatus(membership?.status),
  );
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
    const created = await prisma.club.create({
      data: {
        name,
        code: input.code?.trim() ?? "",
        description: input.description?.trim() ?? "",
        bannerImageUrl: input.bannerImageUrl ?? null,
        ownerId,
      },
      include: CLUB_LIST_INCLUDE,
    });
    return attachCommunityMeta(created, false, null);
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
    const updated = await prisma.club.update({
      where: { id },
      data: {
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(input.code !== undefined ? { code: input.code.trim() } : {}),
        ...(input.description !== undefined
          ? { description: input.description.trim() }
          : {}),
        ...(input.bannerImageUrl !== undefined
          ? { bannerImageUrl: input.bannerImageUrl }
          : {}),
      },
      include: CLUB_LIST_INCLUDE,
    });
    return attachCommunityMeta(updated, false, null);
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
