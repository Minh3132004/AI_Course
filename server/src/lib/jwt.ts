import jwt from "jsonwebtoken";

export type UserRole = "MEMBER" | "ORGANIZER" | "ADMIN";

export interface JwtUserPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

const DEV_FALLBACK_SECRET = "dev-only-secret-change-in-prod";
const TOKEN_EXPIRES_IN = "7d";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable must be set in production");
  }
  return DEV_FALLBACK_SECRET;
}

function isUserRole(value: unknown): value is UserRole {
  return value === "MEMBER" || value === "ORGANIZER" || value === "ADMIN";
}

export function signToken(payload: JwtUserPayload): string {
  return jwt.sign(
    {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    },
    getJwtSecret(),
    { expiresIn: TOKEN_EXPIRES_IN },
  );
}

export function verifyToken(token: string): JwtUserPayload {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded !== "object" || decoded === null) {
    throw new Error("Invalid token payload");
  }

  const record = decoded as Record<string, unknown>;
  const { sub, email, name, role } = record;
  if (
    typeof sub !== "string" ||
    typeof email !== "string" ||
    typeof name !== "string" ||
    !isUserRole(role)
  ) {
    throw new Error("Invalid token payload");
  }

  return { sub, email, name, role };
}

