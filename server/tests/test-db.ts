import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(__dirname, "..");

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "file:./test.db";
}

let initialized = false;

export function ensureTestDatabase(): void {
  if (initialized) return;
  initialized = true;
  if (process.env.DATABASE_URL?.startsWith("file:")) {
    execSync("npx prisma db push --schema=prisma/schema.test.prisma --skip-generate --accept-data-loss", {
      cwd: serverDir,
      stdio: "pipe",
      env: { ...process.env },
    });
  }
}

export async function resetDatabase(): Promise<void> {
  ensureTestDatabase();
  const { prisma } = await import("../src/lib/prisma.js");
  await prisma.notification.deleteMany();
  await prisma.eventFeedback.deleteMany();
  await prisma.eventComment.deleteMany();
  await prisma.eventBookmark.deleteMany();
  await prisma.clubFollow.deleteMany();
  await prisma.clubAnnouncement.deleteMany();
  await prisma.clubMembership.deleteMany();
  await prisma.eventRegistration.deleteMany();
  await prisma.event.deleteMany();
  await prisma.club.deleteMany();
  await prisma.user.deleteMany();
}
