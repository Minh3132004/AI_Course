# AI Engineering Log – Phan Trung Hiếu (Nhom01)

> Role: QA / Test Lead | Student ID: DE180347 | File: `logs/hieu.md`
> Individual engineering log tracking how I directed, verified, and corrected the coding agent each session.

## Session 3

### 2026-12-02 – Session 3: Manual verification of Auth, 403 ownership guards, and capacity edge cases
- **Goal:** Verify all Session 3 authentication, authorization (`401`/`403`), club linking, and event registration capacity edge cases before merge, and prompt the agent to fix any failure paths uncovered during exploratory testing.
- **Key prompt(s):**
  > "Inspect `server/src/routes/events.ts`, `server/src/routes/clubs.ts`, and `server/src/services/events-service.ts`. Wrap event registration capacity checks in `prisma.$transaction` so two concurrent requests for the last seat cannot exceed `capacity`, and handle Prisma foreign-key (`P2003`) and unique (`P2002`) errors as clean HTTP `409` JSON responses instead of `500`."
- **What the agent did:** Refactored `registerForEvent` in `server/src/services/events-service.ts` to count active registrations and insert inside a Prisma transaction, mapped Prisma `P2002` (duplicate registration / duplicate email or club name) and `P2003` (deleting a club referenced by existing events) to structured `{ "error": "..." }` `409` responses, and added explicit `401` handling for malformed/expired Bearer tokens.
- **What I checked:** Executed a 14-case manual test checklist via `curl` and browser DevTools:
  - Unauthenticated `POST /api/events` and `POST /api/events/:id/register` -> `401`.
  - Organizer B sending `PUT` and `DELETE /api/events/:id` for Organizer A's event -> `403` with exact PRD message.
  - Member registering on a `capacity = 5` event up to `5/5`, then 6th registration -> `409` (never `6/5`), plus duplicate registration by the same student -> `409`, plus registration on a `CLOSED` event -> `409`.
  - Cancelling a registration decrements the seat count (`5/5 -> 4/5`) and allows another student to take the freed seat.
  - Checked `375px` mobile viewport on `/auth` and `/` for zero horizontal overflow, then ran `npm run typecheck` and `npm run build`.
- **What was wrong / what I changed:**
  1. Before my test pass, sending two rapid `POST /api/events/:id/register` requests on the final seat occasionally allowed an extra row because the count check and insert were separate queries; moving them into `prisma.$transaction` closed the race.
  2. Deleting a `Club` that still had linked `Event` rows crashed with an unhandled Prisma `P2003` (`500 Internal server error`) instead of returning a user-friendly `409`. I required a clean `409` response and documented these edge cases as the seed list for Session 4's Vitest + Supertest integration suite.
- **What I learned:** Agents almost always implement the happy path accurately on the first try, so QA value comes from probing boundary states—concurrency on the last seat, cross-user `403`s, and relational delete errors.

## Session 4

### 2026-12-02 – Session 4: Automated testing (Vitest, Supertest, Playwright), test-first `/stats`, and strengthening weak AI tests
- **Goal:** Establish a full automated verification stack (Vitest + Supertest API integration tests, React Testing Library component tests, Playwright E2E, and GitHub Actions CI against PostgreSQL 16), deliver `GET /api/events/:id/stats` via strict test-first red -> green workflow, and audit agent-generated tests for weak assertions.
- **Key prompt(s):**
  > "Set up Vitest + Supertest in `server/tests/` (using `resetDatabase()` via `server/tests/test-db.ts`), Vitest + React Testing Library + jsdom in `client/tests/`, and Playwright in `e2e/` (`playwright.config.ts`). Then write failing acceptance tests in `server/tests/event-stats.test.ts` for `GET /api/events/:id/stats` covering organizer stats (`eventId`, `capacity`, `registeredCount`, `checkedInCount`, `remainingSeats`, `fillRate`), non-organizer `403`, and unknown event `404`. Stop after running `npm test` to confirm red before writing implementation code."
