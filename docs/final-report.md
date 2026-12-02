# Final Report – ClubHub (Nhom01)

> **Course:** Course 4 – The Modern AI Software Developer | **Team:** Nhom01 (FPT University SE) | **Release:** `v2.0` (Gói A – 35+ features, 11 PostgreSQL models) | **Length target:** <= 6 pages

---

## 1. Problem & Users

Student clubs at FPT University (e.g., F-Code, JS Club, DSC, F-Media, music and sports clubs) run workshops, talkshows, competitions, and recruitment events every semester. Our team—five SE students who actively organize or attend campus events—identified two primary user groups in [`docs/problem-statement.md`](problem-statement.md):

- **Club Organizers (Presidents, Event Leads, Core Members):** Need to publish accurate event schedules, cap registrations to physical room capacities (e.g., Gamma Hall 301, 50 seats), track attendance for Student Affairs reporting, and write event promotion posts and logistics checklists.
- **Student Attendees (Guests & Members):** Need a single searchable campus event portal showing real-time remaining seats, categories, and their own registered tickets.

**Observed pain & evidence:** Today clubs split every event across four disconnected tools—Facebook fanpages for announcements, Google Forms for sign-ups, Google Sheets for capacity tracking, and paper/manual door check-ins. Because Google Forms cannot enforce real-time seat caps or prevent duplicate submissions cleanly, organizers routinely overshoot room limits, spend hours reconciling attendee spreadsheets and drafting promo posts/checklists, and students miss open events scattered across dozens of club pages.

---

## 2. Solution

**ClubHub** centralizes university club management, event discovery, atomic seat/waitlist registration with QR tickets, organizer check-in/broadcast/CSV reporting, campus analytics, and AI-assisted event promotion and feedback summaries in a single responsive web application—delivering **35+ features across 11 PostgreSQL models** (`User`, `Club`, `Event`, `EventRegistration`, `ClubMembership`, `ClubAnnouncement`, `ClubFollow`, `EventBookmark`, `EventComment`, `EventFeedback`, `Notification`). Full acceptance criteria and the v2 Gói A feature matrix live in [`docs/PRD.md`](PRD.md).

### Delivered Capabilities

| Story / Scope | Feature | Key Behavior & Verification |
|---------------|---------|-----------------------------|
| **US-01 (Must)** | Club Event CRUD | Organizers create, edit, publish/close, and delete events (`POST/PUT/DELETE /api/events`) with `zod` validation (`capacity` 5–500, category/status enums). |
| **US-02 (Must)** | Event Discovery & Filtering | Guests and students filter by club, category (`WORKSHOP`, `TALKSHOW`, `COMPETITION`, `SOCIAL`), and status (`DRAFT`, `PUBLISHED`, `FULL`, `CLOSED`, `COMPLETED`) with empty-state feedback (`"No events match your filter."`). |
| **US-03 (Must)** | JWT Auth, Roles & Ownership Guards | `bcryptjs` (10 rounds) + Bearer JWT (`MEMBER`, `ORGANIZER`, `ADMIN`). Server derives actor exclusively from `req.user.id` and returns `403` on non-owner edits/deletes or cross-club `clubId` linking. |
| **US-04 (Must)** | Atomic Seat Registration, Waitlist & QR | `POST/DELETE /api/events/:id/register` uses `prisma.$transaction` for seat caps, ±90 min schedule-conflict prevention (`409`), FIFO waitlist auto-promotion, and unique `ticketCode` QR badges (`GET /api/me/registrations`). |
| **US-05 (Must)** | AI Event Promo & Feedback Summary | `POST/PUT /api/events/:id/ai-promo` generates editable social posts, hashtags, and checklists; `POST /api/events/:id/ai-feedback-summary` summarizes attendee ratings/comments (Anthropic/OpenAI + `local-template` fallback; `502` safe). |
| **US-06 (Should)** | Club Directory & Community | `/clubs` directory & owner CRUD plus `ClubMembership` join requests & role assignment (`MEMBER`/`CORE_TEAM`/`PRESIDENT`), pinned `ClubAnnouncement` posts, and `ClubFollow` subscriptions. |
| **US-07 (Could)** | Manual & QR Check-In, Stats & CSV | Organizers toggle `REGISTERED <-> CHECKED_IN`, scan/submit QR `ticketCode` (`POST /api/events/:id/checkin-qr`), inspect fill rate (`/stats`), and export formula-safe `text/csv` rosters. |
| **v2 Gói A (Expansion)** | Profile, Admin, Engagement & Analytics | Student profile/password/organizer upgrade (`/api/me/*`), Admin user lock/unlock & organizer approval (`/api/admin/*`), Calendar Month View, `EventBookmark`, `EventComment` Q&A, 1–5★ `EventFeedback`, in-app `Notification` & attendee broadcast, and Campus Analytics (`GET /api/analytics/overview`). |

