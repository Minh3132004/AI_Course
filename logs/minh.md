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

## Session 4

### 2026-12-02 – Session 4: GitHub Actions CI with PostgreSQL 16 & ESLint v9 flat config
- **Goal:** Automate linting, typechecking, Prisma migrations, Vitest/Supertest tests, production builds, and Playwright E2E tests on every pull request and push to `main` using a real PostgreSQL 16 database in GitHub Actions.
- **Key prompt(s):**
  > "Create `.github/workflows/ci.yml` targeting PRs and pushes to `main` on `ubuntu-latest` with Node 22 and a `postgres:16-alpine` service container (`pg_isready` health check). Run `npm ci`, `npm run db:generate`, `npx --workspace=server prisma migrate deploy`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and Playwright Chromium E2E (`npm run test:e2e`). Also add root ESLint v9 flat config (`eslint.config.mjs`) with `@eslint/js` and `typescript-eslint` and wire `"lint"` in root `package.json`."
- **What the agent did:** Added `.github/workflows/ci.yml` with the `postgres:16-alpine` service container (`clubhub_test`), `DATABASE_URL` and `JWT_SECRET` job env vars, and ordered pipeline steps from Prisma migration through Playwright E2E. Added `eslint.config.mjs` using `typescript-eslint` flat config and updated root `package.json` scripts (`lint`, `test`, `test:e2e`, `db:generate:test`).
- **What I checked:** Verified `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` locally; reviewed `.github/workflows/ci.yml` service ports, health-check retries, and `env` wiring so `server/tests/test-db.ts` connects to the PostgreSQL 16 container in CI instead of falling back to SQLite `file:./test.db`; confirmed `playwright.config.ts` disables `reuseExistingServer` and enables `retries: 1` when `process.env.CI` is set.
- **What was wrong / what I changed:**
  1. Initial ESLint run scanned Prisma's generated client directory (`server/src/generated/**`) and Playwright output folders, producing noisy false-positive lint errors. I added `server/src/generated/**`, `playwright-report/**`, and `test-results/**` to `ignores` in `eslint.config.mjs` and configured `@typescript-eslint/no-unused-vars` to allow `_`-prefixed unused Express parameters (`_req`, `_next`).
  2. Tightened `CLAUDE.md` with the exact Session 4 commands (`npm run lint`, `npm test`, `npm run test:e2e`), test/CI directory map, and test-first workflow rules while keeping the file under 150 lines.
- **What I learned:** Running tests against PostgreSQL 16 in CI while keeping SQLite `file:./test.db` as a fast local fallback gives the best of both worlds—fast local iteration without masking PostgreSQL-specific migration or constraint bugs on PRs.

## Session 6

### 2026-12-02 – Session 6: Design tokens (`client/src/styles/tokens.css`), generated UI integration & accessibility audit
- **Goal:** Establish a single mini design system in `client/src/styles/tokens.css`, integrate exported app-generator components from `client/src/components/generated/` onto our existing real API/state without breaking Session 4 Playwright E2E locators, run a `375px` + WCAG AA accessibility pass, and record the Session 6–10 team role rotation in `README.md`.
- **Key prompt(s):**
  > "Extract ClubHub's colours, typography scale, radii, and spacing scale into `client/src/styles/tokens.css` (1 primary, 1 accent, neutral greys, 2 heading sizes, 1 body size, spacing tokens). Integrate the exported UI components in `client/src/components/generated/` into `client/src/` using our existing `client/src/api/` modules and AuthContext without modifying `server/`. Show a plan first."
  > "Audit `client/src/` for accessibility issues (labels, roles, contrast, keyboard focus, `375px` overflow). List the findings, fix the top 5, update `CLAUDE.md` with the `client/src/styles/tokens.css` rule, and summarize the PR checklist in `docs/mvp-a11y-checklist.md`."
- **What the agent did:** Defined CSS custom properties in `client/src/styles/tokens.css` (`--color-primary: #1d4ed8`, `--color-accent: #5b21b6`, `--color-muted: #4b5563`, `--font-size-*`, `--space-1`..`--space-8`, `--focus-ring`), integrated generated UI components (`client/src/components/generated/DashboardHero.tsx`, `EventDetailModal.tsx`) onto real API calls, fixed the top 5 accessibility findings (skip link + `<main>` landmark, modal focus trap/restore, WAI-ARIA tablist bindings, disambiguated card `Edit`/`Delete` labels + polite live regions, WCAG AA badge/muted contrast tokens), updated `CLAUDE.md` (< 150 lines) and `README.md` (PostgreSQL setup, full API summary, and rotated S6–S10 roles), and created `docs/mvp-a11y-checklist.md`.
- **What I checked:** Inspected `client/src/styles/tokens.css` and `CLAUDE.md` line count (`< 150` lines), tested every primary user flow (`Events`, `Clubs`, `My Tickets`, `AuthModal`, `AttendeesModal`, `AiPromoModal`) at `375px` width in DevTools for zero horizontal overflow, navigated the full app keyboard-only (`Tab`/`Shift+Tab`/`Escape`/arrow keys), checked Chrome DevTools Lighthouse Accessibility (`>= 90`), and verified `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and Playwright E2E role/label selectors remained green.
- **What was wrong / what I changed:**
  1. The app-generator export hardcoded inline hex colours (`#64748b`, `#3b82f6`) and bundled mock event arrays directly inside components, which bypassed `tokens.css` and would have drifted from our backend DTOs. I stripped all mock data, bound every component to `client/src/api/`, and enforced the `CLAUDE.md` rule to use only `client/src/styles/tokens.css` tokens for colours and spacing.
  2. In the first accessibility pass, repeated `Edit` and `Delete` buttons on event and club cards shared identical accessible names and muted badge text (`--muted` on tinted surfaces) dipped below WCAG AA `4.5:1`. I required per-item `aria-label`s (`Edit <title>`, `Delete <title>`) and darkened the muted/badge foreground tokens in `tokens.css` before marking the checklist complete.
- **What I learned:** App generators accelerate layout exploration, but keeping them isolated under `client/src/components/generated/` and forcing a token + accessibility + real-API integration pass prevents mock-data leakage and preserves our E2E test suite.

---

## Final reflection (Session 10)

1. **Workflow change (S1–S9):** In Session 1 I prompted for whole pages in one shot. By Session 9 I updated `CLAUDE.md` first, required a plan before multi-file edits, enforced red -> green tests, and ran `/pr-ready` plus read-only subagents before merging. Rotating from Tech Lead (S1–5) to Reviewer (S6–10) made me verify every diff line by line.
2. **Saved vs. cost time:** The agent saved hours scaffolding our Prisma PostgreSQL migration, GitHub Actions Postgres 16 CI, and `client/src/styles/tokens.css`. It cost time in Session 6 when generated UI hardcoded hex colours and mock event arrays, forcing rework to bind `client/src/api/` and fix WCAG AA contrast and `aria-label` collisions.
3. **Explain line by line vs. not:** I can explain `server/prisma/schema.prisma`, JWT auth middleware, `clubs-service.ts`, `eslint.config.mjs`, `.github/workflows/ci.yml`, and `tokens.css` line by line. I cannot explain every regex in `sanitizePromptInput` or Render/`pino` ops config from memory because Nguyên and Hiếu owned those in S6–10.
4. **Personal rules:**
   - Require a short plan before any multi-file edit.
   - Audit trust boundaries (`req.user.id`, Prisma `select`, Zod) manually.
   - Keep tokens and API clients centralized so generated UI never leaks mocks.
   - Run `lint`, `typecheck`, `test`, and `build` before calling work done.