- **What the agent did:** Configured Vitest in both workspaces (`server/tests/test-db.ts` supporting PostgreSQL in CI and SQLite `file:./test.db` locally, `client/tests/setup.ts` with `@testing-library/jest-dom`), added `playwright.config.ts` and E2E flows in `e2e/`, wrote the failing acceptance suite `server/tests/event-stats.test.ts` first (verified red: `404` on the happy path and `404` instead of `403` for non-organizer), and only after confirming the red run implemented `GET /api/events/:id/stats` so all tests turned green.
- **What I checked:**
  - Verified the red -> green transition on `server/tests/event-stats.test.ts` (confirmed initial failure was due to missing endpoint, not test-harness setup, then confirmed all 3 stats specs passed after implementation).
  - Audited every generated test file line by line for trivial assertions, skipped error codes, and database state leaks between `it(...)` blocks.
  - Ran `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`, and verified `.github/workflows/ci.yml` executes the full pipeline against a `postgres:16-alpine` service container.
- **What was wrong / what I changed (weak tests caught & fixed):**
  1. **Weak happy-path-only registration test:** The agent's first registration integration test only asserted `expect(res.status).toBe(201)` on a single `POST /api/events/:id/register` call. It never tested capacity overflow (`409` once `registeredCount === capacity`), duplicate registration by the same student (`409`), registering on a `CLOSED` event (`409`), or the persisted database/count state after `DELETE /api/events/:id/register`. I rejected that draft and required explicit assertions for all `409` rejection paths plus a follow-up `GET /api/events/:id` (and re-registration by another student) proving cancellation actually decrements the seat count in the DB and frees the slot.
  2. **Brittle selectors in E2E draft:** The initial Playwright spec queried elements via CSS class names (`.btn-primary`, `.event-card`) that break on CSS refactors. I required switching to accessible role-based locators (`getByRole`, `getByLabel`) and added this as a permanent Session 4 testing rule in `CLAUDE.md`.
- **What I learned:** Coding agents will happily write green tests that prove almost nothing unless you audit the assertions yourself. Enforcing test-first red -> green and explicitly requiring negative status codes (`400`/`401`/`403`/`404`/`409`) plus post-mutation state checks turns AI-generated tests into real regression protection.

---

## Final reflection (Session 10)

1. **Workflow change (S1–S9):** In Session 1 I treated tests as an afterthought. By Session 4 I enforced strict red -> green test-first prompts (`GET /api/events/:id/stats`) and built `/test-and-fix` so agents could never weaken assertions. Rotating from QA/Test Lead (S1–5) to Security & DevOps Lead (S6–10) taught me to feed sanitized logs and `/health` evidence to agents instead of asking them to guess.
2. **Saved vs. cost time:** The agent saved hours configuring our Vitest/Supertest, RTL, and Playwright harness (`server/tests/test-db.ts`), `pino` JSON logs, and `docs/runbook.md`. It cost time in Session 4 when its first registration test only asserted `201` and used brittle `.btn-primary` E2E selectors, forcing a full rewrite for `409` edge cases and role locators.
3. **Explain line by line vs. not:** I can explain `event-stats.test.ts`, `registrations.test.ts`, `prisma.$transaction` capacity checks, `e2e/clubhub.spec.ts`, `.claude/commands/test-and-fix.md`, `GET /health`, and our Render/Vercel runbook line by line. I cannot explain every CSS token or focus-trap hook in `client/src/components/generated/` because Minh owned Session 6 UI integration.
4. **Personal rules:**
   - Write failing tests first and confirm they fail for the right reason.
   - Require negative status assertions (`400`/`401`/`403`/`404`/`409`) and post-mutation DB checks.
   - Forbid automations from editing tests to force a green run.
   - Redact secrets and personal data before pasting production logs into AI tools.
