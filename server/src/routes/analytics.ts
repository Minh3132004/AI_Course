import { Router } from "express";
import { getCampusAnalyticsOverview } from "../services/analytics-service.js";
import { ServiceError } from "../services/registrations-service.js";

export const analyticsRouter = Router();

analyticsRouter.get("/overview", async (_req, res, next) => {
  try {
    const overview = await getCampusAnalyticsOverview();
    res.json(overview);
  } catch (err) {
    if (err instanceof ServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});
