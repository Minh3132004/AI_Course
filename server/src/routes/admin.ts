import { Router } from "express";
import { z } from "zod";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import {
  listAllUsers,
  ProfileAdminError,
  reviewOrganizerRequest,
  setUserActiveStatus,
} from "../services/profile-admin-service.js";

const updateUserStatusSchema = z.object({
  isActive: z.boolean({ required_error: "isActive boolean is required" }),
});

const reviewOrganizerRequestSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"], {
    required_error: "Decision must be APPROVED or REJECTED",
  }),
});

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get("/users", async (_req, res, next) => {
  try {
    const users = await listAllUsers();
    res.json(users);
  } catch (err) {
    if (err instanceof ProfileAdminError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

adminRouter.patch("/users/:id/status", async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = updateUserStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const updated = await setUserActiveStatus(
      req.params.id,
      parsed.data.isActive,
      req.user.id,
    );
    res.json(updated);
  } catch (err) {
    if (err instanceof ProfileAdminError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

adminRouter.patch("/users/:id/organizer-request", async (req, res, next) => {
  try {
    const parsed = reviewOrganizerRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const updated = await reviewOrganizerRequest(req.params.id, parsed.data.decision);
    res.json(updated);
  } catch (err) {
    if (err instanceof ProfileAdminError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});
