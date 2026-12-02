import type { RequestHandler } from "express";
import rateLimit from "express-rate-limit";

const RATE_LIMIT_ERROR = {
  error: "Too many requests, please try again later",
};

function shouldSkipRateLimit(): boolean {
  return (
    process.env.NODE_ENV === "test" &&
    process.env.ENABLE_TEST_RATE_LIMIT !== "true"
  );
}

export function createAuthLimiter(max = 15): RequestHandler {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkipRateLimit,
    handler: (_req, res) => {
      res.status(429).json(RATE_LIMIT_ERROR);
    },
  });
}

export function createAiPromoLimiter(max = 5): RequestHandler {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkipRateLimit,
    handler: (_req, res) => {
      res.status(429).json(RATE_LIMIT_ERROR);
    },
  });
}

export const authLimiter = createAuthLimiter();
export const aiPromoLimiter = createAiPromoLimiter();
