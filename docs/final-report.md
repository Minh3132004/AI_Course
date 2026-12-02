# Final Report – ClubHub (Nhom01)

> **Course:** Course 4 – The Modern AI Software Developer | **Team:** Nhom01 (FPT University SE) | **Release:** `v1.0` | **Length target:** <= 6 pages

---

## 1. Problem & Users

Student clubs at FPT University (e.g., F-Code, JS Club, DSC, F-Media, music and sports clubs) run workshops, talkshows, competitions, and recruitment events every semester. Our team—five SE students who actively organize or attend campus events—identified two primary user groups in [`docs/problem-statement.md`](problem-statement.md):

- **Club Organizers (Presidents, Event Leads, Core Members):** Need to publish accurate event schedules, cap registrations to physical room capacities (e.g., Gamma Hall 301, 50 seats), track attendance for Student Affairs reporting, and write event promotion posts and logistics checklists.
- **Student Attendees (Guests & Members):** Need a single searchable campus event portal showing real-time remaining seats, categories, and their own registered tickets.

**Observed pain & evidence:** Today clubs split every event across four disconnected tools—Facebook fanpages for announcements, Google Forms for sign-ups, Google Sheets for capacity tracking, and paper/manual door check-ins. Because Google Forms cannot enforce real-time seat caps or prevent duplicate submissions cleanly, organizers routinely overshoot room limits, spend hours reconciling attendee spreadsheets and drafting promo posts/checklists, and students miss open events scattered across dozens of club pages.

---

## 2. Solution

**ClubHub** centralizes university club management, event discovery, atomic seat registration, organizer check-in/CSV reporting, and AI-assisted event promotion in a single responsive web application. Full acceptance criteria live in [`docs/PRD.md`](PRD.md).

### Delivered Capabilities

| Story / Scope | Feature | Key Behavior & Verification |
|---------------|---------|-----------------------------|
| **US-01 (Must)** | Club Event CRUD | Organizers create, edit, publish/close, and delete events (`POST/PUT/DELETE /api/events`) with `zod` validation (`capacity` 5–500, category/status enums). |
| **US-02 (Must)** | Event Discovery & Filtering | Guests and students filter by club, category (`WORKSHOP`, `TALKSHOW`, `COMPETITION`, `SOCIAL`), and status (`DRAFT`, `PUBLISHED`, `CLOSED`, `COMPLETED`) with empty-state feedback (`"No events match your filter."`). |
| **US-03 (Must)** | JWT Auth & Ownership Guards | `bcryptjs` (10 rounds) + Bearer JWT (`POST /api/auth/register`, `/login`, `GET /api/auth/me`). Server derives actor exclusively from `req.user.id` and returns `403` on non-owner edits/deletes or cross-club `clubId` linking. |
| **US-04 (Must)** | Atomic Seat Registration & My Tickets | `POST/DELETE /api/events/:id/register` uses `prisma.$transaction` so concurrent last-seat requests never exceed capacity (`409` on full, closed, or duplicate). `GET /api/me/registrations` powers **My Tickets**. |
| **US-05 (Must)** | AI Event Promo & Prep Checklist | `POST/PUT /api/events/:id/ai-promo` generates a social post, hashtags, and editable organizer checklist (`energetic \| professional \| casual`) via Anthropic/OpenAI API (with `local-template` fallback), saves to `Event.aiPromoJson`, and returns `502` without mutating saved data if upstream fails. |
| **US-06 (Should)** | Club Directory & Profiles | Public `/clubs` directory and owner-guarded CRUD (`GET/POST/PUT/DELETE /api/clubs`) blocking deletion (`409`) when events remain linked. |
| **US-07 (Could)** | Attendee Check-In, Stats & CSV Export | Organizers toggle `REGISTERED <-> CHECKED_IN`, inspect fill rate via `GET /api/events/:id/stats`, and export formula-safe `text/csv` rosters (`GET /api/events/:id/registrations/export`). |

### Main User Flow (UI Screens)
1. **Events Dashboard (`/`):** `DashboardHero` summary metrics, filter bar, responsive event grid with live seat progress bars, and `EventDetailModal` (built on `client/src/styles/tokens.css`, verified at `375px` mobile and WCAG AA contrast in [`docs/mvp-a11y-checklist.md`](mvp-a11y-checklist.md)).
2. **Auth Modal & Role Views:** Sign Up / Sign In modal (`MEMBER` / `ORGANIZER` role selector for Demo Day testing) with WAI-ARIA tabs and focus trapping.
3. **Organizer Controls:** Club Directory CRUD, `AttendeesModal` (live stats, door check-in toggle, CSV export), and `AiPromoModal` (tone selector, live generation, editable post/hashtags/checklist persistence).

