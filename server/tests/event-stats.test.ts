import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { resetDatabase } from "./test-db.js";
import { createApp } from "../src/app.js";

const app = createApp();

describe("GET /api/events/:id/stats (test-first acceptance)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("returns attendance & fill-rate stats for the event organizer", async () => {
    const orgRes = await request(app).post("/api/auth/register").send({
      email: "org-stats@fpt.edu.vn",
      password: "password123",
      name: "Minh Organizer",
      role: "ORGANIZER",
    });
    const orgToken = orgRes.body.token as string;

    const studentRes = await request(app).post("/api/auth/register").send({
      email: "student-stats@fpt.edu.vn",
      password: "password123",
      name: "Huy Student",
      role: "MEMBER",
    });
    const studentToken = studentRes.body.token as string;

    const evRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${orgToken}`)
      .send({
        clubName: "F-Code",
        title: "Testing Workshop",
        category: "WORKSHOP",
        location: "Gamma 301",
        startsAt: "2026-12-20T18:00:00.000Z",
        capacity: 10,
        status: "PUBLISHED",
      });
    const eventId = evRes.body.id as string;

    const regRes = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(regRes.status).toBe(201);
    const regId = regRes.body.id as string;

    await request(app)
      .patch(`/api/events/${eventId}/registrations/${regId}/checkin`)
      .set("Authorization", `Bearer ${orgToken}`)
      .send({ status: "CHECKED_IN" });

    const statsRes = await request(app)
      .get(`/api/events/${eventId}/stats`)
      .set("Authorization", `Bearer ${orgToken}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body).toEqual({
      eventId,
      capacity: 10,
      registeredCount: 1,
      checkedInCount: 1,
      remainingSeats: 9,
      fillRate: 10,
    });
  });

  it("rejects non-organizer with 403", async () => {
    const orgRes = await request(app).post("/api/auth/register").send({
      email: "org2@fpt.edu.vn",
      password: "password123",
      name: "Org Two",
      role: "ORGANIZER",
    });
    const otherRes = await request(app).post("/api/auth/register").send({
      email: "member2@fpt.edu.vn",
      password: "password123",
      name: "Member Two",
      role: "MEMBER",
    });

    const evRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${orgRes.body.token}`)
      .send({
        clubName: "JS Club",
        title: "TypeScript Deep Dive",
        category: "WORKSHOP",
        location: "Alpha 201",
        startsAt: "2026-12-21T18:00:00.000Z",
        capacity: 20,
        status: "PUBLISHED",
      });

    const res = await request(app)
      .get(`/api/events/${evRes.body.id}/stats`)
      .set("Authorization", `Bearer ${otherRes.body.token}`);

    expect(res.status).toBe(403);
    expect(res.body).toHaveProperty("error");
  });

  it("returns 404 for unknown event id", async () => {
    const orgRes = await request(app).post("/api/auth/register").send({
      email: "org3@fpt.edu.vn",
      password: "password123",
      name: "Org Three",
      role: "ORGANIZER",
    });

    const res = await request(app)
      .get("/api/events/nonexistent-id/stats")
      .set("Authorization", `Bearer ${orgRes.body.token}`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Event not found" });
  });
});

