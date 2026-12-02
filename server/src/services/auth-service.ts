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

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: Date;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export interface RegisterUserInput {
  email: string;
  password: string;
  name: string;
  role?: UserRole;
}

export interface LoginUserInput {
  email: string;
  password: string;
}

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
} as const;

function normalizeRole(role: string): UserRole {
  return role === "ORGANIZER" ? "ORGANIZER" : "MEMBER";
}

function toPublicUser(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: Date;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: normalizeRole(user.role),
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
  const role: UserRole = input.role ?? "MEMBER";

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

    const user = toPublicUser(created);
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
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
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

  const user = toPublicUser(userRecord);
  const token = signToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  return { token, user };
}

export async function getUserById(id: string): Promise<PublicUser | null> {
  const userRecord = await prisma.user.findUnique({
    where: { id },
    select: PUBLIC_USER_SELECT,
  });
  return userRecord ? toPublicUser(userRecord) : null;
}

