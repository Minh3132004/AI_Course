import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export class ClubCommunityError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ClubCommunityError";
    this.status = status;
  }
}

export type ClubMemberRole = "MEMBER" | "CORE_TEAM" | "PRESIDENT";
export type ClubMembershipDecision = "APPROVED" | "REJECTED";

const MEMBER_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  studentId: true,
  major: true,
} satisfies Prisma.UserSelect;

const AUTHOR_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} satisfies Prisma.UserSelect;

const MEMBERSHIP_INCLUDE = {
  user: {
    select: MEMBER_USER_SELECT,
  },
} satisfies Prisma.ClubMembershipInclude;

const ANNOUNCEMENT_INCLUDE = {
  author: {
    select: AUTHOR_USER_SELECT,
  },
} satisfies Prisma.ClubAnnouncementInclude;

export type ClubMembershipWithUser = Prisma.ClubMembershipGetPayload<{
  include: typeof MEMBERSHIP_INCLUDE;
}>;

export type ClubAnnouncementWithAuthor = Prisma.ClubAnnouncementGetPayload<{
  include: typeof ANNOUNCEMENT_INCLUDE;
}>;

export interface ReviewClubMembershipInput {
  status: ClubMembershipDecision;
  role?: ClubMemberRole;
}

export interface CreateClubAnnouncementInput {
  title: string;
  content: string;
  pinned?: boolean;
}

export interface ClubFollowResult {
  clubId: string;
  userId: string;
  following: boolean;
  followerCount: number;
}

export async function requestJoinClub(
  clubId: string,
  userId: string,
  note?: string,
): Promise<ClubMembershipWithUser> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true },
  });
  if (!club) {
    throw new ClubCommunityError(404, "Club not found");
  }

  const existing = await prisma.clubMembership.findUnique({
    where: {
      clubId_userId: { clubId, userId },
    },
  });

  if (existing) {
    if (existing.status === "APPROVED") {
      throw new ClubCommunityError(409, "Already a member of this club");
    }
    if (existing.status === "PENDING") {
      throw new ClubCommunityError(409, "Join request is already pending");
    }

    return prisma.clubMembership.update({
      where: { id: existing.id },
      data: {
        status: "PENDING",
        note: note?.trim() ?? "",
        createdAt: new Date(),
      },
      include: MEMBERSHIP_INCLUDE,
    });
  }

  return prisma.clubMembership.create({
    data: {
      clubId,
      userId,
      role: "MEMBER",
      status: "PENDING",
      note: note?.trim() ?? "",
    },
    include: MEMBERSHIP_INCLUDE,
  });
}

export async function listClubMembers(
  clubId: string,
): Promise<ClubMembershipWithUser[]> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true },
  });
  if (!club) {
    throw new ClubCommunityError(404, "Club not found");
  }

  return prisma.clubMembership.findMany({
    where: { clubId },
    include: MEMBERSHIP_INCLUDE,
    orderBy: [{ createdAt: "desc" }],
  });
}

export async function reviewClubMembership(
  clubId: string,
  membershipId: string,
  ownerId: string,
  input: ReviewClubMembershipInput,
): Promise<ClubMembershipWithUser> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, name: true, ownerId: true },
  });
  if (!club) {
    throw new ClubCommunityError(404, "Club not found");
  }

  if (club.ownerId !== ownerId) {
    throw new ClubCommunityError(403, "Only the club owner can review memberships");
  }

  const membership = await prisma.clubMembership.findUnique({
    where: { id: membershipId },
  });
  if (!membership || membership.clubId !== clubId) {
    throw new ClubCommunityError(404, "Membership not found");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.clubMembership.update({
      where: { id: membershipId },
      data: {
        status: input.status,
        ...(input.role !== undefined ? { role: input.role } : {}),
      },
      include: MEMBERSHIP_INCLUDE,
    });

    await tx.notification.create({
      data: {
        userId: membership.userId,
        type: "CLUB_MEMBERSHIP",
        title:
          input.status === "APPROVED"
            ? "Club Membership Approved"
            : "Club Membership Update",
        message:
          input.status === "APPROVED"
            ? `Your request to join ${club.name} was approved.`
            : `Your request to join ${club.name} was rejected.`,
        link: `/clubs/${club.id}`,
      },
    });

    return updated;
  });
}

export async function listClubAnnouncements(
  clubId: string,
): Promise<ClubAnnouncementWithAuthor[]> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true },
  });
  if (!club) {
    throw new ClubCommunityError(404, "Club not found");
  }

  return prisma.clubAnnouncement.findMany({
    where: { clubId },
    include: ANNOUNCEMENT_INCLUDE,
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
  });
}

export async function createClubAnnouncement(
  clubId: string,
  authorId: string,
  input: CreateClubAnnouncementInput,
): Promise<ClubAnnouncementWithAuthor> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, name: true, ownerId: true },
  });
  if (!club) {
    throw new ClubCommunityError(404, "Club not found");
  }

  if (club.ownerId !== authorId) {
    throw new ClubCommunityError(403, "Only the club owner can post announcements");
  }

  const title = input.title.trim();
  const content = input.content.trim();
  const pinned = input.pinned ?? false;

  return prisma.$transaction(async (tx) => {
    const announcement = await tx.clubAnnouncement.create({
      data: {
        clubId,
        authorId,
        title,
        content,
        pinned,
      },
      include: ANNOUNCEMENT_INCLUDE,
    });

    const followers = await tx.clubFollow.findMany({
      where: { clubId },
      select: { userId: true },
    });

    for (const follower of followers) {
      await tx.notification.create({
        data: {
          userId: follower.userId,
          type: "CLUB_ANNOUNCEMENT",
          title: `New announcement from ${club.name}`,
          message: title,
          link: `/clubs/${club.id}`,
        },
      });
    }

    return announcement;
  });
}

export async function deleteClubAnnouncement(
  clubId: string,
  announcementId: string,
  ownerId: string,
): Promise<boolean> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, ownerId: true },
  });
  if (!club) {
    throw new ClubCommunityError(404, "Club not found");
  }

  if (club.ownerId !== ownerId) {
    throw new ClubCommunityError(403, "Only the club owner can delete announcements");
  }

  const announcement = await prisma.clubAnnouncement.findUnique({
    where: { id: announcementId },
    select: { id: true, clubId: true },
  });
  if (!announcement || announcement.clubId !== clubId) {
    throw new ClubCommunityError(404, "Announcement not found");
  }

  await prisma.clubAnnouncement.delete({
    where: { id: announcementId },
  });

  return true;
}

export async function followClub(
  clubId: string,
  userId: string,
): Promise<ClubFollowResult> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true },
  });
  if (!club) {
    throw new ClubCommunityError(404, "Club not found");
  }

  await prisma.clubFollow.upsert({
    where: {
      clubId_userId: { clubId, userId },
    },
    update: {},
    create: {
      clubId,
      userId,
    },
  });

  const followerCount = await prisma.clubFollow.count({
    where: { clubId },
  });

  return {
    clubId,
    userId,
    following: true,
    followerCount,
  };
}

export async function unfollowClub(
  clubId: string,
  userId: string,
): Promise<ClubFollowResult> {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true },
  });
  if (!club) {
    throw new ClubCommunityError(404, "Club not found");
  }

  await prisma.clubFollow.deleteMany({
    where: { clubId, userId },
  });

  const followerCount = await prisma.clubFollow.count({
    where: { clubId },
  });

  return {
    clubId,
    userId,
    following: false,
    followerCount,
  };
}
