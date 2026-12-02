import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import {
  PUBLIC_USER_SELECT,
  toSafeUser,
  type SafeUser,
} from "./auth-service.js";

const BCRYPT_SALT_ROUNDS = 10;

export class ProfileAdminError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ProfileAdminError";
    this.status = status;
  }
}

export interface UpdateProfileInput {
  name?: string;
  studentId?: string | null;
  major?: string | null;
  bio?: string;
  avatarUrl?: string | null;
}

export type OrganizerRequestDecision = "APPROVED" | "REJECTED";

export async function getUserProfile(userId: string): Promise<SafeUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw new ProfileAdminError(404, "User not found");
  }

  return toSafeUser(user);
}

export async function updateUserProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<SafeUser> {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!existing) {
    throw new ProfileAdminError(404, "User not found");
  }

  const normalizedStudentId =
    input.studentId === undefined
      ? undefined
      : input.studentId === null
        ? null
        : input.studentId.trim() || null;

  const normalizedMajor =
    input.major === undefined
      ? undefined
      : input.major === null
        ? null
        : input.major.trim() || null;

  const normalizedAvatarUrl =
    input.avatarUrl === undefined
      ? undefined
      : input.avatarUrl === null
        ? null
        : input.avatarUrl.trim() || null;

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(normalizedStudentId !== undefined ? { studentId: normalizedStudentId } : {}),
      ...(normalizedMajor !== undefined ? { major: normalizedMajor } : {}),
      ...(input.bio !== undefined ? { bio: input.bio.trim() } : {}),
      ...(normalizedAvatarUrl !== undefined ? { avatarUrl: normalizedAvatarUrl } : {}),
    },
    select: PUBLIC_USER_SELECT,
  });

  return toSafeUser(updated);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ message: string }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });

  if (!user) {
    throw new ProfileAdminError(404, "User not found");
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new ProfileAdminError(400, "Current password is incorrect");
  }

  const nextHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: nextHash },
  });

  return { message: "Password updated successfully" };
}

export async function requestOrganizerUpgrade(userId: string): Promise<SafeUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (!user) {
    throw new ProfileAdminError(404, "User not found");
  }

  if (user.role === "ORGANIZER" || user.role === "ADMIN") {
    throw new ProfileAdminError(400, "User is already an organizer or admin");
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { organizerRequestStatus: "PENDING" },
    select: PUBLIC_USER_SELECT,
  });

  return toSafeUser(updated);
}

export async function listAllUsers(): Promise<SafeUser[]> {
  const users = await prisma.user.findMany({
    select: PUBLIC_USER_SELECT,
    orderBy: { createdAt: "desc" },
  });

  return users.map(toSafeUser);
}

export async function setUserActiveStatus(
  targetUserId: string,
  isActive: boolean,
  adminId: string,
): Promise<SafeUser> {
  if (targetUserId === adminId) {
    throw new ProfileAdminError(400, "Cannot change your own account status");
  }

  const existing = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!existing) {
    throw new ProfileAdminError(404, "User not found");
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { isActive },
    select: PUBLIC_USER_SELECT,
  });

  return toSafeUser(updated);
}

export async function reviewOrganizerRequest(
  targetUserId: string,
  decision: OrganizerRequestDecision,
): Promise<SafeUser> {
  const existing = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true },
  });

  if (!existing) {
    throw new ProfileAdminError(404, "User not found");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const nextUser = await tx.user.update({
      where: { id: targetUserId },
      data:
        decision === "APPROVED"
          ? {
              role: existing.role === "ADMIN" ? "ADMIN" : "ORGANIZER",
              organizerRequestStatus: "APPROVED",
            }
          : {
              organizerRequestStatus: "REJECTED",
            },
      select: PUBLIC_USER_SELECT,
    });

    await tx.notification.create({
      data: {
        userId: targetUserId,
        type: "ORGANIZER_REQUEST",
        title:
          decision === "APPROVED"
            ? "Organizer Request Approved"
            : "Organizer Request Rejected",
        message:
          decision === "APPROVED"
            ? "Your request to become an organizer has been approved."
            : "Your request to become an organizer was rejected.",
        link: "/profile",
      },
    });

    return nextUser;
  });

  return toSafeUser(updated);
}
