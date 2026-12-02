import type { AuthUser } from "../types/auth";
import type { AdminUserItem } from "../types/community";
import { apiFetch } from "./http";

export interface UpdateProfilePayload {
  name?: string;
  studentId?: string;
  major?: string;
  bio?: string;
  avatarUrl?: string | null;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

type UserEnvelope = AuthUser | { user: AuthUser } | { profile: AuthUser };
type AdminUsersResponse = AdminUserItem[] | { users: AdminUserItem[] };
type AdminUserEnvelope = AdminUserItem | { user: AdminUserItem };

function unwrapUser(data: UserEnvelope): AuthUser {
  if ("user" in data) return data.user;
  if ("profile" in data) return data.profile;
  return data;
}

function unwrapAdminUser(data: AdminUserEnvelope): AdminUserItem {
  return "user" in data ? data.user : data;
}

export async function fetchMyProfile(): Promise<AuthUser> {
  const data = await apiFetch<UserEnvelope>("/api/me/profile");
  return unwrapUser(data);
}

export async function updateMyProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
  const data = await apiFetch<UserEnvelope>("/api/me/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return unwrapUser(data);
}

export async function changeMyPassword(
  payload: ChangePasswordPayload,
): Promise<{ message?: string }> {
  return apiFetch<{ message?: string }>("/api/me/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function requestOrganizerUpgrade(): Promise<AuthUser> {
  const data = await apiFetch<UserEnvelope>("/api/me/request-organizer", {
    method: "POST",
  });
  return unwrapUser(data);
}

export async function fetchAdminUsers(): Promise<AdminUserItem[]> {
  const data = await apiFetch<AdminUsersResponse>("/api/admin/users");
  return Array.isArray(data) ? data : data.users;
}

export async function updateAdminUserStatus(
  userId: string,
  isActive: boolean,
): Promise<AdminUserItem> {
  const data = await apiFetch<AdminUserEnvelope>(
    `/api/admin/users/${encodeURIComponent(userId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    },
  );
  return unwrapAdminUser(data);
}

export async function reviewOrganizerRequest(
  userId: string,
  decision: "APPROVED" | "REJECTED",
): Promise<AdminUserItem> {
  const data = await apiFetch<AdminUserEnvelope>(
    `/api/admin/users/${encodeURIComponent(userId)}/organizer-request`,
    {
      method: "PATCH",
      body: JSON.stringify({ decision }),
    },
  );
  return unwrapAdminUser(data);
}
