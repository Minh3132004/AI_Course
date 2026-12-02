# CLAUDE.md

> Auto-read by Claude Code at the start of every session. Keep under 150 lines, concrete, and true to the current repo state.

## Project
**ClubHub** (Nhom01) – university club and event management web app with authentication, club profiles, seat-capacity registrations, check-in/CSV export, organizer ownership guards, an AI promo/checklist assistant (Session 5), and a token-based responsive UI (Session 6). Full spec: `docs/PRD.md`. Problem statement: `docs/problem-statement.md`.

## Tech stack
- Monorepo: npm workspaces (`client`, `server`)
- Frontend (`client/`): React 19 + Vite + TypeScript, plain CSS backed by design tokens (`client/src/styles/tokens.css`)
- Backend (`server/`): Node.js + Express + TypeScript (`tsx` in dev)
- Database: PostgreSQL 16 via `docker-compose.yml` + Prisma ORM (`server/prisma/schema.prisma`); SQLite fallback (`file:./test.db` + `schema.test.prisma`) for isolated local test runs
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

## API routes (Sessions 3–6)
- `GET /api/health` – service health check
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` – JWT authentication & current user profile
- `GET /api/me/registrations` – authenticated student's registered events
- `GET /api/clubs`, `GET /api/clubs/:id`, `POST /api/clubs`, `PUT /api/clubs/:id`, `DELETE /api/clubs/:id` – club directory & owner-guarded management
- `GET /api/events`, `GET /api/events/:id`, `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id` – event CRUD & filtering (writes require auth; updates/deletes require organizer ownership)
- `POST /api/events/:id/register`, `DELETE /api/events/:id/register` – student registration & cancellation with atomic capacity checks
- `GET /api/events/:id/registrations`, `GET /api/events/:id/registrations/export`, `PATCH /api/events/:id/registrations/:regId/checkin`, `GET /api/events/:id/stats` – organizer attendee list, CSV export, check-in toggle, and attendance/fill-rate stats
- `POST /api/events/:id/ai-promo`, `PUT /api/events/:id/ai-promo` – organizer AI promo & prep checklist generation and editable draft persistence

## Project structure
- `docs/` – `problem-statement.md`, `PRD.md`, `automations.md`, `mvp-a11y-checklist.md`, `security-report.md`
- `logs/` – individual AI engineering logs (`minh.md`, `huy.md`, `hieu.md`, `nguyen.md`, `truong.md`)
- `.claude/` & `.mcp.json` – slash commands (`/test-and-fix`, `/pr-ready`), read-only subagents (`code-reviewer`, `security-auditor`), Playwright MCP config
- `.github/workflows/ci.yml` – GitHub Actions CI (`test` job with Postgres 16, `npm audit`, lint, typecheck, unit/API tests, build, Playwright E2E; `security` job running Semgrep)
- `docker-compose.yml`, `eslint.config.mjs`, `playwright.config.ts` – local DB, linter, and E2E configuration
- `server/prisma/` – `schema.prisma` (PostgreSQL), `schema.test.prisma` (SQLite fallback), migrations
- `server/src/index.ts`, `server/src/app.ts` – server bootstrap, Express app, Helmet/CORS/JSON-limit middleware, route mounting, error handler
- `server/src/middleware/` – JWT verification (`auth.ts`) and rate limiters (`rate-limit.ts`)
- `server/src/routes/` – Express routers with `zod` validation (`auth.ts`, `clubs.ts`, `events.ts`, `me.ts`)
- `server/src/services/` – business logic & Prisma calls (`auth-service.ts`, `clubs-service.ts`, `events-service.ts`, `registrations-service.ts`, `ai-promo-service.ts`); no Express `req`/`res` objects here
- `server/src/lib/` – shared helpers (`prisma.ts`, `csv.ts`)
- `server/tests/` – Vitest + Supertest API integration tests & `test-db.ts` reset helper
- `client/src/api/` – `http.ts` (centralized `fetch` + Bearer token) and typed resource clients (`auth-api.ts`, `clubs-api.ts`, `events-api.ts`, `registrations-api.ts`, `ai-promo-api.ts`)
- `client/src/styles/tokens.css` & `client/src/styles.css` – mini design system tokens (colours, typography, spacing) and component stylesheets
- `client/src/components/generated/` – AI app-generator UI components integrated with real `client/src/api/` calls (no mock data)
- `client/src/pages/`, `client/src/components/`, `client/src/types/` – React views, reusable components, shared types
- `client/tests/` – Vitest + React Testing Library setup (`setup.ts`) and component tests
- `e2e/` – Playwright end-to-end specs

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
- **HTTP hardening & rate limits:** Keep `helmet()` security headers, strict CORS origin allowlist (`CORS_ORIGIN`), `express.json({ limit: "100kb" })`, and `express-rate-limit` throttling on auth (`/api/auth/login`, `/api/auth/register`) and LLM (`/api/events/:id/ai-promo`) routes.
- **Zero secrets or stack traces in responses/logs:** Never expose stack traces, raw Prisma/upstream errors, API keys, or `passwordHash` in responses or logs; use explicit `select` projections, require `JWT_SECRET` in production, hash passwords with `bcryptjs` (`>= 10` rounds), and keep `.env`, `server/.env`, and `*.db` in `.gitignore`.
- **Untrusted text in LLM prompts & exports:** Treat all external/user text inside LLM prompts as untrusted data wrapped in `<event_data>...</event_data>` after stripping control/zero-width characters and delimiter tags; neutralize CSV formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) in exports and never render untrusted HTML via `dangerouslySetInnerHTML`.
