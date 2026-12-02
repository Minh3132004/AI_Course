import bcrypt from "bcryptjs";
import { signToken, type UserRole } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";

const BCRYPT_SALT_ROUNDS = 10;

export class AuthServiceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthServiceError";
    this.status = status;
  }
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  studentId: string | null;
  major: string | null;
  bio: string;
  avatarUrl: string | null;
  isActive: boolean;
  organizerRequestStatus: string;
  createdAt: Date;
}

export type PublicUser = SafeUser;

export interface AuthResult {
  token: string;
  user: SafeUser;
}

export interface RegisterUserInput {
  email: string;
  password: string;
  name: string;
  role?: "MEMBER" | "ORGANIZER";
}

export interface LoginUserInput {
  email: string;
  password: string;
}

export const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  studentId: true,
  major: true,
  bio: true,
  avatarUrl: true,
  isActive: true,
  organizerRequestStatus: true,
  createdAt: true,
} as const;

export function normalizeUserRole(role: string): UserRole {
  if (role === "ADMIN") return "ADMIN";
  if (role === "ORGANIZER") return "ORGANIZER";
  return "MEMBER";
}

export function toSafeUser(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  studentId: string | null;
  major: string | null;
  bio: string;
  avatarUrl: string | null;
  isActive: boolean;
  organizerRequestStatus: string;
  createdAt: Date;
}): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: normalizeUserRole(user.role),
    studentId: user.studentId,
    major: user.major,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    isActive: user.isActive,
    organizerRequestStatus: user.organizerRequestStatus,
    createdAt: user.createdAt,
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

export async function registerUser(input: RegisterUserInput): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const role: "MEMBER" | "ORGANIZER" =
    input.role === "ORGANIZER" ? "ORGANIZER" : "MEMBER";

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    throw new AuthServiceError(409, "Email already registered");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  try {
    const created = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role,
      },
      select: PUBLIC_USER_SELECT,
    });

    const user = toSafeUser(created);
    const token = signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return { token, user };
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AuthServiceError(409, "Email already registered");
    }
    throw err;
  }
}

export async function loginUser(input: LoginUserInput): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  const userRecord = await prisma.user.findUnique({
    where: { email },
    select: {
      ...PUBLIC_USER_SELECT,
      passwordHash: true,
    },
  });

  if (!userRecord) {
    throw new AuthServiceError(401, "Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(input.password, userRecord.passwordHash);
  if (!passwordMatches) {
    throw new AuthServiceError(401, "Invalid email or password");
  }

  if (!userRecord.isActive) {
    throw new AuthServiceError(403, "Account is locked");
  }

  const user = toSafeUser(userRecord);
  const token = signToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  return { token, user };
}

export async function getUserById(id: string): Promise<SafeUser | null> {
  const userRecord = await prisma.user.findUnique({
    where: { id },
    select: PUBLIC_USER_SELECT,
  });
  return userRecord ? toSafeUser(userRecord) : null;
}
