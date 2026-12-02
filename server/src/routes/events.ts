import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { formatAttendeesCsv } from "../lib/csv.js";
import { optionalImageUrlSchema } from "../lib/validation.js";
import { optionalAuth, requireAuth, requireOrganizer } from "../middleware/auth.js";
import { aiPromoLimiter } from "../middleware/rate-limit.js";
import {
  createEvent,
  deleteEvent,
  EventServiceError,
  getEventById,
  listEvents,
  updateEvent,
} from "../services/events-service.js";
import {
  AI_PROMO_DISCLAIMER,
  generateEventPromo,
  updateEventPromo,
} from "../services/ai-promo-service.js";
import {
  cancelRegistration,
  checkInByTicketCode,
  getEventStats,
  listEventRegistrations,
  registerForEvent,
  ServiceError,
  toggleCheckIn,
} from "../services/registrations-service.js";

const eventCategorySchema = z.enum(["WORKSHOP", "TALKSHOW", "COMPETITION", "SOCIAL"]);
const eventStatusSchema = z.enum(["DRAFT", "PUBLISHED", "FULL", "CLOSED", "COMPLETED"]);
const promoToneSchema = z.enum(["energetic", "professional", "casual"]);

const generatePromoBodySchema = z
  .object({
    tone: promoToneSchema.optional(),
  })
  .optional();

const updatePromoBodySchema = z.object({
  socialPost: z
    .string({ required_error: "Social post is required" })
    .trim()
    .min(1, "Social post is required")
    .max(3000, "Social post must be at most 3000 characters"),
  hashtags: z
    .array(z.string().trim().min(1, "Hashtag cannot be empty").max(60))
    .max(15, "At most 15 hashtags are allowed"),
  checklist: z
    .array(
      z.object({
        id: z.string().trim().min(1, "Checklist item id is required").max(64),
        task: z.string().trim().min(1, "Checklist task is required").max(300),
        owner: z.string().trim().min(1, "Checklist owner is required").max(80),
        done: z.boolean(),
      }),
    )
    .max(30, "At most 30 checklist items are allowed"),
  disclaimer: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .optional()
    .transform((val) => val || AI_PROMO_DISCLAIMER),
  provider: z.enum(["anthropic", "openai", "local-template"]).default("local-template"),
  generatedAt: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .optional()
    .transform((val) => val || new Date().toISOString()),
});

const checkInBodySchema = z
  .object({
    checkedIn: z.boolean().optional(),
    status: z.enum(["REGISTERED", "CHECKED_IN"]).optional(),
  })
  .optional();

const registerEventBodySchema = z
  .object({
    joinWaitlist: z.boolean().optional(),
  })
  .optional();

const qrCheckInBodySchema = z.object({
  ticketCode: z
    .string({ required_error: "Ticket code is required" })
    .trim()
    .min(1, "Ticket code is required")
    .max(128, "Ticket code must be at most 128 characters"),
});

const isoDateSchema = z
  .string()
  .trim()
  .min(1, "Start time is required")
  .refine((val) => !Number.isNaN(Date.parse(val)), "Start time must be a valid date")
  .transform((val) => new Date(val));

