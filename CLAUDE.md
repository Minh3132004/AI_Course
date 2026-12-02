# CLAUDE.md

> Auto-read by Claude Code at the start of every session. Keep under 150 lines, concrete, and true to the current repo state.

## Project
**ClubHub** (Nhom01) – university club and event management web app (v2 / Gói A: 35+ features across 11 PostgreSQL models) with JWT auth & admin governance, club community (join requests, roles, announcements, follows), event CRUD/calendar/bookmarks/Q&A/feedback, atomic seat/waitlist registration with QR tickets & ±90 min conflict checks, organizer check-in/broadcast/CSV export, AI promo & feedback summaries, in-app notifications, campus analytics, and a token-based responsive UI. Full spec: `docs/PRD.md`.

## Tech stack
- Monorepo: npm workspaces (`client`, `server`)
- Frontend (`client/`): React 19 + Vite + TypeScript, plain CSS backed by design tokens (`client/src/styles/tokens.css`)
- Backend (`server/`): Node.js + Express + TypeScript (`tsx` in dev), `pino` structured JSON logging
- Database: PostgreSQL 16 via `docker-compose.yml` + Prisma ORM (**11-model schema** in `server/prisma/schema.prisma`: `User`, `Club`, `Event`, `EventRegistration`, `ClubMembership`, `ClubAnnouncement`, `ClubFollow`, `EventBookmark`, `EventComment`, `EventFeedback`, `Notification`); SQLite fallback (`schema.test.prisma` / `file:./test.db`) for isolated local test runs
- Auth & Security: `bcryptjs` password hashing, `jsonwebtoken` (JWT Bearer tokens), `zod` request validation, `helmet` headers, `express-rate-limit` throttling
- Testing, Lint & CI: Vitest + Supertest (`server/tests/`), Vitest + React Testing Library + jsdom (`client/tests/`), Playwright (`e2e/`), ESLint 9 flat config (`eslint.config.mjs`), GitHub Actions CI + Semgrep SAST + `npm audit` (`.github/workflows/ci.yml`)

## Commands
Run from repo root unless noted:
```bash
docker compose up -d      # start local PostgreSQL 16 container (port 5432)
npm install               # install all workspaces
npm run db:generate       # generate Prisma client (PostgreSQL)
npm run db:generate:test  # generate SQLite Prisma client for local tests
npm run db:migrate        # apply Prisma migrations (prisma migrate dev)
npm run dev               # start server (:3000) + client (:5173) together
npm run lint              # ESLint across server/src and client/src
npm run typecheck         # tsc --noEmit across server + client
npm test                  # Vitest + Supertest (server) and Vitest + RTL (client)
npm run test:e2e          # Playwright E2E suite against live dev server
npm run build             # typecheck + production build for server + client
```

## API routes (v1 + v2 Gói A)
- `GET /health`, `GET /api/health` – live service + PostgreSQL DB health probe
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` – JWT authentication & current user
- `GET /api/me/registrations`, `GET/PUT /api/me/profile`, `POST /api/me/change-password`, `POST /api/me/request-organizer` – tickets, profile, password & organizer upgrade
- `/api/admin`: `GET /users`, `PATCH /users/:id/status`, `PATCH /users/:id/organizer-request` – admin account lock/unlock & organizer approval (`requireAdmin`)
- `/api/clubs`: `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`, plus `POST /:id/join`, `GET /:id/members`, `PATCH /:id/members/:membershipId`, `GET/POST /:id/announcements`, `DELETE /:id/announcements/:announcementId`, `POST/DELETE /:id/follow`
- `/api/events`: `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`, `POST/DELETE /:id/register` (atomic capacity, waitlist auto-promotion, ±90 min conflict guard), `POST /:id/checkin-qr`, `GET /:id/registrations`, `GET /:id/registrations/export`, `PATCH /:id/registrations/:regId/checkin`, `GET /:id/stats`, `POST/PUT /:id/ai-promo`
- `/api/events/:id/{bookmark,comments,feedback,ai-feedback-summary,broadcast}` – `POST/DELETE /:id/bookmark`, `GET/POST /:id/comments`, `DELETE /:id/comments/:commentId`, `GET/POST /:id/feedback`, `POST /:id/ai-feedback-summary`, `POST /:id/broadcast`
- `/api/bookmarks` (`GET /`), `/api/notifications` (`GET /`, `PATCH /read-all`, `PATCH /:id/read`), `/api/analytics` (`GET /overview`)

## Project structure
- `docs/` – `problem-statement.md`, `PRD.md`, `automations.md`, `mvp-a11y-checklist.md`, `security-report.md`, `runbook.md`, `final-report.md`
- `logs/` – individual AI engineering logs (`minh.md`, `huy.md`, `hieu.md`, `nguyen.md`, `truong.md`)
- `.claude/` & `.mcp.json` – slash commands (`/test-and-fix`, `/pr-ready`), read-only subagents (`code-reviewer`, `security-auditor`), Playwright MCP config
- `.github/workflows/ci.yml` – GitHub Actions CI (`test` job with Postgres 16, `npm audit`, lint, typecheck, unit/API tests, build, Playwright E2E; `security` job running Semgrep)
- `server/prisma/` – `schema.prisma` (11-model PostgreSQL), `schema.test.prisma` (SQLite fallback), migrations, `seed.ts`
- `server/src/index.ts`, `server/src/app.ts` – bootstrap, Express app, Helmet/CORS/JSON-limit/Pino middleware, route mounting, error handler
- `server/src/middleware/` – JWT & role guards (`auth.ts`: `requireAuth`, `optionalAuth`, `requireOrganizer`, `requireAdmin`) and rate limiters (`rate-limit.ts`)
- `server/src/routes/` – `auth.ts`, `me.ts`, `admin.ts`, `clubs.ts`, `events.ts`, `engagement.ts`, `bookmarks.ts`, `notifications.ts`, `analytics.ts`
- `server/src/services/` – pure Prisma/business services (`auth-service.ts`, `profile-admin-service.ts`, `clubs-service.ts`, `club-community-service.ts`, `events-service.ts`, `registrations-service.ts`, `engagement-service.ts`, `notifications-service.ts`, `analytics-service.ts`, `ai-promo-service.ts`)
- `server/src/lib/` – shared helpers (`prisma.ts`, `jwt.ts`, `logger.ts`, `csv.ts`)
- `server/tests/` & `client/tests/` & `e2e/` – Vitest/Supertest API tests, Vitest/RTL component tests, Playwright E2E specs
- `client/src/` – `api/` (`http.ts` + typed resource clients), `styles/tokens.css`, `components/` (incl. `generated/`), `pages/`, `context/`, `types/`

## Conventions & design rules
- TypeScript `strict: true`; avoid `any` unless justified in a comment.
- Validate every request body and query with `zod` in the route layer; normalize emails to lowercase before lookup/storage.
- Return all errors as `{ "error": "<clear message>" }` with proper HTTP status (`400`, `401`, `403`, `404`, `409`, `500`, `502`).
- Use `kebab-case` for non-component files (`events-service.ts`, `auth-api.ts`) and `PascalCase` for React components (`EventCard.tsx`).
- Keep client requests relative (`/api/...`); Vite proxies `/api` to `http://localhost:3000` in dev.
- **Design tokens (Session 6 rule):** Use only the tokens in `client/src/styles/tokens.css` for colours and spacing.
- **Generated UI integration (Session 6 rule):** Place app-generator exports in `client/src/components/generated/`, wire them to `client/src/api/` without modifying backend contracts, and verify `375px` responsiveness + keyboard/label accessibility (`docs/mvp-a11y-checklist.md`).
- Only implement what is asked. List optional suggestions separately instead of silently adding features.

