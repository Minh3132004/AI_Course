import { Router } from "express";
import { z } from "zod";
import { optionalImageUrlSchema } from "../lib/validation.js";
import { requireAuth } from "../middleware/auth.js";
import {
  changePassword,
  getUserProfile,
  ProfileAdminError,
  requestOrganizerUpgrade,
  updateUserProfile,
} from "../services/profile-admin-service.js";
import {
  listUserRegistrations,
  ServiceError,
} from "../services/registrations-service.js";

const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(80, "Name must be at most 80 characters")
      .optional(),
    studentId: z
      .union([z.string().trim().max(30, "Student ID must be at most 30 characters"), z.null()])
      .optional(),
    major: z
      .union([z.string().trim().max(80, "Major must be at most 80 characters"), z.null()])
      .optional(),
    bio: z.string().trim().max(500, "Bio must be at most 500 characters").optional(),
    avatarUrl: optionalImageUrlSchema,
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required to update",
  );

const changePasswordSchema = z.object({
  currentPassword: z
    .string({ required_error: "Current password is required" })
    .min(1, "Current password is required")
    .max(128, "Current password must be at most 128 characters"),
  newPassword: z
    .string({ required_error: "New password is required" })
    .min(8, "New password must be at least 8 characters")
    .max(128, "New password must be at most 128 characters"),
});

export const meRouter = Router();

meRouter.get("/registrations", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const registrations = await listUserRegistrations(req.user.id);
    res.json(registrations);
  } catch (err) {
    if (err instanceof ServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

meRouter.get("/profile", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const profile = await getUserProfile(req.user.id);
    res.json(profile);
  } catch (err) {
    if (err instanceof ProfileAdminError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

meRouter.put("/profile", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const updated = await updateUserProfile(req.user.id, parsed.data);
    res.json(updated);
  } catch (err) {
    if (err instanceof ProfileAdminError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

meRouter.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const result = await changePassword(
      req.user.id,
      parsed.data.currentPassword,
      parsed.data.newPassword,
    );
    res.json(result);
  } catch (err) {
    if (err instanceof ProfileAdminError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

meRouter.post("/request-organizer", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const updated = await requestOrganizerUpgrade(req.user.id);
    res.json(updated);
  } catch (err) {
    if (err instanceof ProfileAdminError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});
