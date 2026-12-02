import type {
  CampusAnalyticsOverview,
  CategoryBreakdownItem,
  TopClubItem,
} from "../types/community";
import { apiFetch } from "./http";

interface RawAnalyticsTotals {
  clubs?: number;
  events?: number;
  users?: number;
  registrations?: number;
  checkedIn?: number;
  checkInRate?: number;
  waitlistCount?: number;
  averageRating?: number;
}

interface RawAnalyticsOverview {
  totals?: RawAnalyticsTotals;
  totalEvents?: number;
  publishedEvents?: number;
  totalClubs?: number;
  totalUsers?: number;
  totalRegistrations?: number;
  totalCheckedIn?: number;
  checkedInCount?: number;
  waitlistCount?: number;
  checkInRate?: number;
  averageRating?: number;
  eventsByCategory?: CategoryBreakdownItem[] | Record<string, number>;
  categoryDistribution?: CategoryBreakdownItem[] | Record<string, number>;
  eventsByStatus?: Array<{ status: string; count: number }>;
  topClubs?: TopClubItem[];
  topActiveClubs?: TopClubItem[];
}

function normalizeCategories(
  input?: CategoryBreakdownItem[] | Record<string, number>,
): CategoryBreakdownItem[] {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input.map((item) => ({
      category: String(item.category),
      count: Number(item.count) || 0,
    }));
  }
  return Object.entries(input).map(([category, count]) => ({
    category,
    count: Number(count) || 0,
  }));
}

export async function fetchAnalyticsOverview(): Promise<CampusAnalyticsOverview> {
  const raw = await apiFetch<RawAnalyticsOverview>("/api/analytics/overview");
  const totals = raw.totals;

  const totalEvents = totals?.events ?? raw.totalEvents ?? 0;
  const totalClubs = totals?.clubs ?? raw.totalClubs ?? 0;
  const totalUsers = totals?.users ?? raw.totalUsers;
  const totalRegistrations = totals?.registrations ?? raw.totalRegistrations ?? 0;
  const totalCheckedIn = totals?.checkedIn ?? raw.totalCheckedIn ?? raw.checkedInCount ?? 0;
  const rawRate = totals?.checkInRate ?? raw.checkInRate;
  const computedRate =
    typeof rawRate === "number"
      ? rawRate
      : totalRegistrations > 0
        ? Math.round((totalCheckedIn / totalRegistrations) * 100)
        : 0;

  const rawTopClubs = raw.topClubs ?? raw.topActiveClubs ?? [];
  const normalizedTopClubs: TopClubItem[] = rawTopClubs.map((club) => ({
    id: club.id,
    name: club.name,
    code: club.code,
    category: club.category,
    eventCount: club.eventCount ?? 0,
    registrationCount: club.registrationCount ?? 0,
    followerCount: club.followerCount ?? 0,
    memberCount: club.memberCount ?? 0,
  }));

  return {
    totalEvents,
    publishedEvents: raw.publishedEvents,
    totalClubs,
    totalUsers,
    totalRegistrations,
    totalCheckedIn,
    waitlistCount: totals?.waitlistCount ?? raw.waitlistCount,
    checkInRate: computedRate,
    averageRating: totals?.averageRating ?? raw.averageRating,
    eventsByCategory: normalizeCategories(raw.eventsByCategory ?? raw.categoryDistribution),
    topClubs: normalizedTopClubs,
  };
}
