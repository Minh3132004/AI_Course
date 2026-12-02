import { prisma } from "../lib/prisma.js";

const ACTIVE_REGISTRATION_STATUSES = ["REGISTERED", "CHECKED_IN"] as const;

export interface CampusAnalyticsTotals {
  clubs: number;
  events: number;
  users: number;
  registrations: number;
  checkedIn: number;
  checkInRate: number;
}

export interface CategoryCountItem {
  category: string;
  count: number;
}

export interface StatusCountItem {
  status: string;
  count: number;
}

export interface TopClubAnalyticsItem {
  id: string;
  name: string;
  code: string;
  category: string;
  eventCount: number;
  followerCount: number;
  memberCount: number;
}

export interface CampusAnalyticsOverview {
  totals: CampusAnalyticsTotals;
  eventsByCategory: CategoryCountItem[];
  eventsByStatus: StatusCountItem[];
  topClubs: TopClubAnalyticsItem[];
}

export async function getCampusAnalyticsOverview(): Promise<CampusAnalyticsOverview> {
  const [
    clubsCount,
    eventsCount,
    usersCount,
    registrationsCount,
    checkedInCount,
    categoryGroups,
    statusGroups,
    clubsWithCounts,
  ] = await Promise.all([
    prisma.club.count(),
    prisma.event.count(),
    prisma.user.count(),
    prisma.eventRegistration.count({
      where: {
        status: { in: [...ACTIVE_REGISTRATION_STATUSES] },
      },
    }),
    prisma.eventRegistration.count({
      where: {
        status: "CHECKED_IN",
      },
    }),
    prisma.event.groupBy({
      by: ["category"],
      _count: { _all: true },
    }),
    prisma.event.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.club.findMany({
      select: {
        id: true,
        name: true,
        code: true,
        category: true,
        _count: {
          select: {
            events: true,
            follows: true,
            memberships: {
              where: { status: "APPROVED" },
            },
          },
        },
      },
    }),
  ]);

  const checkInRate =
    registrationsCount > 0
      ? Math.round((checkedInCount / registrationsCount) * 100)
      : 0;

  const eventsByCategory: CategoryCountItem[] = categoryGroups
    .map((group) => ({
      category: group.category,
      count: group._count._all,
    }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));

  const eventsByStatus: StatusCountItem[] = statusGroups
    .map((group) => ({
      status: group.status,
      count: group._count._all,
    }))
    .sort((a, b) => b.count - a.count || a.status.localeCompare(b.status));

  const topClubs: TopClubAnalyticsItem[] = clubsWithCounts
    .map((club) => ({
      id: club.id,
      name: club.name,
      code: club.code,
      category: club.category,
      eventCount: club._count.events,
      followerCount: club._count.follows,
      memberCount: club._count.memberships,
    }))
    .sort(
      (a, b) =>
        b.eventCount +
          b.followerCount +
          b.memberCount -
          (a.eventCount + a.followerCount + a.memberCount) ||
        b.eventCount - a.eventCount ||
        a.name.localeCompare(b.name),
    )
    .slice(0, 10);

  return {
    totals: {
      clubs: clubsCount,
      events: eventsCount,
      users: usersCount,
      registrations: registrationsCount,
      checkedIn: checkedInCount,
      checkInRate,
    },
    eventsByCategory,
    eventsByStatus,
    topClubs,
  };
}
