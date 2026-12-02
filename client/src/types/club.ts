export type ClubCategory = "TECH" | "MEDIA" | "ARTS" | "SPORTS" | "ACADEMIC";
export type ClubMembershipStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ClubOwner {
  id: string;
  name: string;
  email: string;
}

export interface Club {
  id: string;
  name: string;
  code: string;
  category: ClubCategory;
  description: string;
  bannerImageUrl?: string | null;
  ownerId: string;
  owner?: ClubOwner | null;
  followerCount?: number;
  approvedMemberCount?: number;
  isFollowing?: boolean;
  myMembershipStatus?: ClubMembershipStatus | null;
  _count?: {
    events: number;
    follows?: number;
    memberships?: number;
    announcements?: number;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface ClubPayload {
  name: string;
  code: string;
  category: ClubCategory;
  description: string;
  bannerImageUrl?: string | null;
}

export interface ClubMemberItem {
  id: string;
  clubId: string;
  userId: string;
  role: string;
  status: ClubMembershipStatus;
  note: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    studentId?: string | null;
    major?: string | null;
  };
}

export interface ClubAnnouncementItem {
  id: string;
  clubId: string;
  authorId: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  author?: {
    id: string;
    name: string;
    email?: string;
  };
}
