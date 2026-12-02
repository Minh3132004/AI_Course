import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rate-limit.js";
import {
  AuthServiceError,
  getUserById,
  loginUser,
  registerUser,
} from "../services/auth-service.js";

const userRoleSchema = z.enum(["MEMBER", "ORGANIZER"]);

const registerSchema = z.object({
  email: z
    .string({ required_error: "Email is required" })
    .trim()
    .email("Please enter a valid email address")
    .max(255, "Email must be at most 255 characters"),
  password: z
    .string({ required_error: "Password is required" })
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be at most 80 characters"),
  role: userRoleSchema.optional().default("MEMBER"),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: "Email is required" })
    .trim()
    .email("Please enter a valid email address"),
  password: z
    .string({ required_error: "Password is required" })
    .min(1, "Password is required"),
});

export function createAuthRouter(limiter: RequestHandler = authLimiter): Router {
  const router = Router();

  router.post("/register", limiter, async (req, res, next) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const result = await registerUser(parsed.data);
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof AuthServiceError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post("/login", limiter, async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const result = await loginUser(parsed.data);
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof AuthServiceError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.get("/me", requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const user = await getUserById(req.user.id);
      if (!user) {
        res.status(401).json({ error: "Invalid or expired token" });
        return;
      }

      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const authRouter = createAuthRouter();

