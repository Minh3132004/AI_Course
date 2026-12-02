import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";

const BCRYPT_SALT_ROUNDS = 10;
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "ClubHubDemo123!";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Admin123!";

function daysFromNow(days: number, hourUtc = 2): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

async function main(): Promise<void> {
  const [passwordHash, adminPasswordHash] = await Promise.all([
    bcrypt.hash(DEMO_PASSWORD, BCRYPT_SALT_ROUNDS),
    bcrypt.hash(ADMIN_PASSWORD, BCRYPT_SALT_ROUNDS),
  ]);

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@fpt.edu.vn" },
    update: {
      name: "ClubHub Campus Admin",
      role: "ADMIN",
      studentId: "DE180352",
      major: "Software Engineering",
      bio: "Campus student affairs and club platform administrator.",
      isActive: true,
    },
    create: {
      email: "admin@fpt.edu.vn",
      passwordHash: adminPasswordHash,
      name: "ClubHub Campus Admin",
      role: "ADMIN",
      studentId: "DE180352",
      major: "Software Engineering",
      bio: "Campus student affairs and club platform administrator.",
      isActive: true,
    },
  });

  const organizer = await prisma.user.upsert({
    where: { email: "organizer.demo@clubhub.local" },
    update: {
      name: "Campus Organizer Demo",
      role: "ORGANIZER",
      studentId: "SE180101",
      major: "Software Engineering",
      bio: "Lead organizer coordinating campus tech workshops and club events.",
    },
    create: {
      email: "organizer.demo@clubhub.local",
      passwordHash,
      name: "Campus Organizer Demo",
      role: "ORGANIZER",
      studentId: "SE180101",
      major: "Software Engineering",
      bio: "Lead organizer coordinating campus tech workshops and club events.",
    },
  });

  const studentOne = await prisma.user.upsert({
    where: { email: "student1.demo@clubhub.local" },
    update: {
      name: "Student Member Alpha",
      role: "MEMBER",
      studentId: "SE180205",
      major: "Artificial Intelligence",
      bio: "Interested in backend systems, AI engineering, and hackathons.",
    },
    create: {
      email: "student1.demo@clubhub.local",
      passwordHash,
      name: "Student Member Alpha",
      role: "MEMBER",
      studentId: "SE180205",
      major: "Artificial Intelligence",
      bio: "Interested in backend systems, AI engineering, and hackathons.",
    },
  });

  const studentTwo = await prisma.user.upsert({
    where: { email: "student2.demo@clubhub.local" },
    update: {
      name: "Student Member Beta",
      role: "MEMBER",
      studentId: "GD180312",
      major: "Graphic Design",
      bio: "Creative media enthusiast focused on campus photography and visual design.",
    },
    create: {
      email: "student2.demo@clubhub.local",
      passwordHash,
      name: "Student Member Beta",
      role: "MEMBER",
      studentId: "GD180312",
      major: "Graphic Design",
      bio: "Creative media enthusiast focused on campus photography and visual design.",
    },
  });

  const clubSpecs = [
    {
      name: "F-Code",
      code: "FCODE",
      category: "TECH",
      description:
        "FPT University software engineering, algorithms, and competitive programming club.",
      bannerImageUrl: "/images/club-tech.jpg",
    },
    {
      name: "JS Club",
      code: "JSCLUB",
      category: "TECH",
      description:
        "Japanese Software Engineers community running web engineering workshops and tech talks.",
      bannerImageUrl: "/images/event-workshop.jpg",
    },
    {
      name: "F-Media",
      code: "FMEDIA",
      category: "MEDIA",
      description:
        "Campus creative media club specializing in photography, video production, and design.",
      bannerImageUrl: "/images/club-creative.jpg",
    },
    {
      name: "DSC",
      code: "DSC",
      category: "TECH",
      description:
        "Developer Student Club exploring cloud architecture, applied AI tooling, and open source.",
      bannerImageUrl: "/images/hero-campus.jpg",
    },
  ] as const;

  const clubsByCode = new Map<string, { id: string; name: string }>();

  for (const spec of clubSpecs) {
    const club = await prisma.club.upsert({
      where: { name: spec.name },
      update: {
        code: spec.code,
        category: spec.category,
        description: spec.description,
        bannerImageUrl: spec.bannerImageUrl,
      },
      create: {
        name: spec.name,
        code: spec.code,
        category: spec.category,
        description: spec.description,
        bannerImageUrl: spec.bannerImageUrl,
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
      title: "React & AI Agents Workshop",
      category: "WORKSHOP",
      location: "Alpha Building - Room 302",
      startsAt: daysFromNow(7, 2),
      capacity: 45,
      status: "PUBLISHED",
      description:
        "Hands-on lab building interactive React 19 interfaces wired to structured AI agent workflows.",
      coverImageUrl: "/images/event-workshop.jpg",
    },
    {
      id: "seed-event-jsclub-career-talk",
      club: jsClub,
      title: "TypeScript & Prisma Architecture Talk",
      category: "TALKSHOW",
      location: "Beta Auditorium - Hall A",
      startsAt: daysFromNow(12, 7),
      capacity: 120,
      status: "PUBLISHED",
      description:
        "Deep-dive panel on strict TypeScript contracts, relational Prisma modeling, and production reliability.",
      coverImageUrl: "/images/event-talkshow.jpg",
    },
    {
      id: "seed-event-fmedia-visual-lab",
      club: fmedia,
      title: "Campus Short Film & Lighting Sprint",
      category: "COMPETITION",
      location: "Gamma Studio - Floor 2",
      startsAt: daysFromNow(16, 6),
      capacity: 35,
      status: "PUBLISHED",
      description:
        "Timed creative sprint on low-light stage framing, color grading workflows, and short-form storytelling.",
      coverImageUrl: "/images/event-media.jpg",
    },
    {
      id: "seed-event-dsc-cloud-sprint",
      club: dsc,
      title: "Cloud Native & Gemini Hackathon",
      category: "COMPETITION",
      location: "Innovation Hub - Main Hall",
      startsAt: daysFromNow(22, 1),
      capacity: 80,
      status: "PUBLISHED",
      description:
        "One-day team challenge building cloud-native campus prototypes powered by Gemini with live mentor checkpoints.",
      coverImageUrl: "/images/event-hackathon.jpg",
    },
    {
      id: "seed-event-fcode-open-mixer",
      club: fmedia,
      title: "Acoustic Night & Club Open House",
      category: "SOCIAL",
      location: "Central Courtyard Stage",
      startsAt: daysFromNow(28, 10),
      capacity: 150,
      status: "PUBLISHED",
      description:
        "Evening acoustic showcase and open networking night welcoming freshers across all FPT campus clubs.",
      coverImageUrl: "/images/event-social.jpg",
    },
    {
      id: "seed-event-dsc-campus-showcase",
      club: dsc,
      title: "FPT Campus Tech Showcase & Demo Day",
      category: "TALKSHOW",
      location: "Campus Plaza & Innovation Atrium",
      startsAt: daysFromNow(32, 3),
      capacity: 200,
      status: "PUBLISHED",
      description:
        "Live student product demos, alumni lightning talks, and engineering career Q&A across the campus courtyard.",
      coverImageUrl: "/images/hero-campus.jpg",
    },
    {
      id: "seed-event-fcode-systems-clinic",
      club: fcode,
      title: "Distributed Systems & Backend Clinic",
      category: "WORKSHOP",
      location: "Alpha Building - Lab 405",
      startsAt: daysFromNow(36, 2),
      capacity: 50,
      status: "PUBLISHED",
      description:
        "Practical debugging clinic covering PostgreSQL indexing, transactional queues, and API resilience under load.",
      coverImageUrl: "/images/club-tech.jpg",
    },
    {
      id: "seed-event-fmedia-design-jam",
      club: fmedia,
      title: "Creative Zine & Campus Visual Design Jam",
      category: "SOCIAL",
      location: "Gamma Creative Commons",
      startsAt: daysFromNow(40, 8),
      capacity: 60,
      status: "PUBLISHED",
      description:
        "Collaborative poster, typography, and editorial photography jam bringing together campus designers and storytellers.",
      coverImageUrl: "/images/club-creative.jpg",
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
        coverImageUrl: spec.coverImageUrl,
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
        coverImageUrl: spec.coverImageUrl,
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

  const announcementSpecs = [
    {
      id: "seed-announcement-fcode-1",
      clubId: fcode.id,
      authorId: organizer.id,
      title: "Spring Semester Backend Study Group Schedule",
      content:
        "Weekly TypeScript and PostgreSQL mentoring sessions start this Saturday at Alpha Room 302. Bring your laptop with Node 20+ installed.",
      pinned: true,
    },
    {
      id: "seed-announcement-dsc-1",
      clubId: dsc.id,
      authorId: organizer.id,
      title: "Cloud & AI Hackathon Team Registration Open",
      content:
        "Form teams of 3 to 4 students before the kickoff checkpoint. Mentors from local tech teams will review architecture proposals on-site.",
      pinned: false,
    },
  ] as const;

  for (const announcement of announcementSpecs) {
    await prisma.clubAnnouncement.upsert({
      where: { id: announcement.id },
      update: {
        clubId: announcement.clubId,
        authorId: announcement.authorId,
        title: announcement.title,
        content: announcement.content,
        pinned: announcement.pinned,
      },
      create: {
        id: announcement.id,
        clubId: announcement.clubId,
        authorId: announcement.authorId,
        title: announcement.title,
        content: announcement.content,
        pinned: announcement.pinned,
      },
    });
  }

  const commentSpecs = [
    {
      id: "seed-comment-1",
      eventId: "seed-event-fcode-ts-backend",
      userId: studentOne.id,
      content:
        "Do we need Docker running locally before the workshop, or will SQLite fallback work for the exercises?",
    },
    {
      id: "seed-comment-2",
      eventId: "seed-event-fcode-ts-backend",
      userId: organizer.id,
      content:
        "Both work! We recommend Docker for PostgreSQL 16, and we also provide the SQLite test setup if you are on a lightweight laptop.",
    },
  ] as const;

  for (const comment of commentSpecs) {
    await prisma.eventComment.upsert({
      where: { id: comment.id },
      update: {
        eventId: comment.eventId,
        userId: comment.userId,
        content: comment.content,
      },
      create: {
        id: comment.id,
        eventId: comment.eventId,
        userId: comment.userId,
        content: comment.content,
      },
    });
  }

  const feedbackSpecs = [
    {
      eventId: "seed-event-fcode-ts-backend",
      userId: studentOne.id,
      rating: 5,
      comment:
        "Super practical Prisma and zod walkthrough — the live testing exercises made backend patterns click immediately.",
    },
    {
      eventId: "seed-event-fcode-ts-backend",
      userId: studentTwo.id,
      rating: 4,
      comment:
        "Great pacing and helpful mentors. Would love 15 extra minutes for Q&A at the end.",
    },
    {
      eventId: "seed-event-fmedia-visual-lab",
      userId: adminUser.id,
      rating: 5,
      comment:
        "Well-organized lighting clinic with clear demonstrations for campus event coverage.",
    },
  ] as const;

  for (const feedback of feedbackSpecs) {
    await prisma.eventFeedback.upsert({
      where: {
        eventId_userId: {
          eventId: feedback.eventId,
          userId: feedback.userId,
        },
      },
      update: {
        rating: feedback.rating,
        comment: feedback.comment,
      },
      create: {
        eventId: feedback.eventId,
        userId: feedback.userId,
        rating: feedback.rating,
        comment: feedback.comment,
      },
    });
  }

  const notificationSpecs = [
    {
      id: "seed-notification-welcome-1",
      userId: studentOne.id,
      type: "WELCOME",
      title: "Welcome to ClubHub!",
      message:
        "Explore upcoming FPT campus workshops, bookmark favorite sessions, and track your event tickets in one place.",
      link: "/events",
      read: false,
    },
    {
      id: "seed-notification-welcome-2",
      userId: studentTwo.id,
      type: "WELCOME",
      title: "Welcome to ClubHub!",
      message:
        "You are registered for upcoming F-Code and F-Media sessions. Check your notifications for organizer updates.",
      link: "/events/seed-event-fmedia-visual-lab",
      read: false,
    },
  ] as const;

  for (const notification of notificationSpecs) {
    await prisma.notification.upsert({
      where: { id: notification.id },
      update: {
        userId: notification.userId,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        link: notification.link,
        read: notification.read,
      },
      create: {
        id: notification.id,
        userId: notification.userId,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        link: notification.link,
        read: notification.read,
      },
    });
  }

  console.log(
    JSON.stringify({
      seeded: true,
      users: 4,
      clubs: clubSpecs.length,
      events: eventSpecs.length,
      registrations: registrationSpecs.length,
      announcements: announcementSpecs.length,
      comments: commentSpecs.length,
      feedbacks: feedbackSpecs.length,
      notifications: notificationSpecs.length,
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
