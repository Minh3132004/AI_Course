import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { resetDatabase } from "./test-db.js";
import { createApp } from "../src/app.js";

const app = createApp();

async function registerUser(
  email: string,
  name: string,
  role: "MEMBER" | "ORGANIZER",
): Promise<{ token: string; userId: string }> {
  const res = await request(app).post("/api/auth/register").send({
    email,
    password: "password123",
    name,
    role,
  });
  expect(res.status).toBe(201);
  return {
    token: res.body.token as string,
    userId: res.body.user.id as string,
  };
}

describe("Events API (/api/events)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("allows an organizer to create an event (201) and rejects invalid body (400)", async () => {
    const organizer = await registerUser("org-ev@fpt.edu.vn", "Minh Org", "ORGANIZER");

    const createRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({
        clubName: "F-Code",
        title: "Backend Testing Workshop",
        category: "WORKSHOP",
        location: "Gamma 301",
        startsAt: "2026-12-20T18:00:00.000Z",
        capacity: 50,
        status: "PUBLISHED",
        description: "Hands-on Vitest and Supertest",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toMatchObject({
      clubName: "F-Code",
      title: "Backend Testing Workshop",
      category: "WORKSHOP",
      capacity: 50,
      status: "PUBLISHED",
      organizerId: organizer.userId,
      registeredCount: 0,
    });

    const invalidRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({
        clubName: "F-Code",
        title: "",
        location: "Gamma 301",
        startsAt: "not-a-date",
        capacity: 2,
      });

    expect(invalidRes.status).toBe(400);
    expect(typeof invalidRes.body.error).toBe("string");
  });

  it("filters events by club, category, and status", async () => {
    const organizer = await registerUser("org-filter@fpt.edu.vn", "Filter Org", "ORGANIZER");

    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({
        clubName: "F-Code",
        title: "Algorithms Bootcamp",
        category: "WORKSHOP",
        location: "Alpha 101",
        startsAt: "2026-12-20T10:00:00.000Z",
        capacity: 30,
        status: "PUBLISHED",
      });

    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({
        clubName: "JS Club",
        title: "Career Talkshow",
        category: "TALKSHOW",
        location: "Beta 202",
        startsAt: "2026-12-21T14:00:00.000Z",
        capacity: 100,
        status: "DRAFT",
      });

    const byClub = await request(app).get("/api/events").query({ club: "F-Code" });
    expect(byClub.status).toBe(200);
    expect(byClub.body).toHaveLength(1);
    expect(byClub.body[0].title).toBe("Algorithms Bootcamp");

    const byCategory = await request(app).get("/api/events").query({ category: "TALKSHOW" });
    expect(byCategory.status).toBe(200);
    expect(byCategory.body).toHaveLength(1);
    expect(byCategory.body[0].title).toBe("Career Talkshow");

    const byStatus = await request(app).get("/api/events").query({ status: "DRAFT" });
    expect(byStatus.status).toBe(200);
    expect(byStatus.body).toHaveLength(1);
    expect(byStatus.body[0].title).toBe("Career Talkshow");
  });

  it("enforces organizer ownership on PUT/DELETE and returns 404 for unknown id", async () => {
    const owner = await registerUser("owner-ev@fpt.edu.vn", "Owner Org", "ORGANIZER");
    const otherOrg = await registerUser("other-ev@fpt.edu.vn", "Other Org", "ORGANIZER");

    const createRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        clubName: "F-Code",
        title: "Original Title",
        category: "COMPETITION",
        location: "Hall A",
        startsAt: "2026-12-22T09:00:00.000Z",
        capacity: 40,
        status: "PUBLISHED",
      });
    const eventId = createRes.body.id as string;

    const nonOwnerPut = await request(app)
      .put(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${otherOrg.token}`)
      .send({ title: "Unauthorized Edit" });
    expect(nonOwnerPut.status).toBe(403);
    expect(nonOwnerPut.body).toHaveProperty("error");

    const nonOwnerDelete = await request(app)
      .delete(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${otherOrg.token}`);
    expect(nonOwnerDelete.status).toBe(403);
    expect(nonOwnerDelete.body).toHaveProperty("error");

    const ownerPut = await request(app)
      .put(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Updated Title", capacity: 60 });
    expect(ownerPut.status).toBe(200);
    expect(ownerPut.body).toMatchObject({
      title: "Updated Title",
      capacity: 60,
    });

    const ownerDelete = await request(app)
      .delete(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(ownerDelete.status).toBe(204);

    const unknownGet = await request(app).get(`/api/events/${eventId}`);
    expect(unknownGet.status).toBe(404);
    expect(unknownGet.body).toEqual({ error: "Event not found" });

    const unknownPut = await request(app)
      .put("/api/events/nonexistent-event-id")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Ghost" });
    expect(unknownPut.status).toBe(404);
    expect(unknownPut.body).toEqual({ error: "Event not found" });
  });
});
