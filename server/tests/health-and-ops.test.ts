import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { validateEnv } from "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";
import { resetDatabase } from "./test-db.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe("Health and ops readiness", () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /health returns 200 { status: 'ok', db: 'ok' } with an X-Request-Id UUID header", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", db: "ok" });
    expect(res.headers["x-request-id"]).toMatch(UUID_REGEX);
  });

  it("GET /api/health returns 200 { status: 'ok', db: 'ok' } with an X-Request-Id header", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", db: "ok" });
    expect(res.headers["x-request-id"]).toMatch(UUID_REGEX);
  });

  it("GET /health returns 503 { status: 'degraded', db: 'error' } when the database check fails", async () => {
    vi.spyOn(prisma, "$queryRaw").mockRejectedValueOnce(
      new Error("database connection refused"),
    );

    const res = await request(app).get("/health");

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: "degraded", db: "error" });
    expect(res.headers["x-request-id"]).toMatch(UUID_REGEX);
  });

  it("validateEnv fails fast in production when DATABASE_URL or strong JWT_SECRET is missing", () => {
    expect(() =>
      validateEnv({
        NODE_ENV: "production",
        JWT_SECRET: "a-very-strong-production-secret-key",
      }),
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      validateEnv({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@localhost:5432/clubhub",
      }),
    ).toThrow(/JWT_SECRET/);

    expect(() =>
      validateEnv({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@localhost:5432/clubhub",
        JWT_SECRET: "too-short-15chr",
      }),
    ).toThrow(/JWT_SECRET/);

    const validProd = validateEnv({
      NODE_ENV: "production",
      PORT: "8080",
      LOG_LEVEL: "warn",
      CORS_ORIGIN: "https://clubhub.vercel.app",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/clubhub",
      JWT_SECRET: "super-secure-production-secret-32chars",
    });

    expect(validProd.NODE_ENV).toBe("production");
    expect(validProd.PORT).toBe(8080);
    expect(validProd.LOG_LEVEL).toBe("warn");
    expect(validProd.CORS_ORIGIN).toBe("https://clubhub.vercel.app");

    const devDefaults = validateEnv({});
    expect(devDefaults.NODE_ENV).toBe("development");
    expect(devDefaults.PORT).toBe(3000);
    expect(devDefaults.LOG_LEVEL).toBe("info");
  });

  it("returns 500 { error: 'Internal error', requestId } without leaking stack traces on unexpected errors", async () => {
    vi.spyOn(prisma.event, "findMany").mockRejectedValueOnce(
      new Error("RAW_PRISMA_SENSITIVE_DETAIL: table locked at secret_path.ts:42"),
    );

    const res = await request(app).get("/api/events");

    expect(res.status).toBe(500);
    expect(res.headers["x-request-id"]).toMatch(UUID_REGEX);
    expect(res.body).toEqual({
      error: "Internal error",
      requestId: res.headers["x-request-id"],
    });
    const rawBody = JSON.stringify(res.body);
    expect(rawBody).not.toContain("RAW_PRISMA_SENSITIVE_DETAIL");
    expect(rawBody).not.toContain("stack");
    expect(rawBody).not.toContain("secret_path.ts");
  });
});
