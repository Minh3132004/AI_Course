import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export type ActiveRegistrationStatus = "REGISTERED" | "CHECKED_IN";
export type RegistrationStatus = ActiveRegistrationStatus | "CANCELLED";

const ACTIVE_REGISTRATION_STATUSES: ActiveRegistrationStatus[] = [
  "REGISTERED",
  "CHECKED_IN",
];

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} satisfies Prisma.UserSelect;

const REGISTRATION_INCLUDE = {
  user: {
    select: USER_PUBLIC_SELECT,
  },
} satisfies Prisma.EventRegistrationInclude;

const USER_REGISTRATION_EVENT_INCLUDE = {
  organizer: {
    select: USER_PUBLIC_SELECT,
  },
  club: {
    select: {
      id: true,
      name: true,
      code: true,
    },
  },
  _count: {
    select: {
      registrations: {
        where: {
          status: {
            in: ACTIVE_REGISTRATION_STATUSES,
          },
        },
      },
    },
  },
} satisfies Prisma.EventInclude;

export class ServiceError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
  }
}

export type RegistrationWithUser = Prisma.EventRegistrationGetPayload<{
  include: typeof REGISTRATION_INCLUDE;
}>;

export type RegisterEventResult = RegistrationWithUser & {
  registeredCount: number;
  eventStatus: string;
};

export interface CancelRegistrationResult {
  id: string;
  eventId: string;
  userId: string;
  status: "CANCELLED";
  registeredCount: number;
  eventStatus: string;
}

type UserRegistrationEventPayload = Prisma.EventGetPayload<{
  include: typeof USER_REGISTRATION_EVENT_INCLUDE;
}>;

export interface UserRegistrationWithEvent {
  id: string;
  eventId: string;
  userId: string;
  status: ActiveRegistrationStatus;
  createdAt: Date;
  event: UserRegistrationEventPayload & {
    registeredCount: number;
    isRegistered: true;
    myRegistrationStatus: ActiveRegistrationStatus;
  };
}

export interface EventStats {
  eventId: string;
  capacity: number;
  registeredCount: number;
  checkedInCount: number;
  remainingSeats: number;
  fillRate: number;
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === "P2002"
  );
}

export async function registerForEvent(
  eventId: string,
  userId: string,
): Promise<RegisterEventResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new ServiceError(404, "Event not found");
      }

      if (event.status !== "PUBLISHED" && event.status !== "FULL") {
        throw new ServiceError(409, "Event is not open for registration");
      }

      const existing = await tx.eventRegistration.findUnique({
        where: {
          eventId_userId: { eventId, userId },
        },
      });

      if (existing && existing.status !== "CANCELLED") {
        throw new ServiceError(409, "Already registered");
      }

      const activeCount = await tx.eventRegistration.count({
        where: {
          eventId,
          status: { in: ACTIVE_REGISTRATION_STATUSES },
        },
      });

      if (event.status === "FULL" || activeCount >= event.capacity) {
        throw new ServiceError(409, "Event is full");
      }

      const registration = existing
        ? await tx.eventRegistration.update({
            where: { id: existing.id },
            data: { status: "REGISTERED", createdAt: new Date() },
            include: REGISTRATION_INCLUDE,
          })
        : await tx.eventRegistration.create({
            data: {
              eventId,
              userId,
              status: "REGISTERED",
            },
            include: REGISTRATION_INCLUDE,
          });

      const nextCount = activeCount + 1;
      let nextEventStatus = event.status;
      if (nextCount >= event.capacity && event.status === "PUBLISHED") {
        await tx.event.update({
          where: { id: eventId },
          data: { status: "FULL" },
        });
        nextEventStatus = "FULL";
      }

      return {
        ...registration,
        registeredCount: nextCount,
        eventStatus: nextEventStatus,
      };
    });
  } catch (err) {
    if (err instanceof ServiceError) {
      throw err;
    }
    if (isUniqueConstraintError(err)) {
      throw new ServiceError(409, "Already registered");
    }
    throw err;
  }
}

