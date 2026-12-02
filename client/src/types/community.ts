import type { UserRole } from "./auth";
import type { ClubEvent } from "./event";

export interface EventCommentItem {
  id: string;
  eventId: string;
  userId: string;
  content: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email?: string;
    role?: string;
  };
}

export interface EventFeedbackItem {
  id: string;
  eventId: string;
  userId: string;
  rating: number;
  comment: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email?: string;
  };
}

export interface EventFeedbackSummary {
  averageRating: number;
  totalCount: number;
  feedbacks: EventFeedbackItem[];
  myFeedback?: EventFeedbackItem | null;
}

export interface AiFeedbackSummary {
  summary: string;
  highlights: string[];
  improvements: string[];
  sentiment?: string;
  averageRating?: number;
  totalFeedbacks?: number;
  provider?: string;
  disclaimer?: string;
  generatedAt?: string;
}

export interface NotificationItem {
  id: string;
  userId?: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  read: boolean;
  createdAt: string;
}

export interface EventBookmarkItem {
  id: string;
  eventId: string;
  userId?: string;
  createdAt?: string;
  event: ClubEvent;
}

export interface CategoryBreakdownItem {
  category: string;
  count: number;
}

export interface TopClubItem {
  id: string;
  name: string;
  code: string;
  category?: string;
  eventCount: number;
  registrationCount: number;
  followerCount?: number;
  memberCount?: number;
}

export interface CampusAnalyticsOverview {
  totalEvents: number;
  publishedEvents?: number;
  totalClubs: number;
  totalUsers?: number;
  totalRegistrations: number;
  totalCheckedIn: number;
  waitlistCount?: number;
  checkInRate: number;
  averageRating?: number;
  eventsByCategory: CategoryBreakdownItem[];
  topClubs: TopClubItem[];
}

export interface AdminUserItem {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  studentId?: string | null;
  major?: string | null;
  bio?: string;
  isActive: boolean;
  organizerRequestStatus: string;
  createdAt: string;
  _count?: {
    events?: number;
    clubs?: number;
    registrations?: number;
  };
}
