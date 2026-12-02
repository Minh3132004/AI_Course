import { Router } from "express";
import { z } from "zod";
import {
  createSession,
  deleteSession,
  getSessionById,
  listSessions,
  updateSession,
} from "../services/sessions-service.js";

const sessionStatusSchema = z.enum(["OPEN", "FULL", "COMPLETED"]);

const isoDateSchema = z
  .string()
  .trim()
  .min(1, "Start time is required")
  .refine((val) => !Number.isNaN(Date.parse(val)), "Start time must be a valid date")
  .transform((val) => new Date(val));

const createSessionSchema = z.object({
  courseCode: z
    .string({ required_error: "Course code is required" })
    .trim()
    .min(2, "Course code must be at least 2 characters")
    .max(12, "Course code must be at most 12 characters")
    .regex(/^[A-Za-z0-9_-]+$/, "Course code must contain only letters, numbers, - or _"),
  topic: z
    .string({ required_error: "Topic is required" })
    .trim()
    .min(1, "Topic is required")
    .max(120, "Topic must be at most 120 characters"),
  hostName: z
    .string({ required_error: "Host name is required" })
    .trim()
    .min(1, "Host name is required")
    .max(60, "Host name must be at most 60 characters"),
  location: z
    .string({ required_error: "Location is required" })
    .trim()
    .min(1, "Location is required")
    .max(120, "Location must be at most 120 characters"),
  startsAt: isoDateSchema,
  maxSeats: z.coerce
    .number({ invalid_type_error: "Max seats must be a number" })
    .int("Max seats must be an integer")
    .min(2, "Max seats must be between 2 and 12")
    .max(12, "Max seats must be between 2 and 12"),
  status: sessionStatusSchema.optional(),
  notes: z.string().trim().max(1000, "Notes must be at most 1000 characters").optional(),
});

const updateSessionSchema = createSessionSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, "At least one field is required to update");

const listQuerySchema = z.object({
  course: z.string().trim().max(12).optional(),
  status: z.union([sessionStatusSchema, z.literal("")]).optional(),
});

export const sessionsRouter = Router();

sessionsRouter.get("/", async (req, res, next) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid query parameters" });
      return;
    }
    const sessions = await listSessions({
      course: parsed.data.course || undefined,
      status: parsed.data.status || undefined,
    });
    res.json(sessions);
  } catch (err) {
    next(err);
  }
});

sessionsRouter.get("/:id", async (req, res, next) => {
  try {
    const session = await getSessionById(req.params.id);
    if (!session) {
      res.status(404).json({ error: "Study session not found" });
      return;
    }
    res.json(session);
  } catch (err) {
    next(err);
  }
});

sessionsRouter.post("/", async (req, res, next) => {
  try {
    const parsed = createSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }
    const created = await createSession(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

sessionsRouter.put("/:id", async (req, res, next) => {
  try {
    const parsed = updateSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }
    const updated = await updateSession(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: "Study session not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

sessionsRouter.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await deleteSession(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "Study session not found" });
      return;
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

