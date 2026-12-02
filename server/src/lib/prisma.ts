import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

type PrismaClientConstructor = new () => PrismaClient;

interface PrismaClientModule {
  PrismaClient: PrismaClientConstructor;
}

function isPrismaClientModule(mod: unknown): mod is PrismaClientModule {
  if (typeof mod !== "object" || mod === null || !("PrismaClient" in mod)) {
    return false;
  }
  const candidate = (mod as { PrismaClient: unknown }).PrismaClient;
  return typeof candidate === "function";
}

function loadSqliteTestClient(): PrismaClient | null {
  const candidates = [
    fileURLToPath(new URL("../generated/test-prisma/index.js", import.meta.url)),
    fileURLToPath(new URL("../../src/generated/test-prisma/index.js", import.meta.url)),
  ];

  const require = createRequire(import.meta.url);
  for (const modulePath of candidates) {
    if (!existsSync(modulePath)) continue;
    const loaded: unknown = require(modulePath);
    if (isPrismaClientModule(loaded)) {
      return new loaded.PrismaClient();
    }
  }
  return null;
}

function createPrismaClient(): PrismaClient {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (databaseUrl.startsWith("file:")) {
    const testClient = loadSqliteTestClient();
    if (testClient) {
      return testClient;
    }
  }
  return new PrismaClient();
}

export const prisma: PrismaClient = createPrismaClient();
