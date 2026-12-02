import express, { type NextFunction, type Request, type Response } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { analyticsRouter } from "../src/routes/analytics.js";
import { authRouter } from "../src/routes/auth.js";
import { bookmarksRouter } from "../src/routes/bookmarks.js";
import { clubsRouter } from "../src/routes/clubs.js";
import { createEngagementRouter } from "../src/routes/engagement.js";
import { eventsRouter } from "../src/routes/events.js";
import { notificationsRouter } from "../src/routes/notifications.js";
import { createNotification } from "../src/services/notifications-service.js";
import { resetDatabase } from "./test-db.js";

function createTestApp() {
  const app = express();
  app.use(express.json({ limit: "100kb" }));
  app.use("/api/auth", authRouter);
  app.use("/api/clubs", clubsRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/events", createEngagementRouter((_req, _res, next) => next()));
  app.use("/api/bookmarks", bookmarksRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/analytics", analyticsRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ error: "Invalid JSON body" });
      return;
    }
    res.status(500).json({ error: "Internal error" });
  });

  return app;
}

const app = createTestApp();

const ORIGINAL_ENV = {
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  AI_PROVIDER: process.env.AI_PROVIDER,
};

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

async function createTestEvent(
  token: string,
  overrides: Partial<{
    clubName: string;
    clubId: string;
    title: string;
    category: "WORKSHOP" | "TALKSHOW" | "COMPETITION" | "SOCIAL";
    location: string;
    startsAt: string;
    capacity: number;
    status: "DRAFT" | "PUBLISHED" | "FULL" | "CLOSED" | "COMPLETED";
    description: string;
  }> = {},
): Promise<string> {
  const res = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send({
      clubName: overrides.clubName ?? "F-Code",
      ...(overrides.clubId ? { clubId: overrides.clubId } : {}),
      title: overrides.title ?? "Engagement Test Workshop",
      category: overrides.category ?? "WORKSHOP",
      location: overrides.location ?? "Alpha Room 302",
      startsAt: overrides.startsAt ?? "2026-12-25T14:00:00.000Z",
      capacity: overrides.capacity ?? 40,
      status: overrides.status ?? "PUBLISHED",
      description:
        overrides.description ??
        "Hands-on workshop testing bookmarks, Q&A comments, feedback ratings, and organizer broadcasts.",
    });
  expect(res.status).toBe(201);
  return res.body.id as string;
}

