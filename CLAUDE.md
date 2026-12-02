# CLAUDE.md

> Auto-read by Claude Code at the start of every session. Keep under 150 lines, concrete, and true to the current repo state.

## Project
**ClubHub** (Nhom01) – university club and event management web app with authentication, club profiles, seat-capacity registrations, organizer ownership guards, and an AI promo/checklist assistant (Session 5). Full spec: `docs/PRD.md`. Problem statement: `docs/problem-statement.md`.

## Tech stack
- Monorepo: npm workspaces (`client`, `server`)
- Frontend (`client/`): React + Vite + TypeScript, plain CSS (no UI library)
- Backend (`server/`): Node.js + Express + TypeScript (`tsx` in dev)
- Database: PostgreSQL 16 via `docker-compose.yml` + Prisma ORM (`server/prisma/schema.prisma`); SQLite fallback (`file:./test.db`) available for isolated local tests when Docker is unavailable
- Auth & Validation: `bcryptjs` password hashing, `jsonwebtoken` (JWT Bearer tokens), `zod` request validation

## Commands
Run from repo root unless noted:
```bash
docker compose up -d      # start local PostgreSQL 16 container (port 5432)
npm install               # install all workspaces
npm run db:generate       # generate Prisma client
npm run db:migrate        # apply Prisma migrations (prisma migrate dev)
npm run db:seed           # seed sample clubs, organizer/member accounts, and events (if configured)
npm run dev               # start server (:3000) + client (:5173) together
npm run typecheck         # tsc --noEmit across server + client
npm run build             # typecheck + production build for server + client
```
*(Automated test suites with Vitest/Supertest/Playwright and ESLint will be added in Session 4.)*

## API routes (Session 3)
- `GET /api/health` – service health check
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` – JWT authentication & current user profile
- `GET /api/clubs`, `GET /api/clubs/:id`, `POST /api/clubs`, `PUT /api/clubs/:id`, `DELETE /api/clubs/:id` – club directory & owner-guarded management
- `GET /api/events`, `GET /api/events/:id`, `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id` – event CRUD & filtering (writes require auth; updates/deletes require organizer ownership)
- `POST /api/events/:id/register`, `DELETE /api/events/:id/register` – student event registration & cancellation with capacity checks

## Project structure
- `docs/` – `problem-statement.md`, `PRD.md`
- `logs/` – individual AI engineering logs (`minh.md`, `huy.md`, `hieu.md`, `nguyen.md`, `truong.md`)
- `docker-compose.yml` – local PostgreSQL 16 service definition
- `server/prisma/schema.prisma` – `User`, `Club`, `Event`, `EventRegistration` models and migrations
- `server/src/index.ts` – server bootstrap (loads env, listens on `PORT`)
- `server/src/app.ts` – Express app, CORS/JSON middleware, route mounting, unified error handler
- `server/src/middleware/auth.ts` – JWT verification (`requireAuth`, `optionalAuth`) attaching `req.user`
- `server/src/routes/` – one Express router per resource (`auth.ts`, `clubs.ts`, `events.ts`); `zod` validation here
- `server/src/services/` – business logic & Prisma calls (`auth-service.ts`, `clubs-service.ts`, `events-service.ts`); no Express `req`/`res` objects here
- `server/src/lib/prisma.ts` – shared `PrismaClient` singleton
- `client/src/api/http.ts` – centralized `fetch` wrapper, Bearer token storage, and error parsing
- `client/src/api/` – typed API clients (`auth-api.ts`, `clubs-api.ts`, `events-api.ts`) built on `http.ts`
- `client/src/pages/` – top-level views (`EventsPage.tsx`, `AuthPage.tsx`, `ClubsPage.tsx`)
- `client/src/components/` – reusable UI components (`EventForm.tsx`, `EventCard.tsx`, auth/club components)
- `client/src/types/` – shared frontend TypeScript types

## Conventions
- TypeScript `strict: true`; avoid `any` unless justified in a comment.
- Validate every request body and query with `zod` in the route layer; normalize emails to lowercase before lookup/storage.
- Return all errors as `{ "error": "<clear message>" }` with proper HTTP status (`400`, `401`, `403`, `404`, `409`, `500`).
- Use `kebab-case` for non-component files (`events-service.ts`, `auth-api.ts`) and `PascalCase` for React components (`EventCard.tsx`).
- Keep client requests relative (`/api/...`); Vite proxies `/api` to `http://localhost:3000` in dev.
- Only implement what is asked. List optional suggestions separately instead of silently adding features.

## Workflow rules for the agent
- For any change touching more than one file: **propose a short plan first** and wait for approval.
- Run `npm run typecheck` and `npm run build` before claiming work is done.
- **Server-side ownership enforcement (Session 3 rule):** Always derive actor identity from `req.user.id` (verified by `requireAuth`) in routes/services when creating or checking ownership of clubs and events. Never trust client-supplied `organizerId`, `ownerId`, or `userId` in request bodies; return HTTP `403` when a non-owner attempts to modify or delete a resource.
- **Centralized client auth handling (Session 3 rule):** Keep token persistence and `Authorization: Bearer <token>` header attachment exclusively inside `client/src/api/http.ts`. Feature API modules (`events-api.ts`, `clubs-api.ts`, `auth-api.ts`) and React components must never read `localStorage` directly or construct manual auth headers.
- **Atomic capacity checks (Session 3 rule):** Wrap event seat-count verification and `EventRegistration` creation inside `prisma.$transaction` so concurrent registrations cannot exceed `event.capacity`.
- Never commit directly to `main`; work on feature branches (`feat/...`, `fix/...`) and merge via PR.
- Never run `git push --force` or reset shared history.
- Never read, print, or commit `.env` files or real secrets; update `.env.example` when adding env vars.
- If a requirement is unclear in `docs/PRD.md`, ask instead of guessing.

## Security rules (expanded in Session 7)
- Never expose stack traces, raw Prisma errors, or `passwordHash` in any API response; use explicit `select` projections when returning user records.
- Require `JWT_SECRET` from environment variables (never hardcode a fallback secret in production paths) and hash passwords with `bcryptjs` (`>= 10` rounds).
- Keep `.env`, `server/.env`, and SQLite `*.db` files in `.gitignore`.
