import { z } from "zod";

const NODE_ENV_VALUES = ["development", "test", "production"] as const;
const LOG_LEVEL_VALUES = [
  "fatal",
  "error",
  "warn",
  "info",
  "debug",
  "trace",
  "silent",
] as const;

const MIN_PRODUCTION_JWT_SECRET_LENGTH = 16;

const portSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === "") {
      return 3000;
    }
    return value;
  },
  z.coerce
    .number({ invalid_type_error: "PORT must be a valid integer" })
    .int("PORT must be an integer")
    .min(1, "PORT must be between 1 and 65535")
    .max(65535, "PORT must be between 1 and 65535"),
);

const nodeEnvSchema = z.preprocess(
  (value) => (value === undefined || value === "" ? "development" : value),
  z.enum(NODE_ENV_VALUES),
);

const logLevelSchema = z.preprocess(
  (value) => (value === undefined || value === "" ? "info" : value),
  z.enum(LOG_LEVEL_VALUES),
);

const envSchema = z
  .object({
    NODE_ENV: nodeEnvSchema,
    PORT: portSchema,
    LOG_LEVEL: logLevelSchema,
    CORS_ORIGIN: z.string().trim().optional(),
    DATABASE_URL: z.string().trim().optional(),
    JWT_SECRET: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== "production") {
      return;
    }

    if (!data.DATABASE_URL || data.DATABASE_URL.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DATABASE_URL"],
        message: "DATABASE_URL is required when NODE_ENV is production",
      });
    }

    if (!data.JWT_SECRET || data.JWT_SECRET.length < MIN_PRODUCTION_JWT_SECRET_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_SECRET"],
        message: `JWT_SECRET is required and must be at least ${MIN_PRODUCTION_JWT_SECRET_LENGTH} characters when NODE_ENV is production`,
      });
    }
  });

export type ValidatedEnv = z.infer<typeof envSchema>;

export function validateEnv(env: NodeJS.ProcessEnv = process.env): ValidatedEnv {
  const parsed = envSchema.safeParse({
    NODE_ENV: env.NODE_ENV,
    PORT: env.PORT,
    LOG_LEVEL: env.LOG_LEVEL,
    CORS_ORIGIN: env.CORS_ORIGIN,
    DATABASE_URL: env.DATABASE_URL,
    JWT_SECRET: env.JWT_SECRET,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => {
        const key = issue.path.join(".") || "env";
        return `${key}: ${issue.message}`;
      })
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return parsed.data;
}
