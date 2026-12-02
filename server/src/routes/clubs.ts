import { Router } from "express";
import { z } from "zod";
import { optionalImageUrlSchema } from "../lib/validation.js";
import { optionalAuth, requireAuth, requireOrganizer } from "../middleware/auth.js";
import {
  ClubCommunityError,
  createClubAnnouncement,
  deleteClubAnnouncement,
  followClub,
  listClubAnnouncements,
  listClubMembers,
  requestJoinClub,
  reviewClubMembership,
  unfollowClub,
} from "../services/club-community-service.js";
import {
  ClubServiceError,
  createClub,
  deleteClub,
  getClubById,
  listClubs,
  updateClub,
} from "../services/clubs-service.js";

const clubNameSchema = z
  .string({ required_error: "Club name is required" })
  .trim()
  .min(2, "Club name must be at least 2 characters")
  .max(80, "Club name must be at most 80 characters");

const clubCodeSchema = z
  .string()
  .trim()
  .max(20, "Club code must be at most 20 characters");

const clubDescriptionSchema = z
  .string()
  .trim()
  .max(1500, "Description must be at most 1500 characters");

const createClubSchema = z.object({
  name: clubNameSchema,
  code: clubCodeSchema.optional().default(""),
  description: clubDescriptionSchema.optional().default(""),
  bannerImageUrl: optionalImageUrlSchema,
});

const updateClubSchema = z
  .object({
    name: clubNameSchema.optional(),
    code: clubCodeSchema.optional(),
    description: clubDescriptionSchema.optional(),
    bannerImageUrl: optionalImageUrlSchema,
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required to update",
  );

const listClubsQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
});

const joinClubBodySchema = z
  .object({
    note: z.string().trim().max(500, "Note must be at most 500 characters").optional(),
  })
  .optional();

const reviewMembershipBodySchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"], {
    required_error: "Status must be APPROVED or REJECTED",
  }),
  role: z.enum(["MEMBER", "CORE_TEAM", "PRESIDENT"]).optional(),
});

const createAnnouncementBodySchema = z.object({
  title: z
    .string({ required_error: "Title is required" })
    .trim()
    .min(1, "Title is required")
    .max(120, "Title must be at most 120 characters"),
  content: z
    .string({ required_error: "Content is required" })
    .trim()
    .min(1, "Content is required")
    .max(3000, "Content must be at most 3000 characters"),
  pinned: z.boolean().optional(),
});

export const clubsRouter = Router();

clubsRouter.get("/", optionalAuth, async (req, res, next) => {
  try {
    const parsed = listClubsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid query parameters" });
      return;
    }

    const clubs = await listClubs(
      {
        search: parsed.data.search || undefined,
      },
      req.user?.id,
    );
    res.json(clubs);
  } catch (err) {
    next(err);
  }
});

clubsRouter.get("/:id", optionalAuth, async (req, res, next) => {
  try {
    const club = await getClubById(req.params.id, req.user?.id);
    if (!club) {
      res.status(404).json({ error: "Club not found" });
      return;
    }
    res.json(club);
  } catch (err) {
    next(err);
  }
});

clubsRouter.post("/", requireAuth, requireOrganizer, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = createClubSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const created = await createClub(parsed.data, req.user.id);
    res.status(201).json(created);
  } catch (err) {
    if (err instanceof ClubServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.put("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = updateClubSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const updated = await updateClub(req.params.id, parsed.data, req.user.id);
    if (!updated) {
      res.status(404).json({ error: "Club not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    if (err instanceof ClubServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const deleted = await deleteClub(req.params.id, req.user.id);
    if (!deleted) {
      res.status(404).json({ error: "Club not found" });
      return;
    }
    res.status(204).send();
  } catch (err) {
    if (err instanceof ClubServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.post("/:id/join", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = joinClubBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const membership = await requestJoinClub(
      req.params.id,
      req.user.id,
      parsed.data?.note,
    );
    res.status(201).json(membership);
  } catch (err) {
    if (err instanceof ClubCommunityError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.get("/:id/members", async (req, res, next) => {
  try {
    const members = await listClubMembers(req.params.id);
    res.json(members);
  } catch (err) {
    if (err instanceof ClubCommunityError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.patch(
  "/:id/members/:membershipId",
  requireAuth,
  async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const parsed = reviewMembershipBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
        return;
      }

      const updated = await reviewClubMembership(
        req.params.id,
        req.params.membershipId,
        req.user.id,
        parsed.data,
      );
      res.json(updated);
    } catch (err) {
      if (err instanceof ClubCommunityError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);

clubsRouter.get("/:id/announcements", async (req, res, next) => {
  try {
    const announcements = await listClubAnnouncements(req.params.id);
    res.json(announcements);
  } catch (err) {
    if (err instanceof ClubCommunityError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.post("/:id/announcements", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = createAnnouncementBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
      return;
    }

    const created = await createClubAnnouncement(
      req.params.id,
      req.user.id,
      parsed.data,
    );
    res.status(201).json(created);
  } catch (err) {
    if (err instanceof ClubCommunityError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.delete(
  "/:id/announcements/:announcementId",
  requireAuth,
  async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      await deleteClubAnnouncement(
        req.params.id,
        req.params.announcementId,
        req.user.id,
      );
      res.status(204).send();
    } catch (err) {
      if (err instanceof ClubCommunityError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);

clubsRouter.post("/:id/follow", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const result = await followClub(req.params.id, req.user.id);
    res.status(201).json(result);
  } catch (err) {
    if (err instanceof ClubCommunityError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});

clubsRouter.delete("/:id/follow", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const result = await unfollowClub(req.params.id, req.user.id);
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof ClubCommunityError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
});
