import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import pino from "pino";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export const REDACT_PATHS = [
  "authorization",
  "password",
  "passwordHash",
  "token",
  "*.authorization",
  "*.password",
  "*.passwordHash",
  "*.token",
  "req.headers.authorization",
  "headers.authorization",
];

const isTestEnv = process.env.NODE_ENV === "test";

export const logger = pino({
  level: isTestEnv ? "silent" : (process.env.LOG_LEVEL || "info"),
  redact: {
    paths: REDACT_PATHS,
    censor: "[REDACTED]",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const requestId = crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs =
      Math.round((Number(process.hrtime.bigint() - startedAt) / 1_000_000) * 100) / 100;

    logger.info(
      {
        requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs,
      },
      "http_request",
    );
  });

  next();
}
