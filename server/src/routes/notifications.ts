import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notifications-service.js";
import { ServiceError } from "../services/registrations-service.js";

const notificationIdParamSchema = z.object({
  id: z.string().trim().min(1, "Notification id is required").max(128),
});

export const notificationsRouter = Router();

notificationsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const result = await listUserNotifications(req.user.id);
    res.json(result);
  } catch (err) {
    if (err instanceof ServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

notificationsRouter.patch("/read-all", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const result = await markAllNotificationsRead(req.user.id);
    res.json(result);
  } catch (err) {
    if (err instanceof ServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

notificationsRouter.patch("/:id/read", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const params = notificationIdParamSchema.safeParse(req.params);
    if (!params.success) {
      res
        .status(400)
        .json({ error: params.error.issues[0]?.message ?? "Invalid notification id" });
      return;
    }

    const updated = await markNotificationRead(params.data.id, req.user.id);
    res.json(updated);
  } catch (err) {
    if (err instanceof ServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});