const optionalClubIdSchema = z
  .union([z.string().trim(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    return val;
  });

const clubNameField = z
  .string({ required_error: "Club name is required" })
  .trim()
  .min(2, "Club name must be at least 2 characters")
  .max(60, "Club name must be at most 60 characters");

const titleField = z
  .string({ required_error: "Title is required" })
  .trim()
  .min(1, "Title is required")
  .max(120, "Title must be at most 120 characters");

const locationField = z
  .string({ required_error: "Venue / location is required" })
  .trim()
  .min(1, "Venue / location is required")
  .max(120, "Venue / location must be at most 120 characters");

const capacityField = z.coerce
  .number({ invalid_type_error: "Capacity must be a number" })
  .int("Capacity must be an integer")
  .min(5, "Capacity must be between 5 and 500")
  .max(500, "Capacity must be between 5 and 500");

const descriptionField = z
  .string()
  .trim()
  .max(1500, "Description must be at most 1500 characters");

const createEventSchema = z.object({
  clubName: clubNameField,
  clubId: optionalClubIdSchema,
  title: titleField,
  category: eventCategorySchema.default("WORKSHOP"),
  location: locationField,
  startsAt: isoDateSchema,
  capacity: capacityField,
  status: eventStatusSchema.optional(),
  description: descriptionField.optional(),
  coverImageUrl: optionalImageUrlSchema,
});

const updateEventSchema = z
  .object({
    clubName: clubNameField.optional(),
    clubId: optionalClubIdSchema,
    title: titleField.optional(),
    category: eventCategorySchema.optional(),
    location: locationField.optional(),
    startsAt: isoDateSchema.optional(),
    capacity: capacityField.optional(),
    status: eventStatusSchema.optional(),
    description: descriptionField.optional(),
    coverImageUrl: optionalImageUrlSchema,
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required to update",
  );

const listQuerySchema = z.object({
  club: z.string().trim().max(60).optional(),
  clubId: z.string().trim().max(60).optional(),
  category: z.union([eventCategorySchema, z.literal("")]).optional(),
  status: z.union([eventStatusSchema, z.literal("")]).optional(),
});

export function createEventsRouter(
  limiter: RequestHandler = aiPromoLimiter,
): Router {
  const router = Router();

  router.get("/", optionalAuth, async (req, res, next) => {
    try {
      const parsed = listQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid query parameters" });
        return;
      }
      const events = await listEvents(
        {
          club: parsed.data.club || undefined,
          clubId: parsed.data.clubId || undefined,
          category: parsed.data.category || undefined,
          status: parsed.data.status || undefined,
        },
        req.user?.id,
      );
      res.json(events);
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id", optionalAuth, async (req, res, next) => {
    try {
      const event = await getEventById(req.params.id, req.user?.id);
      if (!event) {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      res.json(event);
    } catch (err) {
      next(err);
    }
  });

  router.post("/", requireAuth, requireOrganizer, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const parsed = createEventSchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }
      const created = await createEvent(parsed.data, req.user.id);
      res.status(201).json(created);
    } catch (err) {
      if (err instanceof EventServiceError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.put("/:id", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const parsed = updateEventSchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }
      const updated = await updateEvent(req.params.id, parsed.data, req.user.id);
      if (!updated) {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      res.json(updated);
    } catch (err) {
      if (err instanceof EventServiceError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.delete("/:id", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const deleted = await deleteEvent(req.params.id, req.user.id);
      if (!deleted) {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      res.status(204).send();
    } catch (err) {
      if (err instanceof EventServiceError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post("/:id/register", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const parsed = registerEventBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const registration = await registerForEvent(req.params.id, req.user.id, {
        joinWaitlist: parsed.data?.joinWaitlist,
      });
      res.status(201).json(registration);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post("/:id/checkin-qr", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const parsed = qrCheckInBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const checkedIn = await checkInByTicketCode(
        req.params.id,
        parsed.data.ticketCode,
        req.user.id,
      );
      res.status(200).json(checkedIn);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.delete("/:id/register", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const result = await cancelRegistration(req.params.id, req.user.id);
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.get("/:id/stats", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const stats = await getEventStats(req.params.id, req.user.id);
      res.json(stats);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.get("/:id/registrations", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const registrations = await listEventRegistrations(req.params.id, req.user.id);
      res.json(registrations);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.get("/:id/registrations/export", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const registrations = await listEventRegistrations(req.params.id, req.user.id);
      const csv = formatAttendeesCsv(
        registrations.map((reg) => ({
          name: reg.user.name,
          email: reg.user.email,
          status: reg.status,
          registeredAt: reg.createdAt,
        })),
      );
      const safeId = req.params.id.replace(/[^a-zA-Z0-9_-]/g, "") || "event";
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="event-${safeId}-attendees.csv"`,
      );
      res.status(200).send(csv);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.patch(
    "/:id/registrations/:regId/checkin",
    requireAuth,
    async (req, res, next) => {
      try {
        if (!req.user) {
          res.status(401).json({ error: "Authentication required" });
          return;
        }

        const parsed = checkInBodySchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          res
            .status(400)
            .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
          return;
        }

        const desiredStatus =
          parsed.data?.status ??
          (parsed.data?.checkedIn !== undefined
            ? parsed.data.checkedIn
              ? "CHECKED_IN"
              : "REGISTERED"
            : undefined);

        const updated = await toggleCheckIn(
          req.params.id,
          req.params.regId,
          req.user.id,
          desiredStatus,
        );
        res.json(updated);
      } catch (err) {
        if (err instanceof ServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        next(err);
      }
    },
  );

  router.post("/:id/ai-promo", requireAuth, limiter, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const parsed = generatePromoBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const promo = await generateEventPromo(
        req.params.id,
        req.user.id,
        parsed.data?.tone ?? "energetic",
      );
      res.status(200).json(promo);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.put("/:id/ai-promo", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const parsed = updatePromoBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const updated = await updateEventPromo(req.params.id, req.user.id, parsed.data);
      res.status(200).json(updated);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  return router;
}

export const eventsRouter = createEventsRouter();
