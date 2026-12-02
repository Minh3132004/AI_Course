import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { aiPromoLimiter } from "../middleware/rate-limit.js";
import {
  addBookmark,
  addEventComment,
  deleteEventComment,
  generateAiFeedbackSummary,
  listEventComments,
  listEventFeedback,
  removeBookmark,
  upsertEventFeedback,
} from "../services/engagement-service.js";
import { broadcastToEventAttendees } from "../services/notifications-service.js";
import { ServiceError } from "../services/registrations-service.js";

const eventIdParamSchema = z.object({
  id: z.string().trim().min(1, "Event id is required").max(128),
});

const commentParamsSchema = z.object({
  id: z.string().trim().min(1, "Event id is required").max(128),
  commentId: z.string().trim().min(1, "Comment id is required").max(128),
});

const createCommentBodySchema = z.object({
  content: z
    .string({ required_error: "Comment content is required" })
    .trim()
    .min(1, "Comment cannot be empty")
    .max(1000, "Comment must be at most 1000 characters"),
});

const upsertFeedbackBodySchema = z.object({
  rating: z.coerce
    .number({ invalid_type_error: "Rating must be a number" })
    .int("Rating must be an integer between 1 and 5")
    .min(1, "Rating must be between 1 and 5")
    .max(5, "Rating must be between 1 and 5"),
  comment: z
    .string()
    .trim()
    .max(1000, "Feedback comment must be at most 1000 characters")
    .optional()
    .default(""),
});

const aiFeedbackSummaryBodySchema = z.object({}).optional();

const broadcastBodySchema = z.object({
  title: z
    .string({ required_error: "Title is required" })
    .trim()
    .min(1, "Title is required")
    .max(120, "Title must be at most 120 characters"),
  message: z
    .string({ required_error: "Message is required" })
    .trim()
    .min(1, "Message is required")
    .max(1000, "Message must be at most 1000 characters"),
});

export function createEngagementRouter(
  limiter: RequestHandler = aiPromoLimiter,
): Router {
  const router = Router();

  router.post("/:id/bookmark", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const params = eventIdParamSchema.safeParse(req.params);
      if (!params.success) {
        res
          .status(400)
          .json({ error: params.error.issues[0]?.message ?? "Invalid event id" });
        return;
      }

      const bookmark = await addBookmark(params.data.id, req.user.id);
      res.status(201).json(bookmark);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.delete("/:id/bookmark", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const params = eventIdParamSchema.safeParse(req.params);
      if (!params.success) {
        res
          .status(400)
          .json({ error: params.error.issues[0]?.message ?? "Invalid event id" });
        return;
      }

      const result = await removeBookmark(params.data.id, req.user.id);
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.get("/:id/comments", async (req, res, next) => {
    try {
      const params = eventIdParamSchema.safeParse(req.params);
      if (!params.success) {
        res
          .status(400)
          .json({ error: params.error.issues[0]?.message ?? "Invalid event id" });
        return;
      }

      const comments = await listEventComments(params.data.id);
      res.json(comments);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post("/:id/comments", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const params = eventIdParamSchema.safeParse(req.params);
      if (!params.success) {
        res
          .status(400)
          .json({ error: params.error.issues[0]?.message ?? "Invalid event id" });
        return;
      }

      const parsed = createCommentBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const created = await addEventComment(
        params.data.id,
        req.user.id,
        parsed.data.content,
      );
      res.status(201).json(created);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.delete("/:id/comments/:commentId", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const params = commentParamsSchema.safeParse(req.params);
      if (!params.success) {
        res
          .status(400)
          .json({ error: params.error.issues[0]?.message ?? "Invalid parameters" });
        return;
      }

      const deleted = await deleteEventComment(
        params.data.id,
        params.data.commentId,
        req.user.id,
      );
      res.status(200).json(deleted);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.get("/:id/feedback", async (req, res, next) => {
    try {
      const params = eventIdParamSchema.safeParse(req.params);
      if (!params.success) {
        res
          .status(400)
          .json({ error: params.error.issues[0]?.message ?? "Invalid event id" });
        return;
      }

      const feedback = await listEventFeedback(params.data.id);
      res.json(feedback);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post("/:id/feedback", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const params = eventIdParamSchema.safeParse(req.params);
      if (!params.success) {
        res
          .status(400)
          .json({ error: params.error.issues[0]?.message ?? "Invalid event id" });
        return;
      }

      const parsed = upsertFeedbackBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const saved = await upsertEventFeedback(
        params.data.id,
        req.user.id,
        parsed.data,
      );
      res.status(201).json(saved);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post(
    "/:id/ai-feedback-summary",
    requireAuth,
    limiter,
    async (req, res, next) => {
      try {
        if (!req.user) {
          res.status(401).json({ error: "Authentication required" });
          return;
        }

        const params = eventIdParamSchema.safeParse(req.params);
        if (!params.success) {
          res
            .status(400)
            .json({ error: params.error.issues[0]?.message ?? "Invalid event id" });
          return;
        }

        const parsed = aiFeedbackSummaryBodySchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          res
            .status(400)
            .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
          return;
        }

        const summary = await generateAiFeedbackSummary(params.data.id, req.user.id);
        res.status(200).json(summary);
      } catch (err) {
        if (err instanceof ServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        next(err);
      }
    },
  );

  router.post("/:id/broadcast", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const params = eventIdParamSchema.safeParse(req.params);
      if (!params.success) {
        res
          .status(400)
          .json({ error: params.error.issues[0]?.message ?? "Invalid event id" });
        return;
      }

      const parsed = broadcastBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const result = await broadcastToEventAttendees(
        params.data.id,
        req.user.id,
        parsed.data,
      );
      res.status(200).json(result);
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

export const engagementRouter = createEngagementRouter();
