import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { listUserBookmarks } from "../services/engagement-service.js";
import { ServiceError } from "../services/registrations-service.js";

export const bookmarksRouter = Router();

bookmarksRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const bookmarks = await listUserBookmarks(req.user.id);
    res.json(bookmarks);
  } catch (err) {
    if (err instanceof ServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});