export async function cancelRegistration(
  eventId: string,
  userId: string,
): Promise<CancelRegistrationResult> {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new ServiceError(404, "Event not found");
    }

    const existing = await tx.eventRegistration.findUnique({
      where: {
        eventId_userId: { eventId, userId },
      },
    });

    if (!existing || existing.status === "CANCELLED") {
      throw new ServiceError(404, "Registration not found");
    }

    const updated = await tx.eventRegistration.update({
      where: { id: existing.id },
      data: { status: "CANCELLED" },
    });

    const activeCount = await tx.eventRegistration.count({
      where: {
        eventId,
        status: { in: ACTIVE_REGISTRATION_STATUSES },
      },
    });

    let nextEventStatus = event.status;
    if (event.status === "FULL" && activeCount < event.capacity) {
      await tx.event.update({
        where: { id: eventId },
        data: { status: "PUBLISHED" },
      });
      nextEventStatus = "PUBLISHED";
    }

    return {
      id: updated.id,
      eventId: updated.eventId,
      userId: updated.userId,
      status: "CANCELLED",
      registeredCount: activeCount,
      eventStatus: nextEventStatus,
    };
  });
}

export async function listEventRegistrations(
  eventId: string,
  actorId: string,
): Promise<RegistrationWithUser[]> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, organizerId: true },
  });

  if (!event) {
    throw new ServiceError(404, "Event not found");
  }

  if (event.organizerId !== actorId) {
    throw new ServiceError(403, "Only the event organizer can view attendees");
  }

  return prisma.eventRegistration.findMany({
    where: {
      eventId,
      status: { in: ACTIVE_REGISTRATION_STATUSES },
    },
    include: REGISTRATION_INCLUDE,
    orderBy: { createdAt: "asc" },
  });
}

export async function toggleCheckIn(
  eventId: string,
  registrationId: string,
  actorId: string,
  desiredStatus?: ActiveRegistrationStatus,
): Promise<RegistrationWithUser> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, organizerId: true },
  });

  if (!event) {
    throw new ServiceError(404, "Event not found");
  }

  if (event.organizerId !== actorId) {
    throw new ServiceError(403, "Only the event organizer can view attendees");
  }

  const existing = await prisma.eventRegistration.findUnique({
    where: { id: registrationId },
  });

  if (!existing || existing.eventId !== eventId || existing.status === "CANCELLED") {
    throw new ServiceError(404, "Registration not found");
  }

  const nextStatus: ActiveRegistrationStatus =
    desiredStatus ?? (existing.status === "CHECKED_IN" ? "REGISTERED" : "CHECKED_IN");

  return prisma.eventRegistration.update({
    where: { id: existing.id },
    data: { status: nextStatus },
    include: REGISTRATION_INCLUDE,
  });
}

export async function listUserRegistrations(
  userId: string,
): Promise<UserRegistrationWithEvent[]> {
  const registrations = await prisma.eventRegistration.findMany({
    where: {
      userId,
      status: { in: ACTIVE_REGISTRATION_STATUSES },
    },
    include: {
      event: {
        include: USER_REGISTRATION_EVENT_INCLUDE,
      },
    },
    orderBy: [{ event: { startsAt: "asc" } }, { createdAt: "desc" }],
  });

  return registrations.map((reg) => {
    const status = reg.status as ActiveRegistrationStatus;
    return {
      id: reg.id,
      eventId: reg.eventId,
      userId: reg.userId,
      status,
      createdAt: reg.createdAt,
      event: {
        ...reg.event,
        registeredCount: reg.event._count.registrations,
        isRegistered: true,
        myRegistrationStatus: status,
      },
    };
  });
}

export async function getEventStats(
  eventId: string,
  userId: string,
): Promise<EventStats> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, organizerId: true, capacity: true },
  });

  if (!event) {
    throw new ServiceError(404, "Event not found");
  }

  if (event.organizerId !== userId) {
    throw new ServiceError(403, "Only the event organizer can view attendees");
  }

  const [registeredCount, checkedInCount] = await Promise.all([
    prisma.eventRegistration.count({
      where: {
        eventId,
        status: { in: ACTIVE_REGISTRATION_STATUSES },
      },
    }),
    prisma.eventRegistration.count({
      where: {
        eventId,
        status: "CHECKED_IN",
      },
    }),
  ]);

  const remainingSeats = Math.max(0, event.capacity - registeredCount);
  const fillRate =
    event.capacity > 0 ? Math.round((registeredCount / event.capacity) * 100) : 0;

  return {
    eventId: event.id,
    capacity: event.capacity,
    registeredCount,
    checkedInCount,
    remainingSeats,
    fillRate,
  };
}