---

## 3. Architecture

```mermaid
flowchart LR
    Browser["Browser (Desktop & 375px Mobile)"] -->|HTTPS| Frontend["React 19 + Vite + TypeScript\n(Vercel Static Hosting)"]
    Frontend -->|"HTTPS JSON + Bearer JWT\n(VITE_API_URL)"| Backend["Node.js + Express + TypeScript\nPrisma ORM + Pino JSON Logs\nHelmet + CORS + Rate Limits\n(Render Web Service)"]
    Backend -->|"Parameterized SQL\n(DATABASE_URL)"| DB[("PostgreSQL 16\n(Neon / Supabase)")]
    Backend -->|"HTTPS / Sanitized <event_data>\n(Optional API Key)"| LLM["Anthropic / OpenAI API\n(Fallback: local-template)"]
    Backend -->|stdout JSON| Logs["Render Log Viewer\n& GET /health Probe"]
```

### Key Design Decisions
- **Thin routes, pure services:** `server/src/routes/*.ts` handle `zod` validation and HTTP status mapping; `server/src/services/*.ts` hold all business rules and Prisma calls without touching Express `req`/`res`, keeping unit/integration testing clean.
- **PostgreSQL in prod & CI, SQLite fallback locally:** `server/prisma/schema.prisma` targets PostgreSQL 16 (Docker Compose locally, Neon/Supabase in prod, `postgres:16-alpine` in GitHub Actions), while `schema.test.prisma` (`file:./test.db`) enables fast isolated local Vitest runs when Docker is unavailable.
- **Single frontend HTTP boundary:** All token persistence and `Authorization: Bearer` headers live exclusively in `client/src/api/http.ts`; feature API modules and React components never read `localStorage` directly.
- **Consistent JSON error contract:** Every failure returns `{ "error": "<message>" }` with strict HTTP semantics (`400`, `401`, `403`, `404`, `409`, `413`, `429`, `500`, `502`) and a `requestId` on server errors—never raw stack traces or Prisma codes.

---

## 4. AI-Native Workflow

Rather than ad-hoc prompting, Nhom01 treated agent configuration as versioned engineering infrastructure:

- **`CLAUDE.md` (< 150 lines):** Evolved every session with concrete commands, directory map, design-token rules, ownership/transaction invariants, testing standards, and Session 7 security rules so every new agent session started aligned with the real repo.
- **Plan Mode before multi-file edits:** Every multi-file change (Prisma PostgreSQL migration, JWT middleware, AI Promo feature, generated UI integration, security hardening) required a written plan and human approval before editing files.
- **Test-first (red -> green):** Starting in Session 4 (`GET /api/events/:id/stats` in commit `d83e5ca`), we wrote failing Vitest/Supertest acceptance tests first, confirmed red, and only then implemented production code.
- **Project-scoped automations ([`docs/automations.md`](automations.md)):**
  - `.claude/commands/test-and-fix.md` (`/test-and-fix`): Bounded 3-iteration lint/typecheck/test repair loop forbidden from weakening or editing test files.
  - `.claude/commands/pr-ready.md` (`/pr-ready`): Branch guard (aborts on `main`), diff audit, full verification run, and `.github/pull_request_template.md` generator.
  - `.claude/agents/code-reviewer.md` (read-only: `Read, Grep, Glob, Bash`—no `Edit`/`Write`): Fresh-context PR reviewer against `docs/PRD.md` and `CLAUDE.md`.
  - `.claude/agents/security-auditor.md` (strictly read-only: `Read, Grep, Glob`—no `Bash`, no writes): 5-pillar security gate.
  - `.mcp.json` (`@playwright/mcp@latest`): Interactive Chromium verification on `localhost` for accessibility snapshots, mobile overflow checks, and US-05 end-to-end flows.

**What worked:** Fresh-context subagents cut mechanical PR review time in half; `/test-and-fix` stopped agents from weakening assertions; Playwright MCP caught real DOM/focus/loading bugs invisible to jsdom.
**What did not work cleanly without human oversight:** Agents repeatedly introduced convenience shortcuts—client-supplied `organizerId`, unprojected `passwordHash`, hardcoded fallback JWT secrets, happy-path-only tests, and hardcoded hex colours from UI generators. Enforcing explicit checklists and human verification on every diff was non-negotiable.

