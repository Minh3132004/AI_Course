import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { logger, requestLogger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import {
  createAiPromoLimiter,
  createAuthLimiter,
} from "./middleware/rate-limit.js";
import { authRouter, createAuthRouter } from "./routes/auth.js";
import { clubsRouter } from "./routes/clubs.js";
import { createEventsRouter, eventsRouter } from "./routes/events.js";
import { meRouter } from "./routes/me.js";

const DEFAULT_CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];

export interface CreateAppOptions {
  authRateLimitMax?: number;
  aiRateLimitMax?: number;
}

interface HttpErrorLike {
  type?: unknown;
  status?: unknown;
  statusCode?: unknown;
}

function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw || raw.trim().length === 0) {
    return DEFAULT_CORS_ORIGINS;
  }
  const origins = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  return origins.length > 0 ? origins : DEFAULT_CORS_ORIGINS;
}

function isPayloadTooLargeError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const candidate = err as HttpErrorLike;
  return (
    candidate.type === "entity.too.large" ||
    candidate.status === 413 ||
    candidate.statusCode === 413
  );
}

async function handleHealthCheck(req: Request, res: Response): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok", db: "ok" });
  } catch (err) {
    logger.error(
      {
        requestId: req.requestId,
        errName: err instanceof Error ? err.name : "Error",
      },
      "health_check_failed",
    );
    res.status(503).json({ status: "degraded", db: "error" });
  }
}

export function createApp(options?: CreateAppOptions) {
  const app = express();
  const allowedOrigins = parseCorsOrigins(process.env.CORS_ORIGIN);

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(requestLogger);
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", handleHealthCheck);
  app.get("/api/health", handleHealthCheck);

  const mountedAuthRouter =
    options?.authRateLimitMax !== undefined
      ? createAuthRouter(createAuthLimiter(options.authRateLimitMax))
      : authRouter;
  const mountedEventsRouter =
    options?.aiRateLimitMax !== undefined
      ? createEventsRouter(createAiPromoLimiter(options.aiRateLimitMax))
      : eventsRouter;

  app.use("/api/auth", mountedAuthRouter);
  app.use("/api/clubs", clubsRouter);
  app.use("/api/events", mountedEventsRouter);
  app.use("/api/me", meRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (isPayloadTooLargeError(err)) {
      res.status(413).json({ error: "Request body too large" });
      return;
    }
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ error: "Invalid JSON body" });
      return;
    }
    logger.error(
      {
        requestId: req.requestId,
        method: req.method,
        path: req.path,
        errName: err instanceof Error ? err.name : "Error",
        errMessage: err instanceof Error ? err.message : "Unknown error",
      },
      "unhandled_error",
    );
    res.status(500).json({
      error: "Internal error",
      requestId: req.requestId,
    });
  });

  return app;
}
