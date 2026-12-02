import "dotenv/config";
import { createApp } from "./app.js";
import { validateEnv } from "./config/env.js";
import { logger } from "./lib/logger.js";

const env = validateEnv();
const app = createApp();

app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
      logLevel: env.LOG_LEVEL,
    },
    "ClubHub API listening",
  );
});