## Workflow & testing rules for the agent
- For any change touching more than one file: **propose a short plan first** and wait for approval.
- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` before claiming work is done.
- **Test-first red -> green (Session 4 rule):** For every new endpoint or behavior, write failing acceptance tests first, run `npm test` to confirm the expected failure, then implement the feature until tests pass.
- **Assert error paths & state (Session 4 rule):** Never ship happy-path-only tests. Explicitly assert relevant error responses (`400`, `401`, `403`, `404`, `409`, `502`) and verify post-mutation database/count state (e.g., seat counts after register/cancel).
- **Accessible E2E locators (Session 4 rule):** Use role-based and label-based locators (`getByRole`, `getByLabel`) in Playwright tests (`e2e/`) instead of brittle CSS class selectors.
- **Server-side ownership enforcement (Session 3 rule):** Always derive actor identity from `req.user.id` (verified by `requireAuth`). Never trust client-supplied `organizerId`, `ownerId`, or `userId` in request bodies; return `403` for non-owners.
- **Centralized client auth handling (Session 3 rule):** Keep token storage and `Authorization: Bearer` headers exclusively inside `client/src/api/http.ts`. Never read `localStorage` directly in feature API modules or React components.
- **Atomic capacity checks (Session 3 rule):** Wrap seat-count verification and `EventRegistration` creation inside `prisma.$transaction` so concurrent registrations cannot exceed `event.capacity`.
- Never commit directly to `main`; work on feature branches (`feat/...`, `fix/...`) and merge via PR. Never force-push or rewrite shared history.
- Never read, print, or commit `.env` files or real secrets; update `.env.example` when adding env vars.
- If a requirement is unclear in `docs/PRD.md`, ask instead of guessing.

## Security rules (Session 7)
- **Ownership on event & linked club:** Enforce server-side ownership checks on both the target resource (`event.organizerId === req.user.id`, `club.ownerId === req.user.id`) **and** any linked `clubId` when creating/updating events; return `403` for non-owners.
- **Validation & parameterized queries only:** Validate every request body and query with `zod` (bounded string lengths, numeric ranges, enums) and query the database exclusively via parameterized Prisma ORM calls—never construct raw SQL strings or use `$queryRawUnsafe`.
- **HTTP hardening & rate limits:** Keep `helmet()` security headers, strict CORS origin allowlist (`CORS_ORIGIN`), `express.json({ limit: "100kb" })`, `requireAdmin` on `/api/admin/*`, and `express-rate-limit` throttling on auth (`/api/auth/login`, `/api/auth/register`) and LLM (`/api/events/:id/ai-promo`, `/api/events/:id/ai-feedback-summary`) routes.
- **Zero secrets or stack traces in responses/logs:** Never expose stack traces, raw Prisma/upstream errors, API keys, or `passwordHash` in responses or logs; use explicit `select` projections, require `JWT_SECRET` in production, hash passwords with `bcryptjs` (`>= 10` rounds), and keep `.env`, `server/.env`, and `*.db` in `.gitignore`.
- **Untrusted text in LLM prompts & exports:** Treat all external/user text inside LLM prompts as untrusted data wrapped in `<event_data>...</event_data>` after stripping control/zero-width characters and delimiter tags; neutralize CSV formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) in exports and never render untrusted HTML via `dangerouslySetInnerHTML`.
