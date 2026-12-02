import type { ClubAnnouncementItem, ClubMemberItem } from "../types/club";
import { apiFetch } from "./http";

type ClubMembersResponse = ClubMemberItem[] | { members: ClubMemberItem[] };
type ClubMemberEnvelope = ClubMemberItem | { membership: ClubMemberItem };
type ClubAnnouncementsResponse =
  | ClubAnnouncementItem[]
  | { announcements: ClubAnnouncementItem[] };
type ClubAnnouncementEnvelope =
  | ClubAnnouncementItem
  | { announcement: ClubAnnouncementItem };

export interface FollowResult {
  followerCount?: number;
  isFollowing?: boolean;
}

export async function requestJoinClub(clubId: string, note?: string): Promise<ClubMemberItem> {
  const data = await apiFetch<ClubMemberEnvelope>(
    `/api/clubs/${encodeURIComponent(clubId)}/join`,
    {
      method: "POST",
      body: JSON.stringify(note && note.trim() ? { note: note.trim() } : {}),
    },
  );
  return "membership" in data ? data.membership : data;
}

export async function fetchClubMembers(clubId: string): Promise<ClubMemberItem[]> {
  const data = await apiFetch<ClubMembersResponse>(
    `/api/clubs/${encodeURIComponent(clubId)}/members`,
  );
  return Array.isArray(data) ? data : data.members;
}

export async function updateClubMembership(
  clubId: string,
  membershipId: string,
  payload: { status: "APPROVED" | "REJECTED"; role?: string },
): Promise<ClubMemberItem> {
  const data = await apiFetch<ClubMemberEnvelope>(
    `/api/clubs/${encodeURIComponent(clubId)}/members/${encodeURIComponent(membershipId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
  return "membership" in data ? data.membership : data;
}

export async function fetchClubAnnouncements(clubId: string): Promise<ClubAnnouncementItem[]> {
  const data = await apiFetch<ClubAnnouncementsResponse>(
    `/api/clubs/${encodeURIComponent(clubId)}/announcements`,
  );
  return Array.isArray(data) ? data : data.announcements;
}

export async function createClubAnnouncement(
  clubId: string,
  payload: { title: string; content: string; pinned?: boolean },
): Promise<ClubAnnouncementItem> {
  const data = await apiFetch<ClubAnnouncementEnvelope>(
    `/api/clubs/${encodeURIComponent(clubId)}/announcements`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return "announcement" in data ? data.announcement : data;
}

export async function deleteClubAnnouncement(
  clubId: string,
  announcementId: string,
): Promise<void> {
  await apiFetch<void>(
    `/api/clubs/${encodeURIComponent(clubId)}/announcements/${encodeURIComponent(announcementId)}`,
    {
      method: "DELETE",
    },
  );
}

export async function followClub(clubId: string): Promise<FollowResult> {
  return apiFetch<FollowResult>(`/api/clubs/${encodeURIComponent(clubId)}/follow`, {
    method: "POST",
  });
}

export async function unfollowClub(clubId: string): Promise<FollowResult> {
  return apiFetch<FollowResult>(`/api/clubs/${encodeURIComponent(clubId)}/follow`, {
    method: "DELETE",
  });
}
