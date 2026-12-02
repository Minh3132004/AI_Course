# AI Engineering Log – Vũ Bình Minh (Nhom01)

> Role: Tech Lead | Student ID: DE180352 | File: `logs/minh.md`
> Individual engineering log tracking how I directed, verified, and corrected the coding agent each session.

## Session 3

### 2026-12-02 – Session 3: PostgreSQL Prisma schema (`User`, `Club`, `Event`, `EventRegistration`) & JWT auth middleware
- **Goal:** Upgrade ClubHub's database layer from M1's single-table SQLite `Event` model to a relational PostgreSQL schema (`User`, `Club`, `Event`, `EventRegistration`) via Prisma + `docker-compose.yml`, keep an isolated SQLite fallback path for local testing, and implement `requireAuth`/`optionalAuth` JWT middleware plus auth and club service boundaries.
- **Key prompt(s):**
  > "Read `docs/PRD.md` Section 4 and `CLAUDE.md`. First propose a short plan to migrate `server/prisma/schema.prisma` to PostgreSQL with `User`, `Club`, `Event` (`clubId`, `organizerId`), and `EventRegistration` (`@@unique([eventId, userId])`), plus `server/src/middleware/auth.ts`, `auth-service.ts`, and `clubs-service.ts`. Wait for approval before editing files. Keep services free of Express `req`/`res` objects and enforce `req.user.id` ownership checks."
- **What the agent did:** Proposed a file-by-file plan first, then updated `server/prisma/schema.prisma` with the 4 relational models and foreign keys, added `server/src/middleware/auth.ts` (`requireAuth`, `optionalAuth`) with Express `Request` type augmentation, created `server/src/services/auth-service.ts` and `clubs-service.ts`, and wired `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, and `/api/clubs` in `server/src/app.ts`.
- **What I checked:** Inspected the Prisma schema relations (`onDelete` behavior and unique constraints), ran `npm run db:generate`, `npm run typecheck`, and `npm run build`, reviewed the full diff of `auth.ts`, `auth-service.ts`, and `events-service.ts`, and manually tested `register -> login -> me -> create club -> create event` against PostgreSQL in Docker.
- **What was wrong / what I changed:**
  1. On the first pass, the agent allowed `organizerId` as an optional field in `createEventSchema` in `server/src/routes/events.ts`, which would let a client spoof event ownership. I removed `organizerId` from the Zod payload and forced `createEvent` to take `organizerId` exclusively from `req.user.id`.
  2. `getUserById` in `auth-service.ts` used `prisma.user.findUnique` without a `select` block, leaking `passwordHash` into `GET /api/auth/me`. I replaced it with an explicit `PUBLIC_USER_SELECT` projection (`id`, `email`, `name`, `role`, `createdAt`).
  3. Updated `CLAUDE.md` with the PostgreSQL stack, new routes, and explicit Session 3 ownership and centralized HTTP client workflow rules so future agent sessions inherit them automatically.
- **What I learned:** Requiring a plan before multi-file edits catches architectural drift early, but you still have to audit every route-to-service boundary for trust-boundary bugs like client-supplied IDs and over-fetched Prisma fields.

---

## Final reflection (Session 10)
*(To be completed in Session 10, ~1 page covering the four course prompts:)*
1. How did your way of working with the agent change from Session 1 to Session 9?
2. One situation where the agent saved you a lot of time, and one where it cost you time.
3. Which parts of the product can you explain line by line? Which parts can't you, and why?
4. Your personal rules for using coding agents from now on (3–5 rules).