### Main User Flow (UI Screens)
1. **Events Dashboard & Calendar (`/`):** `DashboardHero` metrics, filter bar, Grid / `EventCalendarView` toggle, responsive event grid with bookmarks & live seat progress bars, and `EventDetailModal` (Q&A comments, 1–5★ feedback, AI feedback summary, organizer broadcast; verified at `375px` mobile and WCAG AA contrast in [`docs/mvp-a11y-checklist.md`](mvp-a11y-checklist.md)).
2. **Auth, My Tickets & Profile/Admin:** Sign Up / Sign In modal (`isActive` guard), My Tickets with `QrTicketBadge` & Bookmarks, `NotificationsBell` unread drawer, and `ProfileAdminSection` (profile, password, organizer upgrade, Admin user/request controls).
3. **Clubs, Organizer Controls & Analytics:** Club Directory with join/approval/announcements/follow, `AttendeesModal` (manual + QR check-in, stats, CSV export), `AiPromoModal`, and `AnalyticsSection` campus overview.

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
- **58+ server integration & unit tests (`server/tests/`):** Vitest + Supertest covering auth, clubs, events CRUD/filtering, atomic seat/waitlist registrations (`409` capacity/closed/duplicate/±90 min conflict, FIFO auto-promotion, QR check-in), attendance `/stats`, CSV formula neutralization, AI promo & AI feedback summary (`502` preservation), `/health`, security controls (`helmet`, CORS, cross-club IDOR, `413` payload cap, `429` rate limits), and Gói A suites (`package-a-core.test.ts`, `package-a-engagement.test.ts`).
- **19+ client component tests (`client/tests/`):** Vitest + React Testing Library (`DashboardHero.test.tsx`, `EventCard.test.tsx`, `EventForm.test.tsx`, `PackageA.test.tsx`) validating rendering, permissions, form validation, calendar/QR/analytics/profile flows, and interactions.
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

| Member | Role(s) S1–5 -> S6–10 | Main Features, v2 Gói A Domain & Artifacts Owned | PRs Authored / Reviewed |
|--------|-----------------------|--------------------------------------------------|-------------------------|
| **Vũ Bình Minh** (`DE180352`) | Tech Lead -> Reviewer | Monorepo scaffold & 11-model Prisma PostgreSQL schema; JWT auth, clubs & ESLint/CI; `/pr-ready` & `tokens.css` a11y; **Gói A Domain 1 (Profile & Admin Governance):** profile editor, change password, request organizer upgrade, Admin user lock/unlock & organizer approval (`/api/me/*`, `/api/admin/*`, `ProfileAdminSection`) | 7 authored / 8 reviewed |
| **Lê Trần Nhật Huy** (`DE180335`) | Product/Spec Owner -> QA/Test Lead | `docs/problem-statement.md`, `docs/PRD.md`, US-05 AI Promo spec & Playwright MCP verification; **Gói A Domain 2 (Club Community):** `ClubMembership` join requests, owner approval & role assignment (`MEMBER`/`CORE_TEAM`/`PRESIDENT`), pinned `ClubAnnouncement`, and `ClubFollow` | 6 authored / 7 reviewed |
| **Phan Trung Hiếu** (`DE180347`) | QA/Test Lead -> Security & DevOps Lead | Atomic `prisma.$transaction` capacity fix, Vitest/RTL/Playwright test stack, `/test-and-fix`, Render/Vercel deploy, `/health`, `pino` & `docs/runbook.md`; **Gói A Domain 3 (Event Discovery & Engagement):** Calendar Month View (`EventCalendarView`), `EventBookmark`, `EventComment` Q&A & 1–5★ `EventFeedback` | 6 authored / 7 reviewed |
| **Ngụy Như Phan Nguyên** (`DE180402`) | Security & DevOps Lead -> Tech Lead | `docker-compose.yml`, `security-auditor` subagent, Session 7 security audit & 4 fixes, Semgrep CI & `db:seed`; **Gói A Domain 4 (Smart Ticketing & Attendance):** Waitlist auto-promotion, QR `ticketCode` (`QrTicketBadge`), Organizer QR check-in (`/checkin-qr`) & ±90 min schedule conflict prevention | 6 authored / 8 reviewed |
| **Nguyễn Xuân Trường** (`DE190310`) | Reviewer -> Product/Spec Owner | Centralized `client/src/api/http.ts`, `code-reviewer` subagent, Session 8 review comparison & bug hunt, Final Report & Demo Day script; **Gói A Domain 5 (Insights, AI & Communications):** AI Feedback Summary, in-app `Notification` & `NotificationsBell`, organizer event broadcast & Campus Analytics Dashboard (`/api/analytics/overview`) | 6 authored / 9 reviewed |

---

## 8. Lessons Learned & Next Steps

### What We Would Do Differently
1. **Start on PostgreSQL + `pino` + `/health` from Day 1:** Starting on SQLite in M1 saved 15 minutes early on, but keeping dual Prisma schemas (`schema.prisma` + `schema.test.prisma`) added maintenance overhead when adding fields and migrations.
2. **Enforce automated security & a11y checks earlier:** Waiting until Sessions 6–7 to lock down `tokens.css`, `helmet`, and cross-club IDOR meant retrofitting existing routes and components instead of having those guardrails baked into `CLAUDE.md` from Session 3.
3. **Keep PRs small and single-purpose:** Smaller PRs (150–300 lines) consistently yielded sharper findings from both human reviewers and `code-reviewer` compared to multi-feature milestone branches.

### Next Steps & EXE101 Potential
ClubHub directly addresses a recurring campus pain point across all FPT University campuses (Da Nang, Hanoi, Ho Chi Minh City, Can Tho, Quy Nhon) and can expand into a viable **EXE101** startup product:
- **Near-term product roadmap (post-v2):** Live mobile camera QR scanning (building on v2 `ticketCode` + `/checkin-qr`), WebSocket/push delivery for in-app notifications, university FeID SSO integration, and Zod v4 / Prisma v7 dependency upgrades.
- **EXE101 commercial path:** Multi-campus tenant portal for university Student Affairs offices (attendance compliance reports, club budget & sponsorship tracking, and paid workshop ticketing via VietQR/VNPay for external tech seminars and hackathons).
