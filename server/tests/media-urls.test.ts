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

describe("Visual media URLs (Event.coverImageUrl, Club.bannerImageUrl, User.avatarUrl)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("saves and updates avatarUrl with relative /images/... and https:// URLs and clears on empty string", async () => {
    const member = await registerUser("avatar-user@fpt.edu.vn", "Avatar Student", "MEMBER");

    const setRelative = await request(app)
      .put("/api/me/profile")
      .set("Authorization", `Bearer ${member.token}`)
      .send({ avatarUrl: "/images/hero-campus.jpg" });

    expect(setRelative.status).toBe(200);
    expect(setRelative.body.avatarUrl).toBe("/images/hero-campus.jpg");

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${member.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.avatarUrl).toBe("/images/hero-campus.jpg");

    const setHttps = await request(app)
      .put("/api/me/profile")
      .set("Authorization", `Bearer ${member.token}`)
      .send({ avatarUrl: "https://cdn.clubhub.example/avatars/student.jpg" });

    expect(setHttps.status).toBe(200);
    expect(setHttps.body.avatarUrl).toBe("https://cdn.clubhub.example/avatars/student.jpg");

    const clearAvatar = await request(app)
      .put("/api/me/profile")
      .set("Authorization", `Bearer ${member.token}`)
      .send({ avatarUrl: "" });

    expect(clearAvatar.status).toBe(200);
    expect(clearAvatar.body.avatarUrl).toBeNull();
  });

  it("saves bannerImageUrl on clubs and coverImageUrl on events with /images/... and https:// URLs", async () => {
    const organizer = await registerUser("media-org@fpt.edu.vn", "Media Org", "ORGANIZER");

    const avatarRes = await request(app)
      .put("/api/me/profile")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ avatarUrl: "/images/club-creative.jpg" });
    expect(avatarRes.status).toBe(200);

    const clubRes = await request(app)
      .post("/api/clubs")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({
        name: "F-Code",
        code: "FCODE",
        description: "Engineering club",
        bannerImageUrl: "/images/club-tech.jpg",
      });

    expect(clubRes.status).toBe(201);
    expect(clubRes.body.bannerImageUrl).toBe("/images/club-tech.jpg");
    const clubId = clubRes.body.id as string;

    const eventRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({
        clubName: "F-Code",
        clubId,
        title: "React & AI Agents Workshop",
        category: "WORKSHOP",
        location: "Alpha 302",
        startsAt: "2026-12-20T10:00:00.000Z",
        capacity: 45,
        coverImageUrl: "/images/event-workshop.jpg",
      });

    expect(eventRes.status).toBe(201);
    expect(eventRes.body.coverImageUrl).toBe("/images/event-workshop.jpg");
    expect(eventRes.body.club.bannerImageUrl).toBe("/images/club-tech.jpg");
    expect(eventRes.body.organizer.avatarUrl).toBe("/images/club-creative.jpg");
    const eventId = eventRes.body.id as string;

    const updateClubRes = await request(app)
      .put(`/api/clubs/${clubId}`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ bannerImageUrl: "https://cdn.clubhub.example/banners/fcode.jpg" });
    expect(updateClubRes.status).toBe(200);
    expect(updateClubRes.body.bannerImageUrl).toBe(
      "https://cdn.clubhub.example/banners/fcode.jpg",
    );

    const updateEventRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ coverImageUrl: "https://cdn.clubhub.example/events/agents.jpg" });
    expect(updateEventRes.status).toBe(200);
    expect(updateEventRes.body.coverImageUrl).toBe(
      "https://cdn.clubhub.example/events/agents.jpg",
    );

    const getEventRes = await request(app).get(`/api/events/${eventId}`);
    expect(getEventRes.status).toBe(200);
    expect(getEventRes.body.coverImageUrl).toBe(
      "https://cdn.clubhub.example/events/agents.jpg",
    );
    expect(getEventRes.body.club.bannerImageUrl).toBe(
      "https://cdn.clubhub.example/banners/fcode.jpg",
    );

    const getClubRes = await request(app).get(`/api/clubs/${clubId}`);
    expect(getClubRes.status).toBe(200);
    expect(getClubRes.body.bannerImageUrl).toBe(
      "https://cdn.clubhub.example/banners/fcode.jpg",
    );
    expect(getClubRes.body.events[0].coverImageUrl).toBe(
      "https://cdn.clubhub.example/events/agents.jpg",
    );

    const clearCoverRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ coverImageUrl: "" });
    expect(clearCoverRes.status).toBe(200);
    expect(clearCoverRes.body.coverImageUrl).toBeNull();
  });

  it("rejects javascript:, data:, http:, and path traversal URLs with HTTP 400", async () => {
    const organizer = await registerUser("xss-org@fpt.edu.vn", "XSS Guard Org", "ORGANIZER");

    const unsafeUrls = [
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:image/svg+xml,<svg onload=alert(1)>",
      "http://example.com/insecure.jpg",
      "/images/../secret.jpg",
      "/etc/passwd",
      `https://example.com/${"a".repeat(500)}.jpg`,
    ];

    for (const badUrl of unsafeUrls) {
      const profileRes = await request(app)
        .put("/api/me/profile")
        .set("Authorization", `Bearer ${organizer.token}`)
        .send({ avatarUrl: badUrl });
      expect(profileRes.status).toBe(400);
      expect(typeof profileRes.body.error).toBe("string");

      const clubRes = await request(app)
        .post("/api/clubs")
        .set("Authorization", `Bearer ${organizer.token}`)
        .send({
          name: "Bad Media Club",
          code: "BAD",
          bannerImageUrl: badUrl,
        });
      expect(clubRes.status).toBe(400);
      expect(typeof clubRes.body.error).toBe("string");

      const eventRes = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${organizer.token}`)
        .send({
          clubName: "F-Code",
          title: "Unsafe Cover Event",
          category: "WORKSHOP",
          location: "Alpha 101",
          startsAt: "2026-12-20T10:00:00.000Z",
          capacity: 30,
          coverImageUrl: badUrl,
        });
      expect(eventRes.status).toBe(400);
      expect(typeof eventRes.body.error).toBe("string");
    }
  });
});