describe("Package A Part 2: Engagement, Notifications & Analytics", () => {
  beforeEach(async () => {
    await resetDatabase();
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    process.env.AI_PROVIDER = "auto";
  }, 30_000);

  afterEach(() => {
    vi.restoreAllMocks();
    if (ORIGINAL_ENV.ANTHROPIC_API_KEY === undefined) {
      delete process.env.ANTHROPIC_API_KEY;
    } else {
      process.env.ANTHROPIC_API_KEY = ORIGINAL_ENV.ANTHROPIC_API_KEY;
    }
    if (ORIGINAL_ENV.OPENAI_API_KEY === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = ORIGINAL_ENV.OPENAI_API_KEY;
    }
    if (ORIGINAL_ENV.AI_PROVIDER === undefined) {
      delete process.env.AI_PROVIDER;
    } else {
      process.env.AI_PROVIDER = ORIGINAL_ENV.AI_PROVIDER;
    }
  });

  it("supports event bookmarking, listing /api/bookmarks with registeredCount, and removal", async () => {
    const organizer = await registerUser("bm-org@fpt.edu.vn", "BM Org", "ORGANIZER");
    const student = await registerUser("bm-stu@fpt.edu.vn", "BM Student", "MEMBER");
    const eventId = await createTestEvent(organizer.token, {
      title: "Bookmarked Prisma Lab",
    });

    const regRes = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${student.token}`);
    expect(regRes.status).toBe(201);

    const unauthBookmarks = await request(app).get("/api/bookmarks");
    expect(unauthBookmarks.status).toBe(401);

    const addRes = await request(app)
      .post(`/api/events/${eventId}/bookmark`)
      .set("Authorization", `Bearer ${student.token}`);
    expect(addRes.status).toBe(201);
    expect(addRes.body).toMatchObject({
      eventId,
      userId: student.userId,
      bookmarked: true,
    });

    // Idempotent repeat bookmark
    const repeatRes = await request(app)
      .post(`/api/events/${eventId}/bookmark`)
      .set("Authorization", `Bearer ${student.token}`);
    expect(repeatRes.status).toBe(201);

    const listRes = await request(app)
      .get("/api/bookmarks")
      .set("Authorization", `Bearer ${student.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0]).toMatchObject({
      id: eventId,
      title: "Bookmarked Prisma Lab",
      registeredCount: 1,
      isRegistered: true,
      isBookmarked: true,
    });

    const removeRes = await request(app)
      .delete(`/api/events/${eventId}/bookmark`)
      .set("Authorization", `Bearer ${student.token}`);
    expect(removeRes.status).toBe(200);
    expect(removeRes.body).toEqual({
      eventId,
      bookmarked: false,
      removed: true,
    });

    const afterRemove = await request(app)
      .get("/api/bookmarks")
      .set("Authorization", `Bearer ${student.token}`);
    expect(afterRemove.status).toBe(200);
    expect(afterRemove.body).toHaveLength(0);

    const missingEventRes = await request(app)
      .post("/api/events/nonexistent-id/bookmark")
      .set("Authorization", `Bearer ${student.token}`);
    expect(missingEventRes.status).toBe(404);
  });

  it("supports event Q&A comments and enforces delete authorization (author or organizer only)", async () => {
    const organizer = await registerUser("qa-org@fpt.edu.vn", "QA Org", "ORGANIZER");
    const author = await registerUser("qa-author@fpt.edu.vn", "QA Author", "MEMBER");
    const outsider = await registerUser("qa-outsider@fpt.edu.vn", "QA Outsider", "MEMBER");
    const eventId = await createTestEvent(organizer.token);

    const invalidComment = await request(app)
      .post(`/api/events/${eventId}/comments`)
      .set("Authorization", `Bearer ${author.token}`)
      .send({ content: "   " });
    expect(invalidComment.status).toBe(400);

    const firstPost = await request(app)
      .post(`/api/events/${eventId}/comments`)
      .set("Authorization", `Bearer ${author.token}`)
      .send({ content: "Will slides be shared after the session?" });
    expect(firstPost.status).toBe(201);
    expect(firstPost.body).toMatchObject({
      eventId,
      userId: author.userId,
      content: "Will slides be shared after the session?",
    });
    expect(firstPost.body.user).not.toHaveProperty("passwordHash");

    const secondPost = await request(app)
      .post(`/api/events/${eventId}/comments`)
      .set("Authorization", `Bearer ${author.token}`)
      .send({ content: "Is laptop required?" });
    expect(secondPost.status).toBe(201);

    const listRes = await request(app).get(`/api/events/${eventId}/comments`);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(2);

    // Outsider cannot delete author's comment -> 403
    const forbiddenDelete = await request(app)
      .delete(`/api/events/${eventId}/comments/${firstPost.body.id as string}`)
      .set("Authorization", `Bearer ${outsider.token}`);
    expect(forbiddenDelete.status).toBe(403);
    expect(forbiddenDelete.body).toHaveProperty("error");

    // Author can delete own comment -> 200
    const authorDelete = await request(app)
      .delete(`/api/events/${eventId}/comments/${firstPost.body.id as string}`)
      .set("Authorization", `Bearer ${author.token}`);
    expect(authorDelete.status).toBe(200);
    expect(authorDelete.body).toEqual({
      deleted: true,
      id: firstPost.body.id,
    });

    // Event organizer can moderate/delete any comment -> 200
    const organizerDelete = await request(app)
      .delete(`/api/events/${eventId}/comments/${secondPost.body.id as string}`)
      .set("Authorization", `Bearer ${organizer.token}`);
    expect(organizerDelete.status).toBe(200);

    const afterDeletes = await request(app).get(`/api/events/${eventId}/comments`);
    expect(afterDeletes.status).toBe(200);
    expect(afterDeletes.body).toHaveLength(0);

    const missingDelete = await request(app)
      .delete(`/api/events/${eventId}/comments/nonexistent-comment`)
      .set("Authorization", `Bearer ${organizer.token}`);
    expect(missingDelete.status).toBe(404);
  });

  it("handles 1-5 star feedback upsert, validation, and average/breakdown calculation", async () => {
    const organizer = await registerUser("fb-org@fpt.edu.vn", "FB Org", "ORGANIZER");
    const student1 = await registerUser("fb-s1@fpt.edu.vn", "Student One", "MEMBER");
    const student2 = await registerUser("fb-s2@fpt.edu.vn", "Student Two", "MEMBER");
    const student3 = await registerUser("fb-s3@fpt.edu.vn", "Student Three", "MEMBER");
    const eventId = await createTestEvent(organizer.token);

    const invalidRatingLow = await request(app)
      .post(`/api/events/${eventId}/feedback`)
      .set("Authorization", `Bearer ${student1.token}`)
      .send({ rating: 0, comment: "Invalid low" });
    expect(invalidRatingLow.status).toBe(400);

    const invalidRatingHigh = await request(app)
      .post(`/api/events/${eventId}/feedback`)
      .set("Authorization", `Bearer ${student1.token}`)
      .send({ rating: 6, comment: "Invalid high" });
    expect(invalidRatingHigh.status).toBe(400);

    const s1Initial = await request(app)
      .post(`/api/events/${eventId}/feedback`)
      .set("Authorization", `Bearer ${student1.token}`)
      .send({ rating: 3, comment: "Initial impression" });
    expect(s1Initial.status).toBe(201);

    // Upsert updates student1 rating from 3 -> 5
    const s1Updated = await request(app)
      .post(`/api/events/${eventId}/feedback`)
      .set("Authorization", `Bearer ${student1.token}`)
      .send({ rating: 5, comment: "Great hands-on lab!" });
    expect(s1Updated.status).toBe(201);
    expect(s1Updated.body.rating).toBe(5);

    await request(app)
      .post(`/api/events/${eventId}/feedback`)
      .set("Authorization", `Bearer ${student2.token}`)
      .send({ rating: 4, comment: "Helpful mentors." });

    await request(app)
      .post(`/api/events/${eventId}/feedback`)
      .set("Authorization", `Bearer ${student3.token}`)
      .send({ rating: 3, comment: "Room Wi-Fi was slightly slow." });

    const listRes = await request(app).get(`/api/events/${eventId}/feedback`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.totalCount).toBe(3);
    expect(listRes.body.averageRating).toBe(4);
    expect(listRes.body.ratingBreakdown).toEqual({
      1: 0,
      2: 0,
      3: 1,
      4: 1,
      5: 1,
    });
    expect(listRes.body.items).toHaveLength(3);
    expect(listRes.body.items[0].user).not.toHaveProperty("passwordHash");
  });

  it("enforces AI feedback summary auth (403), empty feedback guard (400), local summary (200), and upstream failure (502)", async () => {
    const organizer = await registerUser("aifb-org@fpt.edu.vn", "AI Org", "ORGANIZER");
    const student = await registerUser("aifb-stu@fpt.edu.vn", "AI Student", "MEMBER");
    const eventId = await createTestEvent(organizer.token, {
      title: "AI Summary Target Event",
    });

    // Non-organizer -> 403
    const forbiddenRes = await request(app)
      .post(`/api/events/${eventId}/ai-feedback-summary`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({});
    expect(forbiddenRes.status).toBe(403);

    // 0 feedbacks -> 400
    const emptyRes = await request(app)
      .post(`/api/events/${eventId}/ai-feedback-summary`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({});
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body).toEqual({
      error: "At least 1 feedback submission is required to generate a summary",
    });

    // Add feedbacks
    await request(app)
      .post(`/api/events/${eventId}/feedback`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({ rating: 5, comment: "Clear examples and awesome Q&A session." });

    await request(app)
      .post(`/api/events/${eventId}/feedback`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ rating: 4, comment: "Could use more time for final demo." });

    // Local template summary -> 200
    const summaryRes = await request(app)
      .post(`/api/events/${eventId}/ai-feedback-summary`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({});
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body).toMatchObject({
      averageRating: 4.5,
      totalFeedbacks: 2,
      sentiment: "positive",
      provider: "local-template",
    });
    expect(Array.isArray(summaryRes.body.strengths)).toBe(true);
    expect(summaryRes.body.strengths.length).toBeGreaterThan(0);
    expect(Array.isArray(summaryRes.body.improvements)).toBe(true);
    expect(summaryRes.body.improvements.length).toBeGreaterThan(0);
    expect(typeof summaryRes.body.summary).toBe("string");
    expect(Number.isNaN(Date.parse(summaryRes.body.generatedAt as string))).toBe(false);

    // Upstream failure -> 502
    process.env.OPENAI_API_KEY = "test-openai-key";
    process.env.AI_PROVIDER = "auto";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "upstream_down" }), { status: 503 }),
    );

    const upstreamFail = await request(app)
      .post(`/api/events/${eventId}/ai-feedback-summary`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({});
    expect(upstreamFail.status).toBe(502);
    expect(upstreamFail.body).toHaveProperty("error");
  });

  it("supports organizer broadcast and in-app notification read / read-all workflows", async () => {
    const organizer = await registerUser("notif-org@fpt.edu.vn", "Notif Org", "ORGANIZER");
    const student1 = await registerUser("notif-s1@fpt.edu.vn", "Notif S1", "MEMBER");
    const student2 = await registerUser("notif-s2@fpt.edu.vn", "Notif S2", "MEMBER");
    const cancelledStudent = await registerUser(
      "notif-cancel@fpt.edu.vn",
      "Cancelled S3",
      "MEMBER",
    );
    const eventId = await createTestEvent(organizer.token);

    // Register all 3, check in student1, cancel cancelledStudent
    const reg1 = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${student1.token}`);
    expect(reg1.status).toBe(201);

    await request(app)
      .patch(`/api/events/${eventId}/registrations/${reg1.body.id as string}/checkin`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ checkedIn: true });

    await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${student2.token}`);

    await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${cancelledStudent.token}`);
    await request(app)
      .delete(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${cancelledStudent.token}`);

    // Non-organizer broadcast -> 403
    const forbiddenBroadcast = await request(app)
      .post(`/api/events/${eventId}/broadcast`)
      .set("Authorization", `Bearer ${student1.token}`)
      .send({ title: "Unauthorized", message: "Should fail" });
    expect(forbiddenBroadcast.status).toBe(403);

    // Organizer broadcast -> 200 sentCount: 2 (excludes cancelled)
    const broadcastRes = await request(app)
      .post(`/api/events/${eventId}/broadcast`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({
        title: "Room Change Notice",
        message: "We moved to Alpha Building Room 305.",
      });
    expect(broadcastRes.status).toBe(200);
    expect(broadcastRes.body).toEqual({ sentCount: 2 });

    // Create one extra notification for student1 so we can test read + read-all
    const extraNotif = await createNotification({
      userId: student1.userId,
      type: "REMINDER",
      title: "Event Starts Tomorrow",
      message: "Bring your student ID for check-in.",
      link: `/events/${eventId}`,
    });

    // Student1 sees 2 unread notifications
    const s1Notifs = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${student1.token}`);
    expect(s1Notifs.status).toBe(200);
    expect(s1Notifs.body.unreadCount).toBe(2);
    expect(s1Notifs.body.notifications).toHaveLength(2);

    // Student2 cannot mark student1's notification read -> 404
    const wrongUserRead = await request(app)
      .patch(`/api/notifications/${extraNotif.id}/read`)
      .set("Authorization", `Bearer ${student2.token}`);
    expect(wrongUserRead.status).toBe(404);

    // Student1 marks 1 notification read
    const markOne = await request(app)
      .patch(`/api/notifications/${extraNotif.id}/read`)
      .set("Authorization", `Bearer ${student1.token}`);
    expect(markOne.status).toBe(200);
    expect(markOne.body.read).toBe(true);

    const afterOneRead = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${student1.token}`);
    expect(afterOneRead.status).toBe(200);
    expect(afterOneRead.body.unreadCount).toBe(1);

    // Student1 marks all remaining notifications read
    const markAll = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${student1.token}`);
    expect(markAll.status).toBe(200);
    expect(markAll.body).toEqual({ updatedCount: 1 });

    const afterReadAll = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${student1.token}`);
    expect(afterReadAll.status).toBe(200);
    expect(afterReadAll.body.unreadCount).toBe(0);

    // Cancelled student received 0 notifications
    const cancelledNotifs = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${cancelledStudent.token}`);
    expect(cancelledNotifs.status).toBe(200);
    expect(cancelledNotifs.body.notifications).toHaveLength(0);
  });

  it("returns accurate campus analytics overview from GET /api/analytics/overview", async () => {
    const organizer = await registerUser("ana-org@fpt.edu.vn", "Analytics Org", "ORGANIZER");
    const student1 = await registerUser("ana-s1@fpt.edu.vn", "Analytics S1", "MEMBER");
    const student2 = await registerUser("ana-s2@fpt.edu.vn", "Analytics S2", "MEMBER");

    const club1Res = await request(app)
      .post("/api/clubs")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ name: "F-Code", code: "FCODE", description: "Coding club" });
    expect(club1Res.status).toBe(201);
    const club1Id = club1Res.body.id as string;

    const club2Res = await request(app)
      .post("/api/clubs")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ name: "F-Media", code: "FMEDIA", description: "Media club" });
    expect(club2Res.status).toBe(201);
    const club2Id = club2Res.body.id as string;

    const ev1 = await createTestEvent(organizer.token, {
      clubName: "F-Code",
      clubId: club1Id,
      title: "Workshop 1",
      category: "WORKSHOP",
      status: "PUBLISHED",
    });
    const ev2 = await createTestEvent(organizer.token, {
      clubName: "F-Code",
      clubId: club1Id,
      title: "Hackathon 1",
      category: "COMPETITION",
      status: "COMPLETED",
    });
    await createTestEvent(organizer.token, {
      clubName: "F-Media",
      clubId: club2Id,
      title: "Photo Walk",
      category: "WORKSHOP",
      status: "DRAFT",
    });

    // Registrations: 2 active (1 checked-in) -> checkInRate = 50
    const reg1 = await request(app)
      .post(`/api/events/${ev1}/register`)
      .set("Authorization", `Bearer ${student1.token}`);
    await request(app)
      .patch(`/api/events/${ev1}/registrations/${reg1.body.id as string}/checkin`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ checkedIn: true });

    await request(app)
      .post(`/api/events/${ev1}/register`)
      .set("Authorization", `Bearer ${student2.token}`);

    // Cancelled registration should not count in active registrations
    await prisma.eventRegistration.create({
      data: { eventId: ev2, userId: student2.userId, status: "CANCELLED" },
    });

    // Club follows and approved/pending memberships
    await prisma.clubFollow.create({
      data: { clubId: club1Id, userId: student1.userId },
    });
    await prisma.clubFollow.create({
      data: { clubId: club1Id, userId: student2.userId },
    });
    await prisma.clubMembership.create({
      data: { clubId: club1Id, userId: student1.userId, status: "APPROVED" },
    });
    await prisma.clubMembership.create({
      data: { clubId: club1Id, userId: student2.userId, status: "PENDING" },
    });

    const res = await request(app).get("/api/analytics/overview");
    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({
      clubs: 2,
      events: 3,
      users: 3,
      registrations: 2,
      checkedIn: 1,
      checkInRate: 50,
    });

    expect(res.body.eventsByCategory).toEqual([
      { category: "WORKSHOP", count: 2 },
      { category: "COMPETITION", count: 1 },
    ]);

    expect(res.body.eventsByStatus).toEqual([
      { status: "COMPLETED", count: 1 },
      { status: "DRAFT", count: 1 },
      { status: "PUBLISHED", count: 1 },
    ]);

    expect(res.body.topClubs[0]).toEqual({
      id: club1Id,
      name: "F-Code",
      code: "FCODE",
      category: "TECH",
      eventCount: 2,
      followerCount: 2,
      memberCount: 1,
    });
    expect(res.body.topClubs[1]).toEqual({
      id: club2Id,
      name: "F-Media",
      code: "FMEDIA",
      category: "TECH",
      eventCount: 1,
      followerCount: 0,
      memberCount: 0,
    });
  });
});