---

## 5. Quality

### Automated Testing & CI (`.github/workflows/ci.yml`)
- **45+ server integration & unit tests (`server/tests/`):** Vitest + Supertest covering auth, clubs, events CRUD/filtering, atomic seat registrations (`409` capacity/closed/duplicate), attendance `/stats`, CSV formula neutralization, AI promo generation/fallback/`502` preservation, `/health`, and security controls (`helmet`, CORS, cross-club IDOR, `413` payload cap, `429` rate limits).
- **15 client component tests (`client/tests/`):** Vitest + React Testing Library (`DashboardHero.test.tsx`, `EventCard.test.tsx`, `EventForm.test.tsx`) validating rendering, permissions, form validation, and interactions.
- **Playwright E2E (`e2e/clubhub.spec.ts`):** Full cross-role journey (Organizer creates event -> Student registers -> verifies `My Tickets` -> cancels -> seat count decrements) using accessible `getByRole`/`getByLabel` locators.
- **GitHub Actions CI:** Every PR and push to `main` runs against a real `postgres:16-alpine` service container (`npm ci` -> `npm audit --omit=dev --audit-level=critical` -> `prisma migrate deploy` -> `lint` -> `typecheck` -> `npm test` -> `npm run build` -> Playwright Chromium E2E) plus a dedicated `security` job running `semgrep scan --config auto --error`.

### Security Hardening & Code Review
- **4 root-cause security fixes ([`docs/security-report.md`](security-report.md)):**
  1. Added `helmet()`, `app.disable("x-powered-by")`, strict `CORS_ORIGIN` allowlist, and `100kb` JSON body limit (`413`) in `server/src/app.ts`.
  2. Fixed cross-club `clubId` IDOR by replacing `ensureClubExists` with `ensureClubOwnership` (`403`) on both `createEvent` and `updateEvent`.
  3. Added per-IP `express-rate-limit` throttling (`15 req / 15 min` on `/api/auth/login` & `/register`; `5 req / 15 min` on `POST /api/events/:id/ai-promo`).
  4. Hardened LLM `sanitizePromptInput` (zero-width Unicode stripping, line-by-line role-directive neutralization, `<event_data>` tag stripping) and verified CSV formula-prefix neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Dependency triage:** `npm audit --omit=dev --audit-level=critical` passes with **0 critical** runtime vulnerabilities; dev/CLI-only advisories (`tinypool`, `deepmerge-ts`, `effect`) and `zod` mitigation (`100kb` cap + bounded schemas) are documented with reachability evidence.
- **Review & debugging discipline (Session 8):** Combined cross-team human review with AI `code-reviewer` comparison ([`docs/review-comparison.md`](review-comparison.md)) and structured 5-step debugging (`reproduce -> isolate -> hypothesise -> fix -> regression test`, [`docs/bug-hunt.md`](bug-hunt.md)).

---

## 6. Deployment & Operations

- **Production topology:** Static Vite SPA deployed on **Vercel** (`VITE_API_URL` targeting backend) -> Express/Prisma/Pino API on **Render** (`npm ci && npm run build -w server && npx prisma migrate deploy`) -> managed **PostgreSQL 16** on **Neon / Supabase** (`DATABASE_URL`). Production URLs and setup steps (including `npm run db:seed`) are maintained in [`README.md`](../README.md).
- **Observability & fail-fast config:**
  - Startup validates required environment variables (`DATABASE_URL`, `JWT_SECRET` in production) and fails fast with a clear message if missing.
  - `GET /health` executes a live database connectivity query and returns `200 { "status": "ok", "db": "ok" }` or `503 { "status": "error", "db": "down" }` when PostgreSQL is unreachable.
  - Structured JSON logging via `pino` logs one JSON line per HTTP request (`method`, `path`, `status`, `durationMs`, `requestId`) with redaction of `Authorization` headers and server-only stack traces (`{ "error": "Internal server error", "requestId": "..." }` to clients).
- **Runbook & incident drill:** Operational procedures—deployment, env vars, rollback, free-tier cold-start warmup, and troubleshooting—are documented in [`docs/runbook.md`](runbook.md). During the Session 9 production incident drill ([`docs/postmortem-drill.md`](postmortem-drill.md)), our team practiced structured incident roles (Incident Lead, Investigators, Communicator, Scribe), triaged `/health` and `"level":50` JSON logs, sanitized logs before AI root-cause analysis, mitigated first, and captured concrete prevention action items.

