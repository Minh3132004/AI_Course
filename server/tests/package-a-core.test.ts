import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { signToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { adminRouter } from "../src/routes/admin.js";
import { authRouter } from "../src/routes/auth.js";
import { clubsRouter } from "../src/routes/clubs.js";
import { eventsRouter } from "../src/routes/events.js";
import { meRouter } from "../src/routes/me.js";
import { resetDatabase } from "./test-db.js";

function createPackageATestApp() {
  const app = express();
  app.use(express.json({ limit: "100kb" }));
  app.use("/api/auth", authRouter);
  app.use("/api/me", meRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/clubs", clubsRouter);
  app.use("/api/events", eventsRouter);
  return app;
}

const app = createPackageATestApp();

async function registerUser(
  email: string,
  name: string,
  role: "MEMBER" | "ORGANIZER" = "MEMBER",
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

async function createAdminUser(
  email: string,
  name: string,
): Promise<{ token: string; userId: string }> {
  const registered = await registerUser(email, name, "ORGANIZER");
  const updated = await prisma.user.update({
    where: { id: registered.userId },
    data: { role: "ADMIN" },
  });
  const token = signToken({
    sub: updated.id,
    email: updated.email,
    name: updated.name,
    role: "ADMIN",
  });
  return { token, userId: updated.id };
}

async function createPublishedEvent(
  token: string,
  overrides: {
    title?: string;
    startsAt?: string;
    capacity?: number;
    clubName?: string;
  } = {},
): Promise<string> {
  const res = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send({
      clubName: overrides.clubName ?? "F-Code",
      title: overrides.title ?? "Core Test Workshop",
      category: "WORKSHOP",
      location: "Gamma 301",
      startsAt: overrides.startsAt ?? "2026-12-25T10:00:00.000Z",
      capacity: overrides.capacity ?? 5,
      status: "PUBLISHED",
    });
  expect(res.status).toBe(201);
  return res.body.id as string;
}

describe("Package A Core Backend (Domains 1, 2, 4)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  describe("Domain 1: Profile, Change Password, Organizer Upgrade & Admin Controls", () => {
    it("reads and updates profile, changes password, and validates wrong current password", async () => {
      const student = await registerUser("profile@fpt.edu.vn", "Student Profile", "MEMBER");

      const getRes = await request(app)
        .get("/api/me/profile")
        .set("Authorization", `Bearer ${student.token}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body).toMatchObject({
        email: "profile@fpt.edu.vn",
        name: "Student Profile",
        studentId: null,
        major: null,
        bio: "",
        isActive: true,
        organizerRequestStatus: "NONE",
      });
      expect(getRes.body).not.toHaveProperty("passwordHash");

      const putRes = await request(app)
        .put("/api/me/profile")
        .set("Authorization", `Bearer ${student.token}`)
        .send({
          name: "Minh Nguyen",
          studentId: "SE180123",
          major: "Software Engineering",
          bio: "Backend enthusiast",
        });
      expect(putRes.status).toBe(200);
      expect(putRes.body).toMatchObject({
        name: "Minh Nguyen",
        studentId: "SE180123",
        major: "Software Engineering",
        bio: "Backend enthusiast",
      });

      const badPw = await request(app)
        .post("/api/me/change-password")
        .set("Authorization", `Bearer ${student.token}`)
        .send({
          currentPassword: "wrong-password",
          newPassword: "newpassword456",
        });
      expect(badPw.status).toBe(400);
      expect(badPw.body).toEqual({ error: "Current password is incorrect" });

      const okPw = await request(app)
        .post("/api/me/change-password")
        .set("Authorization", `Bearer ${student.token}`)
        .send({
          currentPassword: "password123",
          newPassword: "newpassword456",
        });
      expect(okPw.status).toBe(200);

      const oldLogin = await request(app).post("/api/auth/login").send({
        email: "profile@fpt.edu.vn",
        password: "password123",
      });
      expect(oldLogin.status).toBe(401);

      const newLogin = await request(app).post("/api/auth/login").send({
        email: "profile@fpt.edu.vn",
        password: "newpassword456",
      });
      expect(newLogin.status).toBe(200);
    });

    it("supports organizer request workflow and admin approval with notification", async () => {
      const admin = await createAdminUser("admin-org@fpt.edu.vn", "Admin User");
      const member = await registerUser("member-up@fpt.edu.vn", "Member Upgrade", "MEMBER");
      const existingOrg = await registerUser("already-org@fpt.edu.vn", "Already Org", "ORGANIZER");

      // Non-admin blocked from admin endpoints
      const nonAdminUsers = await request(app)
        .get("/api/admin/users")
        .set("Authorization", `Bearer ${member.token}`);
      expect(nonAdminUsers.status).toBe(403);
      expect(nonAdminUsers.body).toEqual({ error: "Admin access required" });

      // Already organizer gets 400
      const alreadyOrgReq = await request(app)
        .post("/api/me/request-organizer")
        .set("Authorization", `Bearer ${existingOrg.token}`);
      expect(alreadyOrgReq.status).toBe(400);

      // Member requests upgrade
      const reqRes = await request(app)
        .post("/api/me/request-organizer")
        .set("Authorization", `Bearer ${member.token}`);
      expect(reqRes.status).toBe(200);
      expect(reqRes.body.organizerRequestStatus).toBe("PENDING");

      // Admin lists users without passwordHash
      const listRes = await request(app)
        .get("/api/admin/users")
        .set("Authorization", `Bearer ${admin.token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.length).toBeGreaterThanOrEqual(3);
      for (const user of listRes.body as Record<string, unknown>[]) {
        expect(user).not.toHaveProperty("passwordHash");
      }

      // Admin approves member
      const approveRes = await request(app)
        .patch(`/api/admin/users/${member.userId}/organizer-request`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ decision: "APPROVED" });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body).toMatchObject({
        id: member.userId,
        role: "ORGANIZER",
        organizerRequestStatus: "APPROVED",
      });

      const notifications = await prisma.notification.findMany({
        where: { userId: member.userId },
      });
      expect(notifications).toHaveLength(1);
      expect(notifications[0].title).toContain("Approved");

      // Upgraded user can now create a club (requireOrganizer reads live DB role)
      const clubRes = await request(app)
        .post("/api/clubs")
        .set("Authorization", `Bearer ${member.token}`)
        .send({ name: "Upgraded Club", code: "UPGC", description: "New club" });
      expect(clubRes.status).toBe(201);
    });

    it("prevents admin self-lock and blocks locked user on both login and authenticated requests", async () => {
      const admin = await createAdminUser("admin-lock@fpt.edu.vn", "Admin Lock");
      const target = await registerUser("target-lock@fpt.edu.vn", "Target User", "MEMBER");

      const selfLock = await request(app)
        .patch(`/api/admin/users/${admin.userId}/status`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ isActive: false });
      expect(selfLock.status).toBe(400);

      const lockRes = await request(app)
        .patch(`/api/admin/users/${target.userId}/status`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ isActive: false });
      expect(lockRes.status).toBe(200);
      expect(lockRes.body.isActive).toBe(false);

      const blockedAuth = await request(app)
        .get("/api/me/profile")
        .set("Authorization", `Bearer ${target.token}`);
      expect(blockedAuth.status).toBe(403);
      expect(blockedAuth.body).toEqual({ error: "Account is locked" });

      const blockedLogin = await request(app).post("/api/auth/login").send({
        email: "target-lock@fpt.edu.vn",
        password: "password123",
      });
      expect(blockedLogin.status).toBe(403);
      expect(blockedLogin.body).toEqual({ error: "Account is locked" });

      // Unlock restores access
      const unlockRes = await request(app)
        .patch(`/api/admin/users/${target.userId}/status`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ isActive: true });
      expect(unlockRes.status).toBe(200);

      const restored = await request(app)
        .get("/api/me/profile")
        .set("Authorization", `Bearer ${target.token}`);
      expect(restored.status).toBe(200);
    });
  });

  describe("Domain 2: Club Memberships, Announcements & Follows", () => {
    it("handles join, owner-only approval with notification, follow/unfollow, club metadata, and announcements", async () => {
      const owner = await registerUser("club-owner@fpt.edu.vn", "Club Owner", "ORGANIZER");
      const otherOrg = await registerUser("other-org@fpt.edu.vn", "Other Org", "ORGANIZER");
      const member = await registerUser("club-member@fpt.edu.vn", "Club Member", "MEMBER");
      const follower = await registerUser("club-follower@fpt.edu.vn", "Club Follower", "MEMBER");

      const createClubRes = await request(app)
        .post("/api/clubs")
        .set("Authorization", `Bearer ${owner.token}`)
        .send({
          name: "F-Code Community",
          code: "FCODECOM",
          description: "Coding club",
        });
      expect(createClubRes.status).toBe(201);
      const clubId = createClubRes.body.id as string;

      // Join club
      const joinRes = await request(app)
        .post(`/api/clubs/${clubId}/join`)
        .set("Authorization", `Bearer ${member.token}`)
        .send({ note: "Love algorithms" });
      expect(joinRes.status).toBe(201);
      expect(joinRes.body).toMatchObject({
        clubId,
        userId: member.userId,
        status: "PENDING",
        note: "Love algorithms",
      });
      const membershipId = joinRes.body.id as string;

      // Duplicate join returns 409
      const dupJoin = await request(app)
        .post(`/api/clubs/${clubId}/join`)
        .set("Authorization", `Bearer ${member.token}`)
        .send({});
      expect(dupJoin.status).toBe(409);

      // Non-owner cannot review membership (403)
      const forbiddenReview = await request(app)
        .patch(`/api/clubs/${clubId}/members/${membershipId}`)
        .set("Authorization", `Bearer ${otherOrg.token}`)
        .send({ status: "APPROVED", role: "CORE_TEAM" });
      expect(forbiddenReview.status).toBe(403);

      // Owner approves membership with CORE_TEAM role -> creates Notification
      const approveRes = await request(app)
        .patch(`/api/clubs/${clubId}/members/${membershipId}`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({ status: "APPROVED", role: "CORE_TEAM" });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body).toMatchObject({
        id: membershipId,
        status: "APPROVED",
        role: "CORE_TEAM",
      });

      const memberNotifs = await prisma.notification.findMany({
        where: { userId: member.userId },
      });
      expect(memberNotifs).toHaveLength(1);
      expect(memberNotifs[0].type).toBe("CLUB_MEMBERSHIP");

      // List members
      const membersRes = await request(app).get(`/api/clubs/${clubId}/members`);
      expect(membersRes.status).toBe(200);
      expect(membersRes.body).toHaveLength(1);

      // Follow club
      const followRes = await request(app)
        .post(`/api/clubs/${clubId}/follow`)
        .set("Authorization", `Bearer ${follower.token}`);
      expect(followRes.status).toBe(201);
      expect(followRes.body).toMatchObject({
        clubId,
        following: true,
        followerCount: 1,
      });

      // GET /api/clubs & GET /api/clubs/:id include followerCount, approvedMemberCount, isFollowing, myMembershipStatus
      const clubDetailForFollower = await request(app)
        .get(`/api/clubs/${clubId}`)
        .set("Authorization", `Bearer ${follower.token}`);
      expect(clubDetailForFollower.status).toBe(200);
      expect(clubDetailForFollower.body).toMatchObject({
        followerCount: 1,
        approvedMemberCount: 1,
        isFollowing: true,
        myMembershipStatus: null,
      });

      const clubListForMember = await request(app)
        .get("/api/clubs")
        .set("Authorization", `Bearer ${member.token}`);
      expect(clubListForMember.status).toBe(200);
      expect(clubListForMember.body[0]).toMatchObject({
        followerCount: 1,
        approvedMemberCount: 1,
        isFollowing: false,
        myMembershipStatus: "APPROVED",
      });

      // Announcements: non-owner blocked (403)
      const forbiddenAnn = await request(app)
        .post(`/api/clubs/${clubId}/announcements`)
        .set("Authorization", `Bearer ${otherOrg.token}`)
        .send({ title: "Hack", content: "Nope" });
      expect(forbiddenAnn.status).toBe(403);

      // Owner creates announcement -> notifies followers
      const createAnn = await request(app)
        .post(`/api/clubs/${clubId}/announcements`)
        .set("Authorization", `Bearer ${owner.token}`)
        .send({
          title: "Weekly Coding Night",
          content: "Meet at Room 301 Friday 18:00",
          pinned: true,
        });
      expect(createAnn.status).toBe(201);
      expect(createAnn.body).toMatchObject({
        title: "Weekly Coding Night",
        pinned: true,
      });
      const announcementId = createAnn.body.id as string;

      const followerNotifs = await prisma.notification.findMany({
        where: { userId: follower.userId },
      });
      expect(followerNotifs).toHaveLength(1);
      expect(followerNotifs[0].type).toBe("CLUB_ANNOUNCEMENT");

      // List announcements
      const listAnn = await request(app).get(`/api/clubs/${clubId}/announcements`);
      expect(listAnn.status).toBe(200);
      expect(listAnn.body).toHaveLength(1);

      // Delete announcement: non-owner 403, owner 204
      const forbiddenDel = await request(app)
        .delete(`/api/clubs/${clubId}/announcements/${announcementId}`)
        .set("Authorization", `Bearer ${otherOrg.token}`);
      expect(forbiddenDel.status).toBe(403);

      const ownerDel = await request(app)
        .delete(`/api/clubs/${clubId}/announcements/${announcementId}`)
        .set("Authorization", `Bearer ${owner.token}`);
      expect(ownerDel.status).toBe(204);

      // Unfollow club
      const unfollowRes = await request(app)
        .delete(`/api/clubs/${clubId}/follow`)
        .set("Authorization", `Bearer ${follower.token}`);
      expect(unfollowRes.status).toBe(200);
      expect(unfollowRes.body).toMatchObject({
        following: false,
        followerCount: 0,
      });
    });
  });

  describe("Domain 4: Waitlist Auto-Promotion, QR Ticket Check-In & Schedule Conflict", () => {
    it("supports waitlist join, FIFO auto-promotion on cancel with notification, and QR check-in", async () => {
      const org = await registerUser("org-wl@fpt.edu.vn", "Waitlist Org", "ORGANIZER");
      const otherOrg = await registerUser("other-wl@fpt.edu.vn", "Other WL Org", "ORGANIZER");
      const eventId = await createPublishedEvent(org.token, {
        title: "AI Summit",
        capacity: 5,
        startsAt: "2026-12-26T09:00:00.000Z",
      });

      const students = await Promise.all(
        [1, 2, 3, 4, 5, 6, 7].map((n) =>
          registerUser(`wl-s${n}@fpt.edu.vn`, `WL Student ${n}`, "MEMBER"),
        ),
      );

      // Fill all 5 seats
      const activeRegs = [];
      for (let i = 0; i < 5; i += 1) {
        const res = await request(app)
          .post(`/api/events/${eventId}/register`)
          .set("Authorization", `Bearer ${students[i].token}`);
        expect(res.status).toBe(201);
        activeRegs.push(res.body);
      }

      // 6th student without joinWaitlist gets 409 Event is full
      const fullErr = await request(app)
        .post(`/api/events/${eventId}/register`)
        .set("Authorization", `Bearer ${students[5].token}`);
      expect(fullErr.status).toBe(409);
      expect(fullErr.body).toEqual({ error: "Event is full" });

      // 6th and 7th join waitlist
      const wl1 = await request(app)
        .post(`/api/events/${eventId}/register`)
        .set("Authorization", `Bearer ${students[5].token}`)
        .send({ joinWaitlist: true });
      expect(wl1.status).toBe(201);
      expect(wl1.body.status).toBe("WAITLIST");
      const wl1Ticket = wl1.body.ticketCode as string;

      const wl2 = await request(app)
        .post(`/api/events/${eventId}/register`)
        .set("Authorization", `Bearer ${students[6].token}`)
        .send({ joinWaitlist: true });
      expect(wl2.status).toBe(201);
      expect(wl2.body.status).toBe("WAITLIST");

      // QR check-in rejects waitlisted ticket (400), non-organizer (403), unknown ticket (404)
      const qrWaitlist = await request(app)
        .post(`/api/events/${eventId}/checkin-qr`)
        .set("Authorization", `Bearer ${org.token}`)
        .send({ ticketCode: wl1Ticket });
      expect(qrWaitlist.status).toBe(400);

      const qrForbidden = await request(app)
        .post(`/api/events/${eventId}/checkin-qr`)
        .set("Authorization", `Bearer ${otherOrg.token}`)
        .send({ ticketCode: activeRegs[0].ticketCode as string });
      expect(qrForbidden.status).toBe(403);

      const qrNotFound = await request(app)
        .post(`/api/events/${eventId}/checkin-qr`)
        .set("Authorization", `Bearer ${org.token}`)
        .send({ ticketCode: "nonexistent-ticket-code" });
      expect(qrNotFound.status).toBe(404);
      expect(qrNotFound.body).toEqual({ error: "Ticket not found for this event" });

      // Valid QR check-in returns CHECKED_IN with user info
      const qrOk = await request(app)
        .post(`/api/events/${eventId}/checkin-qr`)
        .set("Authorization", `Bearer ${org.token}`)
        .send({ ticketCode: activeRegs[0].ticketCode as string });
      expect(qrOk.status).toBe(200);
      expect(qrOk.body).toMatchObject({
        status: "CHECKED_IN",
        user: {
          id: students[0].userId,
          name: "WL Student 1",
          email: "wl-s1@fpt.edu.vn",
        },
      });

      // Student 2 cancels -> Student 6 (oldest WAITLIST) auto-promoted to REGISTERED + notified, event remains FULL
      const cancelRes = await request(app)
        .delete(`/api/events/${eventId}/register`)
        .set("Authorization", `Bearer ${students[1].token}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body).toMatchObject({
        status: "CANCELLED",
        registeredCount: 5,
        eventStatus: "FULL",
      });

      const promotedReg = await prisma.eventRegistration.findUnique({
        where: {
          eventId_userId: { eventId, userId: students[5].userId },
        },
      });
      expect(promotedReg?.status).toBe("REGISTERED");

      const promoNotifs = await prisma.notification.findMany({
        where: { userId: students[5].userId },
      });
      expect(promoNotifs).toHaveLength(1);
      expect(promoNotifs[0].title).toBe("Seat Available!");
      expect(promoNotifs[0].message).toBe("You were promoted from the waitlist for AI Summit");

      // Student 7 cancels their WAITLIST spot -> succeeds without changing activeCount
      const cancelWl = await request(app)
        .delete(`/api/events/${eventId}/register`)
        .set("Authorization", `Bearer ${students[6].token}`);
      expect(cancelWl.status).toBe(200);
      expect(cancelWl.body).toMatchObject({
        status: "CANCELLED",
        registeredCount: 5,
        eventStatus: "FULL",
      });

      // Now Student 3 cancels with empty waitlist -> event reopens to PUBLISHED
      const reopenCancel = await request(app)
        .delete(`/api/events/${eventId}/register`)
        .set("Authorization", `Bearer ${students[2].token}`);
      expect(reopenCancel.status).toBe(200);
      expect(reopenCancel.body).toMatchObject({
        status: "CANCELLED",
        registeredCount: 4,
        eventStatus: "PUBLISHED",
      });
    });

    it("blocks overlapping event registration within +/- 90 minutes with 409 and allows non-overlapping", async () => {
      const org = await registerUser("org-sched@fpt.edu.vn", "Sched Org", "ORGANIZER");
      const student = await registerUser("student-sched@fpt.edu.vn", "Sched Student", "MEMBER");

      const ev1 = await createPublishedEvent(org.token, {
        title: "Morning Talk",
        startsAt: "2026-12-27T10:00:00.000Z",
      });
      const evOverlap = await createPublishedEvent(org.token, {
        title: "Overlapping Talk",
        startsAt: "2026-12-27T11:00:00.000Z",
      });
      const evLater = await createPublishedEvent(org.token, {
        title: "Afternoon Talk",
        startsAt: "2026-12-27T14:00:00.000Z",
      });

      const reg1 = await request(app)
        .post(`/api/events/${ev1}/register`)
        .set("Authorization", `Bearer ${student.token}`);
      expect(reg1.status).toBe(201);

      const regConflict = await request(app)
        .post(`/api/events/${evOverlap}/register`)
        .set("Authorization", `Bearer ${student.token}`);
      expect(regConflict.status).toBe(409);
      expect(regConflict.body).toEqual({
        error: "Schedule conflict with another registered event",
      });

      const regOk = await request(app)
        .post(`/api/events/${evLater}/register`)
        .set("Authorization", `Bearer ${student.token}`);
      expect(regOk.status).toBe(201);
    });
  });
});
