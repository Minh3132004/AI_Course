export type UserRole = "MEMBER" | "ORGANIZER" | "ADMIN";
export type OrganizerRequestStatus = "NONE" | "PENDING" | "APPROVED" | "REJECTED";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  studentId?: string | null;
  major?: string | null;
  bio?: string;
  avatarUrl?: string | null;
  isActive?: boolean;
  organizerRequestStatus?: OrganizerRequestStatus | string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface RegisterPayload {
  email: string;
  password: string;
  name: string;
  role?: UserRole;
}

export interface LoginPayload {
  email: string;
  password: string;
}
