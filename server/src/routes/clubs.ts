import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireOrganizer } from "../middleware/auth.js";
import {
  ClubServiceError,
  createClub,
  deleteClub,
  getClubById,
  listClubs,
  updateClub,
} from "../services/clubs-service.js";

const clubNameSchema = z
  .string({ required_error: "Club name is required" })
  .trim()
  .min(2, "Club name must be at least 2 characters")
  .max(80, "Club name must be at most 80 characters");

const clubCodeSchema = z
  .string()
  .trim()
  .max(20, "Club code must be at most 20 characters");

const clubDescriptionSchema = z
  .string()
  .trim()
  .max(1500, "Description must be at most 1500 characters");

const createClubSchema = z.object({
  name: clubNameSchema,
  code: clubCodeSchema.optional().default(""),
  description: clubDescriptionSchema.optional().default(""),
});

const updateClubSchema = z
  .object({
    name: clubNameSchema.optional(),
    code: clubCodeSchema.optional(),
    description: clubDescriptionSchema.optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required to update",
  );

const listClubsQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
});

export const clubsRouter = Router();

clubsRouter.get("/", async (req, res, next) => {
  try {
    const parsed = listClubsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid query parameters" });
      return;
    }

    const clubs = await listClubs({
      search: parsed.data.search || undefined,
    });
    res.json(clubs);
  } catch (err) {
    next(err);
  }
});

clubsRouter.get("/:id", async (req, res, next) => {
  try {
    const club = await getClubById(req.params.id);
    if (!club) {
      res.status(404).json({ error: "Club not found" });
      return;
    }
    res.json(club);
  } catch (err) {
    next(err);
  }
});

clubsRouter.post("/", requireAuth, requireOrganizer, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = createClubSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const created = await createClub(parsed.data, req.user.id);
    res.status(201).json(created);
  } catch (err) {
    if (err instanceof ClubServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.put("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = updateClubSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const updated = await updateClub(req.params.id, parsed.data, req.user.id);
    if (!updated) {
      res.status(404).json({ error: "Club not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    if (err instanceof ClubServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const deleted = await deleteClub(req.params.id, req.user.id);
    if (!deleted) {
      res.status(404).json({ error: "Club not found" });
      return;
    }
    res.status(204).send();
  } catch (err) {
    if (err instanceof ClubServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

