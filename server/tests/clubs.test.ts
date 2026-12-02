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

describe("Clubs API (/api/clubs)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("allows an organizer to create a club (201) and rejects members (403)", async () => {
    const organizer = await registerUser("org-club@fpt.edu.vn", "Minh Org", "ORGANIZER");
    const member = await registerUser("member-club@fpt.edu.vn", "Huy Member", "MEMBER");

    const createRes = await request(app)
      .post("/api/clubs")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({
        name: "F-Code",
        code: "FCODE",
        description: "Software engineering and competitive programming club",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toMatchObject({
      name: "F-Code",
      code: "FCODE",
      ownerId: organizer.userId,
    });

    const memberRes = await request(app)
      .post("/api/clubs")
      .set("Authorization", `Bearer ${member.token}`)
      .send({
        name: "Unauthorized Club",
        code: "NOPE",
      });

    expect(memberRes.status).toBe(403);
    expect(memberRes.body).toHaveProperty("error");
  });

  it("lists clubs and supports search filtering by name or code", async () => {
    const organizer = await registerUser("org-list@fpt.edu.vn", "Org List", "ORGANIZER");

    await request(app)
      .post("/api/clubs")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ name: "F-Code", code: "FCODE", description: "Coding club" });

    await request(app)
      .post("/api/clubs")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ name: "JS Club", code: "JSC", description: "Japanese Software Engineers" });

    const allRes = await request(app).get("/api/clubs");
    expect(allRes.status).toBe(200);
    expect(allRes.body).toHaveLength(2);

    const byNameRes = await request(app).get("/api/clubs").query({ search: "F-Code" });
    expect(byNameRes.status).toBe(200);
    expect(byNameRes.body).toHaveLength(1);
    expect(byNameRes.body[0].name).toBe("F-Code");

    const byCodeRes = await request(app).get("/api/clubs").query({ search: "JSC" });
    expect(byCodeRes.status).toBe(200);
    expect(byCodeRes.body).toHaveLength(1);
    expect(byCodeRes.body[0].name).toBe("JS Club");
  });

  it("allows only the owner to update and delete a club, rejecting non-owners with 403", async () => {
    const owner = await registerUser("owner-club@fpt.edu.vn", "Owner Org", "ORGANIZER");
    const otherOrg = await registerUser("other-club@fpt.edu.vn", "Other Org", "ORGANIZER");

    const createRes = await request(app)
      .post("/api/clubs")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        name: "AI Research Club",
        code: "AIRC",
        description: "Initial description",
      });
    const clubId = createRes.body.id as string;

    const nonOwnerUpdate = await request(app)
      .put(`/api/clubs/${clubId}`)
      .set("Authorization", `Bearer ${otherOrg.token}`)
      .send({ description: "Hijacked" });
    expect(nonOwnerUpdate.status).toBe(403);
    expect(nonOwnerUpdate.body).toHaveProperty("error");

    const nonOwnerDelete = await request(app)
      .delete(`/api/clubs/${clubId}`)
      .set("Authorization", `Bearer ${otherOrg.token}`);
    expect(nonOwnerDelete.status).toBe(403);
    expect(nonOwnerDelete.body).toHaveProperty("error");

    const ownerUpdate = await request(app)
      .put(`/api/clubs/${clubId}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ description: "Updated description" });
    expect(ownerUpdate.status).toBe(200);
    expect(ownerUpdate.body.description).toBe("Updated description");

    const ownerDelete = await request(app)
      .delete(`/api/clubs/${clubId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(ownerDelete.status).toBe(204);

    const afterDelete = await request(app).get(`/api/clubs/${clubId}`);
    expect(afterDelete.status).toBe(404);
    expect(afterDelete.body).toEqual({ error: "Club not found" });
  });
});
