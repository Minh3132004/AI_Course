import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { resetDatabase } from "./test-db.js";
import { createApp } from "../src/app.js";

const app = createApp();

describe("Auth API (/api/auth)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("registers a new user with 201 and never exposes passwordHash", async () => {
    const res = await request(app).post("/api/auth/register").send({
      email: "  Student.One@FPT.EDU.VN ",
      password: "password123",
      name: "Student One",
      role: "MEMBER",
    });

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.token.length).toBeGreaterThan(0);
    expect(res.body.user).toMatchObject({
      email: "student.one@fpt.edu.vn",
      name: "Student One",
      role: "MEMBER",
    });
    expect(res.body.user).not.toHaveProperty("passwordHash");
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  it("rejects duplicate email registration with 409", async () => {
    const first = await request(app).post("/api/auth/register").send({
      email: "dup@fpt.edu.vn",
      password: "password123",
      name: "First User",
      role: "MEMBER",
    });
    expect(first.status).toBe(201);

    const second = await request(app).post("/api/auth/register").send({
      email: "DUP@fpt.edu.vn",
      password: "password456",
      name: "Second User",
      role: "ORGANIZER",
    });

    expect(second.status).toBe(409);
    expect(second.body).toEqual({ error: "Email already registered" });
  });

  it("rejects invalid email and short password with 400", async () => {
    const badEmail = await request(app).post("/api/auth/register").send({
      email: "not-an-email",
      password: "password123",
      name: "Valid Name",
    });
    expect(badEmail.status).toBe(400);
    expect(typeof badEmail.body.error).toBe("string");

    const badPassword = await request(app).post("/api/auth/register").send({
      email: "valid@fpt.edu.vn",
      password: "short",
      name: "Valid Name",
    });
    expect(badPassword.status).toBe(400);
    expect(typeof badPassword.body.error).toBe("string");
  });

  it("logs in an existing user with 200 and returns token without passwordHash", async () => {
    await request(app).post("/api/auth/register").send({
      email: "login@fpt.edu.vn",
      password: "password123",
      name: "Login User",
      role: "ORGANIZER",
    });

    const res = await request(app).post("/api/auth/login").send({
      email: "LOGIN@fpt.edu.vn",
      password: "password123",
    });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user).toMatchObject({
      email: "login@fpt.edu.vn",
      name: "Login User",
      role: "ORGANIZER",
    });
    expect(res.body.user).not.toHaveProperty("passwordHash");
  });

  it("rejects login with wrong password with 401", async () => {
    await request(app).post("/api/auth/register").send({
      email: "wrongpw@fpt.edu.vn",
      password: "password123",
      name: "User",
    });

    const res = await request(app).post("/api/auth/login").send({
      email: "wrongpw@fpt.edu.vn",
      password: "wrong-password",
    });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Invalid email or password" });
  });

  it("returns current user profile on GET /api/auth/me with valid token and 401 without", async () => {
    const unauthRes = await request(app).get("/api/auth/me");
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body).toHaveProperty("error");

    const invalidTokenRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer invalid.jwt.token");
    expect(invalidTokenRes.status).toBe(401);
    expect(invalidTokenRes.body).toHaveProperty("error");

    const regRes = await request(app).post("/api/auth/register").send({
      email: "me@fpt.edu.vn",
      password: "password123",
      name: "Me User",
      role: "MEMBER",
    });
    const token = regRes.body.token as string;

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user).toMatchObject({
      id: regRes.body.user.id,
      email: "me@fpt.edu.vn",
      name: "Me User",
      role: "MEMBER",
    });
    expect(meRes.body.user).not.toHaveProperty("passwordHash");
  });
});
