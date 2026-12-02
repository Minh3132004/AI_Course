import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  listUserRegistrations,
  ServiceError,
} from "../services/registrations-service.js";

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
