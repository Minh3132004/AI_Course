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

async function createPublishedEvent(token: string, capacity = 10): Promise<string> {
  const res = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send({
      clubName: "F-Code",
      title: "Registration Flow Workshop",
      category: "WORKSHOP",
      location: "Gamma 301",
      startsAt: "2026-12-25T18:00:00.000Z",
      capacity,
      status: "PUBLISHED",
    });
  expect(res.status).toBe(201);
  return res.body.id as string;
}

describe("Registrations API (/api/events/:id/register & /api/me/registrations)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("registers a student (201) and prevents duplicate registration (409)", async () => {
    const org = await registerUser("org-reg@fpt.edu.vn", "Org One", "ORGANIZER");
    const student = await registerUser("student1@fpt.edu.vn", "Student One", "MEMBER");
    const eventId = await createPublishedEvent(org.token, 10);

    const first = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${student.token}`);

    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({
      eventId,
      userId: student.userId,
      status: "REGISTERED",
      registeredCount: 1,
      eventStatus: "PUBLISHED",
    });

    const dup = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${student.token}`);

    expect(dup.status).toBe(409);
    expect(dup.body).toEqual({ error: "Already registered" });
  });

  it("auto-marks event FULL at capacity, rejects next registration with 409, and reopens to PUBLISHED on cancel", async () => {
    const org = await registerUser("org-cap@fpt.edu.vn", "Org Cap", "ORGANIZER");
    const eventId = await createPublishedEvent(org.token, 5);

    const students = await Promise.all(
      [1, 2, 3, 4, 5, 6].map((n) =>
        registerUser(`cap-student-${n}@fpt.edu.vn`, `Student ${n}`, "MEMBER"),
      ),
    );

    for (let i = 0; i < 4; i += 1) {
      const res = await request(app)
        .post(`/api/events/${eventId}/register`)
        .set("Authorization", `Bearer ${students[i].token}`);
      expect(res.status).toBe(201);
      expect(res.body.eventStatus).toBe("PUBLISHED");
    }

    const fifth = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${students[4].token}`);
    expect(fifth.status).toBe(201);
    expect(fifth.body.registeredCount).toBe(5);
    expect(fifth.body.eventStatus).toBe("FULL");

    const fullEvent = await request(app).get(`/api/events/${eventId}`);
    expect(fullEvent.status).toBe(200);
    expect(fullEvent.body.status).toBe("FULL");

    const sixth = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${students[5].token}`);
    expect(sixth.status).toBe(409);
    expect(sixth.body).toEqual({ error: "Event is full" });

    const cancelRes = await request(app)
      .delete(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${students[4].token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body).toMatchObject({
      status: "CANCELLED",
      registeredCount: 4,
      eventStatus: "PUBLISHED",
    });

    const reopenedEvent = await request(app).get(`/api/events/${eventId}`);
    expect(reopenedEvent.status).toBe(200);
    expect(reopenedEvent.body.status).toBe("PUBLISHED");
  });

  it("allows organizer check-in (200) and rejects non-organizer check-in (403)", async () => {
    const org = await registerUser("org-checkin@fpt.edu.vn", "Org Checkin", "ORGANIZER");
    const student = await registerUser("student-checkin@fpt.edu.vn", "Huy Student", "MEMBER");
    const otherOrg = await registerUser("other-checkin@fpt.edu.vn", "Other Org", "ORGANIZER");
    const eventId = await createPublishedEvent(org.token, 10);

    const regRes = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${student.token}`);
    expect(regRes.status).toBe(201);
    const regId = regRes.body.id as string;

    const nonOrgRes = await request(app)
      .patch(`/api/events/${eventId}/registrations/${regId}/checkin`)
      .set("Authorization", `Bearer ${otherOrg.token}`)
      .send({ status: "CHECKED_IN" });
    expect(nonOrgRes.status).toBe(403);
    expect(nonOrgRes.body).toHaveProperty("error");

    const orgRes = await request(app)
      .patch(`/api/events/${eventId}/registrations/${regId}/checkin`)
      .set("Authorization", `Bearer ${org.token}`)
      .send({ status: "CHECKED_IN" });
    expect(orgRes.status).toBe(200);
    expect(orgRes.body).toMatchObject({
      id: regId,
      status: "CHECKED_IN",
    });
  });

  it("exports attendees CSV with header and sanitized formula cells for the organizer", async () => {
    const org = await registerUser("org-csv@fpt.edu.vn", "Org CSV", "ORGANIZER");
    const dangerousStudent = await registerUser(
      "formula@fpt.edu.vn",
      '=CMD("calc")',
      "MEMBER",
    );
    const commaStudent = await registerUser("comma@fpt.edu.vn", "Tran, Minh", "MEMBER");
    const eventId = await createPublishedEvent(org.token, 10);

    await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${dangerousStudent.token}`);
    await request(app)
      .post(`/api/events/${eventId}/register`)
      .set("Authorization", `Bearer ${commaStudent.token}`);

    const forbidden = await request(app)
      .get(`/api/events/${eventId}/registrations/export`)
      .set("Authorization", `Bearer ${commaStudent.token}`);
    expect(forbidden.status).toBe(403);

    const exportRes = await request(app)
      .get(`/api/events/${eventId}/registrations/export`)
      .set("Authorization", `Bearer ${org.token}`);

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers["content-type"]).toContain("text/csv");
    expect(exportRes.headers["content-disposition"]).toContain("attachment");

    const lines = exportRes.text.split("\r\n");
    expect(lines[0]).toBe("Name,Email,Status,Registered At");
    expect(lines).toHaveLength(3);
    expect(lines.some((line) => line.startsWith(`"'=CMD(""calc"")",formula@fpt.edu.vn,`))).toBe(
      true,
    );
    expect(lines.some((line) => line.startsWith('"Tran, Minh",comma@fpt.edu.vn,'))).toBe(true);
  });

  it("returns active registrations for GET /api/me/registrations and requires auth", async () => {
    const unauth = await request(app).get("/api/me/registrations");
    expect(unauth.status).toBe(401);

    const org = await registerUser("org-me@fpt.edu.vn", "Org Me", "ORGANIZER");
    const student = await registerUser("student-me@fpt.edu.vn", "Student Me", "MEMBER");
    const event1 = await createPublishedEvent(org.token, 10);
    const event2 = await createPublishedEvent(org.token, 10);

    await request(app)
      .post(`/api/events/${event1}/register`)
      .set("Authorization", `Bearer ${student.token}`);
    await request(app)
      .post(`/api/events/${event2}/register`)
      .set("Authorization", `Bearer ${student.token}`);
    await request(app)
      .delete(`/api/events/${event2}/register`)
      .set("Authorization", `Bearer ${student.token}`);

    const myRegsRes = await request(app)
      .get("/api/me/registrations")
      .set("Authorization", `Bearer ${student.token}`);

    expect(myRegsRes.status).toBe(200);
    expect(myRegsRes.body).toHaveLength(1);
    expect(myRegsRes.body[0]).toMatchObject({
      eventId: event1,
      userId: student.userId,
      status: "REGISTERED",
    });
    expect(myRegsRes.body[0].event).toMatchObject({
      id: event1,
      isRegistered: true,
      myRegistrationStatus: "REGISTERED",
    });
  });
});
