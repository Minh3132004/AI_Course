import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";

const BCRYPT_SALT_ROUNDS = 10;
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "ClubHubDemo123!";

function daysFromNow(days: number, hourUtc = 2): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_SALT_ROUNDS);

  const organizer = await prisma.user.upsert({
    where: { email: "organizer.demo@clubhub.local" },
    update: {
      name: "Campus Organizer Demo",
      role: "ORGANIZER",
    },
    create: {
      email: "organizer.demo@clubhub.local",
      passwordHash,
      name: "Campus Organizer Demo",
      role: "ORGANIZER",
    },
  });

  const studentOne = await prisma.user.upsert({
    where: { email: "student1.demo@clubhub.local" },
    update: {
      name: "Student Member Alpha",
      role: "MEMBER",
    },
    create: {
      email: "student1.demo@clubhub.local",
      passwordHash,
      name: "Student Member Alpha",
      role: "MEMBER",
    },
  });

  const studentTwo = await prisma.user.upsert({
    where: { email: "student2.demo@clubhub.local" },
    update: {
      name: "Student Member Beta",
      role: "MEMBER",
    },
    create: {
      email: "student2.demo@clubhub.local",
      passwordHash,
      name: "Student Member Beta",
      role: "MEMBER",
    },
  });

  const clubSpecs = [
    {
      name: "F-Code",
      code: "FCODE",
      description:
        "FPT University software engineering, algorithms, and competitive programming club.",
    },
    {
      name: "JS Club",
      code: "JSCLUB",
      description:
        "Japanese Software Engineers community running web engineering workshops and tech talks.",
    },
    {
      name: "F-Media",
      code: "FMEDIA",
      description:
        "Campus creative media club specializing in photography, video production, and design.",
    },
    {
      name: "DSC",
      code: "DSC",
      description:
        "Developer Student Club exploring cloud architecture, applied AI tooling, and open source.",
    },
  ] as const;

  const clubsByCode = new Map<string, { id: string; name: string }>();

  for (const spec of clubSpecs) {
    const club = await prisma.club.upsert({
      where: { name: spec.name },
      update: {
        code: spec.code,
        description: spec.description,
      },
      create: {
        name: spec.name,
        code: spec.code,
        description: spec.description,
        ownerId: organizer.id,
      },
    });
    clubsByCode.set(spec.code, { id: club.id, name: club.name });
  }

  const fcode = clubsByCode.get("FCODE")!;
  const jsClub = clubsByCode.get("JSCLUB")!;
  const fmedia = clubsByCode.get("FMEDIA")!;
  const dsc = clubsByCode.get("DSC")!;

  const eventSpecs = [
    {
      id: "seed-event-fcode-ts-backend",
      club: fcode,
      title: "Production TypeScript & Prisma API Workshop",
      category: "WORKSHOP",
      location: "Alpha Building - Room 302",
      startsAt: daysFromNow(7, 2),
      capacity: 45,
      status: "PUBLISHED",
      description:
        "Hands-on lab covering schema validation, relational modeling, and automated API testing.",
    },
    {
      id: "seed-event-jsclub-career-talk",
      club: jsClub,
      title: "Engineering in Tokyo: Full-Stack Tech Talkshow",
      category: "TALKSHOW",
      location: "Beta Auditorium - Hall A",
      startsAt: daysFromNow(12, 7),
      capacity: 120,
      status: "PUBLISHED",
      description:
        "Panel discussion on engineering culture, code review habits, and system reliability.",
    },
    {
      id: "seed-event-fmedia-visual-lab",
      club: fmedia,
      title: "Campus Event Photography & Lighting Clinic",
      category: "WORKSHOP",
      location: "Gamma Studio - Floor 2",
      startsAt: daysFromNow(16, 6),
      capacity: 35,
      status: "PUBLISHED",
      description:
        "Practical session on low-light stage framing, color grading workflows, and rapid delivery.",
    },
    {
      id: "seed-event-dsc-cloud-sprint",
      club: dsc,
      title: "DSC Cloud & AI Mini Hackathon 2026",
      category: "COMPETITION",
      location: "Innovation Hub - Main Hall",
      startsAt: daysFromNow(22, 1),
      capacity: 80,
      status: "PUBLISHED",
      description:
        "One-day team challenge building campus utility prototypes with live mentor checkpoints.",
    },
    {
      id: "seed-event-fcode-open-mixer",
      club: fcode,
      title: "New Semester Tech Clubs Welcome Mixer",
      category: "SOCIAL",
      location: "Central Courtyard Stage",
      startsAt: daysFromNow(28, 10),
      capacity: 150,
      status: "PUBLISHED",
      description:
        "Open networking night connecting freshers with project leads across all campus tech clubs.",
    },
  ] as const;

  for (const spec of eventSpecs) {
    await prisma.event.upsert({
      where: { id: spec.id },
      update: {
        clubName: spec.club.name,
        clubId: spec.club.id,
        organizerId: organizer.id,
        title: spec.title,
        category: spec.category,
        location: spec.location,
        startsAt: spec.startsAt,
        capacity: spec.capacity,
        status: spec.status,
        description: spec.description,
      },
      create: {
        id: spec.id,
        clubName: spec.club.name,
        clubId: spec.club.id,
        organizerId: organizer.id,
        title: spec.title,
        category: spec.category,
        location: spec.location,
        startsAt: spec.startsAt,
        capacity: spec.capacity,
        status: spec.status,
        description: spec.description,
      },
    });
  }

  const registrationSpecs = [
    {
      eventId: "seed-event-fcode-ts-backend",
      userId: studentOne.id,
      status: "CHECKED_IN",
    },
    {
      eventId: "seed-event-jsclub-career-talk",
      userId: studentOne.id,
      status: "REGISTERED",
    },
    {
      eventId: "seed-event-dsc-cloud-sprint",
      userId: studentOne.id,
      status: "REGISTERED",
    },
    {
      eventId: "seed-event-fcode-ts-backend",
      userId: studentTwo.id,
      status: "REGISTERED",
    },
    {
      eventId: "seed-event-fmedia-visual-lab",
      userId: studentTwo.id,
      status: "CHECKED_IN",
    },
    {
      eventId: "seed-event-fcode-open-mixer",
      userId: studentTwo.id,
      status: "REGISTERED",
    },
  ] as const;

  for (const reg of registrationSpecs) {
    await prisma.eventRegistration.upsert({
      where: {
        eventId_userId: {
          eventId: reg.eventId,
          userId: reg.userId,
        },
      },
      update: {
        status: reg.status,
      },
      create: {
        eventId: reg.eventId,
        userId: reg.userId,
        status: reg.status,
      },
    });
  }

  console.log(
    JSON.stringify({
      seeded: true,
      users: 3,
      clubs: clubSpecs.length,
      events: eventSpecs.length,
      registrations: registrationSpecs.length,
    }),
  );
}

main()
  .catch((err: unknown) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