---

## 7. Team Contribution

Roles rotated after Session 6 so every member owned two distinct engineering disciplines across the 10-week course:

| Member | Role(s) S1–5 -> S6–10 | Main Features & Artifacts Owned | PRs Authored / Reviewed |
|--------|-----------------------|---------------------------------|-------------------------|
| **Vũ Bình Minh** (`DE180352`) | Tech Lead -> Reviewer | Monorepo scaffold & Prisma PostgreSQL schema (`User`, `Club`, `Event`, `EventRegistration`); JWT auth & clubs services; ESLint v9 & GitHub Actions Postgres 16 CI; `/pr-ready` command; `tokens.css` design system, generated UI integration & `docs/mvp-a11y-checklist.md`; Session 8–10 PR reviews | 6 authored / 7 reviewed |
| **Lê Trần Nhật Huy** (`DE180335`) | Product/Spec Owner -> QA/Test Lead | `docs/problem-statement.md` & `docs/PRD.md` (US-01..US-08); Auth/Registration UI alignment with PRD acceptance criteria; US-05 AI Promo spec & `.mcp.json` Playwright MCP interactive verification; S6–10 regression, E2E & Demo Day verification | 5 authored / 6 reviewed |
| **Phan Trung Hiếu** (`DE180347`) | QA/Test Lead -> Security & DevOps Lead | Atomic `prisma.$transaction` capacity fix & 14-case edge-case QA; Vitest/Supertest/RTL/Playwright test stack & test-first `GET /api/events/:id/stats`; `/test-and-fix` command; S9 Render/Vercel deployment, `GET /health`, `pino` logging, `docs/runbook.md` & incident drill coordination | 5 authored / 6 reviewed |
| **Ngụy Như Phan Nguyên** (`DE180402`) | Security & DevOps Lead -> Tech Lead | `docker-compose.yml`, bcrypt/JWT secret hygiene & `.env.example`; `security-auditor` read-only subagent; Session 7 security audit (`docs/security-report.md`), 4 security fixes (Helmet/CORS, cross-club IDOR, rate limiting, prompt/CSV sanitization) & Semgrep CI; S6–10 architecture coordination & `db:seed` | 5 authored / 7 reviewed |
| **Nguyễn Xuân Trường** (`DE190310`) | Reviewer -> Product/Spec Owner | Centralized `client/src/api/http.ts`, email lowercase normalization & public club projection cleanup; read-only `code-reviewer` subagent (`.claude/agents/code-reviewer.md`); Session 8 cross-team review comparison (`docs/review-comparison.md`) & bug hunt (`docs/bug-hunt.md`); S6–10 MVP scope, Final Report & Demo Day script | 5 authored / 8 reviewed |

---

## 8. Lessons Learned & Next Steps

### What We Would Do Differently
1. **Start on PostgreSQL + `pino` + `/health` from Day 1:** Starting on SQLite in M1 saved 15 minutes early on, but keeping dual Prisma schemas (`schema.prisma` + `schema.test.prisma`) added maintenance overhead when adding fields and migrations.
2. **Enforce automated security & a11y checks earlier:** Waiting until Sessions 6–7 to lock down `tokens.css`, `helmet`, and cross-club IDOR meant retrofitting existing routes and components instead of having those guardrails baked into `CLAUDE.md` from Session 3.
3. **Keep PRs small and single-purpose:** Smaller PRs (150–300 lines) consistently yielded sharper findings from both human reviewers and `code-reviewer` compared to multi-feature milestone branches.

### Next Steps & EXE101 Potential
ClubHub directly addresses a recurring campus pain point across all FPT University campuses (Da Nang, Hanoi, Ho Chi Minh City, Can Tho, Quy Nhon) and can expand into a viable **EXE101** startup product:
- **Near-term product roadmap:** QR-code ticket generation & mobile camera check-in at event doors; automated waitlist promotion when a student cancels; organizer role verification via club invite codes or Student Affairs approval; Zod v4 / Prisma v7 dependency upgrades.
- **EXE101 commercial path:** Multi-campus tenant portal for university Student Affairs offices (attendance compliance reports, club budget & sponsorship tracking, and paid workshop ticketing via VietQR/VNPay for external tech seminars and hackathons).
