import { Router } from "express";
import { z } from "zod";
import {
  createEvent,
  deleteEvent,
  getEventById,
  listEvents,
  updateEvent,
} from "../services/events-service.js";

const eventCategorySchema = z.enum(["WORKSHOP", "TALKSHOW", "COMPETITION", "SOCIAL"]);
const eventStatusSchema = z.enum(["DRAFT", "PUBLISHED", "CLOSED", "COMPLETED"]);

const isoDateSchema = z
  .string()
  .trim()
  .min(1, "Start time is required")
  .refine((val) => !Number.isNaN(Date.parse(val)), "Start time must be a valid date")
  .transform((val) => new Date(val));

const createEventSchema = z.object({
  clubName: z
    .string({ required_error: "Club name is required" })
    .trim()
    .min(2, "Club name must be at least 2 characters")
    .max(60, "Club name must be at most 60 characters"),
  title: z
    .string({ required_error: "Title is required" })
    .trim()
    .min(1, "Title is required")
    .max(120, "Title must be at most 120 characters"),
  category: eventCategorySchema.default("WORKSHOP"),
  location: z
    .string({ required_error: "Venue / location is required" })
    .trim()
    .min(1, "Venue / location is required")
    .max(120, "Venue / location must be at most 120 characters"),
  startsAt: isoDateSchema,
  capacity: z.coerce
    .number({ invalid_type_error: "Capacity must be a number" })
    .int("Capacity must be an integer")
    .min(5, "Capacity must be between 5 and 500")
    .max(500, "Capacity must be between 5 and 500"),
  status: eventStatusSchema.optional(),
  description: z
    .string()
    .trim()
    .max(1500, "Description must be at most 1500 characters")
    .optional(),
});

const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, "At least one field is required to update");

const listQuerySchema = z.object({
  club: z.string().trim().max(60).optional(),
  category: z.union([eventCategorySchema, z.literal("")]).optional(),
  status: z.union([eventStatusSchema, z.literal("")]).optional(),
});

export const eventsRouter = Router();

eventsRouter.get("/", async (req, res, next) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid query parameters" });
      return;
    }
    const events = await listEvents({
      club: parsed.data.club || undefined,
      category: parsed.data.category || undefined,
      status: parsed.data.status || undefined,
    });
    res.json(events);
  } catch (err) {
    next(err);
  }
});

eventsRouter.get("/:id", async (req, res, next) => {
  try {
    const event = await getEventById(req.params.id);
    if (!event) {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    res.json(event);
  } catch (err) {
    next(err);
  }
});

eventsRouter.post("/", async (req, res, next) => {
  try {
    const parsed = createEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }
    const created = await createEvent(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

eventsRouter.put("/:id", async (req, res, next) => {
  try {
    const parsed = updateEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }
    const updated = await updateEvent(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

eventsRouter.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await deleteEvent(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

