# ClubHub – Nhom01 (Course 4: The Modern AI Software Developer)

A university club and event management web application for FPT University student clubs, organizers, campus admins, and attendees (**v2 / Gói A:** 35+ features across 11 PostgreSQL models). Supports role-based JWT authentication (`MEMBER` / `ORGANIZER` / `ADMIN`), profile & admin governance, club community (join requests, member roles, announcements, follows), event CRUD/filtering & calendar month view, bookmarks, Q&A comments & 1–5★ feedback, atomic seat/waitlist registration with QR tickets & ±90 min schedule-conflict checks, manual/QR check-in & CSV export, AI promo/checklist & AI feedback summaries, in-app notifications & attendee broadcasts, campus analytics, structured `pino` JSON logging, a live `/health` DB probe, and a token-based responsive UI.

## Production URLs (M3 / Release `v1.0`)

| Service | Platform | URL | Notes |
|---------|----------|-----|-------|
| **Frontend (SPA)** | Vercel (React + Vite) | `https://<clubhub-frontend>.vercel.app` | Set `VITE_API_URL` to the Render backend URL *(replace with live URL after deploy)* |
| **Backend API** | Render (Node/Express) | `https://<clubhub-api>.onrender.com` | Free tier sleeps when idle; open 10 min before demo *(replace with live URL after deploy)* |
| **Health Probe** | Render (`GET /health`) | `https://<clubhub-api>.onrender.com/health` | Returns `200 { "status": "ok", "db": "ok" }` or `503` if PostgreSQL is unreachable |
| **Database** | Neon / Supabase (PostgreSQL 16) | Managed `DATABASE_URL` (secret in Render env) | Schema managed via `prisma migrate deploy`; seeded with `npm run db:seed` |

> See [docs/runbook.md](docs/runbook.md) for deployment commands, required environment variables, rollback steps, and operational troubleshooting.

## Documentation Index

### Project Documentation (`docs/` & root)
| Document | Session | Purpose |
|----------|---------|---------|
| [CLAUDE.md](CLAUDE.md) | S2–S9 | Agent context, commands, architecture map, testing & security rules (`< 150` lines) |
| [docs/problem-statement.md](docs/problem-statement.md) | S1 (M0) | Problem statement, target users, pain points, and team starting roles |
| [docs/PRD.md](docs/PRD.md) | S2 (M1) | Product Requirements Document (`US-01`..`US-08`), data model, and NFRs |
| [docs/automations.md](docs/automations.md) | S5 | Project slash commands (`/test-and-fix`, `/pr-ready`), read-only subagents, and Playwright MCP |
| [docs/mvp-a11y-checklist.md](docs/mvp-a11y-checklist.md) | S6 (M2) | Design tokens (`tokens.css`), `375px` mobile & WCAG AA accessibility checklist |
| [docs/security-report.md](docs/security-report.md) | S7 | `npm audit` & Semgrep triage, 4 root-cause security fixes, and CI security gates |
| [docs/review-comparison.md](docs/review-comparison.md) | S8 | Cross-team Human vs. AI PR review empirical comparison & team heuristics |
| [docs/bug-hunt.md](docs/bug-hunt.md) | S8 | Structured 5-step debugging notes (`reproduce -> isolate -> hypothesise -> fix -> test`) |
| [docs/runbook.md](docs/runbook.md) | S9 (M3) | Production runbook: env vars, deploy/rollback, `/health`, `pino` logs, known issues |
| [docs/postmortem-drill.md](docs/postmortem-drill.md) | S9 (M3) | Blameless postmortem from the Session 9 production incident drill |
| [docs/final-report.md](docs/final-report.md) | S10 (M4) | Final Report (`<= 6` pages): problem, solution, architecture, workflow, quality, ops & team |
| [docs/demo-day-slides.md](docs/demo-day-slides.md) | S10 (M4) | 8-slide Demo Day deck script (for `docs/demo-day.pdf`), 7-min run-sheet & backup video checklist |

### Individual AI Engineering Logs (`logs/`)
| Member | Student ID | S1–5 Role -> S6–10 Role | Log File (incl. Session 10 Final Reflection) |
|--------|------------|-------------------------|----------------------------------------------|
| Lê Trần Nhật Huy | `DE180335` | Product / Spec Owner -> QA / Test Lead | [logs/huy.md](logs/huy.md) |
| Vũ Bình Minh | `DE180352` | Tech Lead -> Reviewer | [logs/minh.md](logs/minh.md) |
| Phan Trung Hiếu | `DE180347` | QA / Test Lead -> Security & DevOps Lead | [logs/hieu.md](logs/hieu.md) |
| Ngụy Như Phan Nguyên | `DE180402` | Security & DevOps Lead -> Tech Lead | [logs/nguyen.md](logs/nguyen.md) |
| Nguyễn Xuân Trường | `DE190310` | Reviewer -> Product / Spec Owner | [logs/truong.md](logs/truong.md) |

## Tech Stack
- **Frontend (`client/`):** React 19 + Vite + TypeScript + plain CSS with design tokens (`client/src/styles/tokens.css`) and integrated generated UI components (`client/src/components/generated/`)
- **Backend (`server/`):** Node.js + Express + TypeScript + `zod` + `bcryptjs` + `jsonwebtoken` + `helmet` + `express-rate-limit` + `pino` structured JSON logs
- **Database:** PostgreSQL 16 (`docker-compose.yml` locally; Neon/Supabase in prod) + Prisma ORM (`server/prisma/schema.prisma`); SQLite fallback (`schema.test.prisma` / `file:./test.db`) for isolated local test runs
- **Testing & CI:** Vitest + Supertest (`server/tests/`), Vitest + React Testing Library (`client/tests/`), Playwright (`e2e/`), ESLint 9 (`eslint.config.mjs`), GitHub Actions + PostgreSQL 16 + Semgrep SAST + `npm audit` (`.github/workflows/ci.yml`)

## Prerequisites
- Node.js `v22+` (LTS) and `npm`
- Docker Desktop / Docker Engine (with `docker compose`)
- Git

## Setup & Run (from a fresh clone)

1. **Clone the repository and install dependencies:**
   ```bash
   git clone https://github.com/Minh3132004/AI_Course.git
   cd AI_Course
   npm install
   ```

2. **Create the local environment file:**
   ```bash
   cp .env.example server/.env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example server\.env`)*
   - Default `DATABASE_URL` in `.env.example` matches `docker-compose.yml` (`postgresql://clubhub:clubhub_dev_password@localhost:5432/clubhub?schema=public`).
   - Optionally set `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` in `server/.env` for live LLM promo generation; otherwise the server uses its built-in `local-template` provider.

3. **Start PostgreSQL 16 via Docker Compose:**
   ```bash
   docker compose up -d
   ```

4. **Generate the Prisma client, apply PostgreSQL migrations, and seed demo data:**
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

5. **Start both backend and frontend in dev mode:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend health probe (with DB check): `http://localhost:3000/health` (and `http://localhost:3000/api/health`)

## Demo Credentials (`npm run db:seed`)

Running `npm run db:seed` seeds 4 demo accounts (override defaults via `SEED_ADMIN_PASSWORD` / `SEED_DEMO_PASSWORD` in `server/.env`), 4 FPT clubs (`F-Code`, `JS Club`, `F-Media`, `DSC`), 5 events, sample registrations, announcements, Q&A comments, feedback, and welcome notifications:

| Role | Email | Default Password | Capabilities |
|------|-------|------------------|--------------|
| **Admin** | `admin@fpt.edu.vn` | `Admin123!` | Admin panel: lock/unlock users, approve/reject organizer upgrade requests |
| **Organizer** | `organizer.demo@clubhub.local` | `ClubHubDemo123!` | Owns seeded clubs/events; club join approval, announcements, QR check-in, broadcast, AI promo & feedback summary |
| **Member** | `student1.demo@clubhub.local` | `ClubHubDemo123!` | Student account with seeded tickets, Q&A, feedback & notifications |
| **Member** | `student2.demo@clubhub.local` | `ClubHubDemo123!` | Second student account for testing waitlist, club joins & multi-user flows |

## Test & Verification Commands
```bash
npm run dev               # Run Express server (:3000) + Vite client (:5173)
npm run lint              # ESLint across server/src and client/src
npm run typecheck         # TypeScript check (tsc --noEmit) in server + client
npm test                  # Vitest + Supertest (server) and Vitest + RTL (client)
npm run test:e2e          # Playwright E2E suite against live dev server
npm run build             # Typecheck + production build for server + client
npm run db:generate       # Generate Prisma client (PostgreSQL)
npm run db:generate:test  # Generate SQLite Prisma client for isolated local tests
npm run db:migrate        # Apply Prisma migrations (prisma migrate dev)
npm run db:seed           # Seed realistic FPT University demo clubs, users & events
```

## API Endpoints Summary

All validation failures return HTTP `400`, unauthorized requests return `401`, ownership/role violations return `403`, missing records return `404`, capacity/duplicate conflicts return `409`, oversized bodies return `413`, rate-limit hits return `429`, and upstream LLM failures return `502`, always shaped as `{ "error": "<message>" }` (with `"requestId"` on `500` server errors).

### Health & Authentication
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/health` | Public | Live service + PostgreSQL DB health probe (`200 { "status": "ok", "db": "ok" }` or `503` if DB unreachable) |
| `GET` | `/api/health` | Public | API-prefixed health check (`{ "status": "ok" }`) |
| `POST` | `/api/auth/register` | Public | Register `MEMBER` or `ORGANIZER` account (`201`, returns `{ token, user }`; rate-limited) |
| `POST` | `/api/auth/login` | Public | Sign in with email & password (`200`, returns `{ token, user }`; rate-limited) |
| `GET` | `/api/auth/me` | Bearer JWT | Return current authenticated user profile |

### Profile, Account & Admin Governance *(v2 Gói A)*
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/me/profile` | Bearer JWT | Get signed-in user's profile (`studentId`, `major`, `bio`, `organizerRequestStatus`) |
| `PUT` | `/api/me/profile` | Bearer JWT | Update signed-in user's profile fields |
| `POST` | `/api/me/change-password` | Bearer JWT | Change password after verifying current `bcrypt` password |
| `POST` | `/api/me/request-organizer` | Bearer JWT | Submit organizer role upgrade request (`organizerRequestStatus -> PENDING`) |
| `GET` | `/api/admin/users` | Admin | List all users, active status, and organizer upgrade requests |
| `PATCH` | `/api/admin/users/:id/status` | Admin | Lock or unlock a user account (`isActive: boolean`; blocks self-lock) |
| `PATCH` | `/api/admin/users/:id/organizer-request` | Admin | Approve or reject a student's organizer request (`APPROVED \| REJECTED`) |

### Clubs & Club Community
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/clubs` | Optional JWT | List clubs (optional `?search=...`) with follower & membership state |
| `GET` | `/api/clubs/:id` | Optional JWT | Get a single club profile with event, member, and follower counts |
| `POST` | `/api/clubs` | Organizer | Create a new club (`201`) |
| `PUT` | `/api/clubs/:id` | Club Owner | Update club details (`200`) |
| `DELETE` | `/api/clubs/:id` | Club Owner | Delete a club (`204`, `409` if events still linked) |
| `POST` | `/api/clubs/:id/join` | Bearer JWT | Submit a `ClubMembership` join request with optional note (`201`) |
| `GET` | `/api/clubs/:id/members` | Public | List club members and membership statuses |
| `PATCH` | `/api/clubs/:id/members/:membershipId` | Club Owner | Approve/reject join request and assign role (`MEMBER \| CORE_TEAM \| PRESIDENT`) |
| `GET` | `/api/clubs/:id/announcements` | Public | List club announcements (pinned first) |
| `POST` | `/api/clubs/:id/announcements` | Club Owner | Post a new club announcement (`pinned` optional, `201`) |
| `DELETE` | `/api/clubs/:id/announcements/:announcementId` | Club Owner | Delete a club announcement (`204`) |
| `POST` | `/api/clubs/:id/follow` | Bearer JWT | Follow a club (`201`) |
| `DELETE` | `/api/clubs/:id/follow` | Bearer JWT | Unfollow a club (`200`) |

### Events
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/events` | Optional JWT | List events (optional `?club=&clubId=&category=&status=`) with seat counts, bookmark & registration state |
| `GET` | `/api/events/:id` | Optional JWT | Get a single event by ID |
| `POST` | `/api/events` | Organizer | Create a club event (`201`; enforces `club.ownerId === req.user.id` when linking `clubId`) |
| `PUT` | `/api/events/:id` | Event Owner | Update an event (`200`; enforces linked `clubId` ownership) |
| `DELETE` | `/api/events/:id` | Event Owner | Delete an event (`204`) |

### Registrations, Waitlist, QR Check-In & Attendance Stats
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/me/registrations` | Bearer JWT | List the signed-in user's registered & waitlisted events ("My Tickets" with QR `ticketCode`) |
| `POST` | `/api/events/:id/register` | Bearer JWT | Reserve a seat atomically (`201`, supports `joinWaitlist: true`; enforces ±90 min schedule conflict check & capacity `409`) |
| `DELETE` | `/api/events/:id/register` | Bearer JWT | Cancel registration and automatically promote the next FIFO `WAITLISTED` student (`200`) |
| `POST` | `/api/events/:id/checkin-qr` | Event Owner | Check in an attendee by scanning/submitting their unique QR `ticketCode` (`200`) |
| `GET` | `/api/events/:id/registrations` | Event Owner | List all registered & waitlisted attendees for an event |
| `GET` | `/api/events/:id/registrations/export` | Event Owner | Download formula-safe attendee roster as `text/csv` |
| `PATCH` | `/api/events/:id/registrations/:regId/checkin` | Event Owner | Toggle attendee status between `REGISTERED` and `CHECKED_IN` |
| `GET` | `/api/events/:id/stats` | Event Owner | Return `capacity`, `registeredCount`, `checkedInCount`, `remainingSeats`, and `fillRate` |

### Bookmarks, Q&A Comments & Event Feedback *(v2 Gói A)*
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/bookmarks` | Bearer JWT | List all events bookmarked by the signed-in user |
| `POST` | `/api/events/:id/bookmark` | Bearer JWT | Bookmark an event (`201`) |
| `DELETE` | `/api/events/:id/bookmark` | Bearer JWT | Remove an event bookmark (`200`) |
| `GET` | `/api/events/:id/comments` | Public | List Q&A comments on an event |
| `POST` | `/api/events/:id/comments` | Bearer JWT | Post a Q&A comment (`201`) |
| `DELETE` | `/api/events/:id/comments/:commentId` | Author / Owner | Delete a Q&A comment (`200`) |
| `GET` | `/api/events/:id/feedback` | Public | List 1–5★ event ratings/comments and average rating |
| `POST` | `/api/events/:id/feedback` | Bearer JWT | Create or update the user's 1–5★ feedback for an event (`201`) |

### AI Assistant, Notifications, Broadcast & Campus Analytics
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/events/:id/ai-promo` | Event Owner | Generate social post, hashtags, and organizer checklist (`tone`: `energetic \| professional \| casual`; rate-limited; `502`-safe) |
| `PUT` | `/api/events/:id/ai-promo` | Event Owner | Persist organizer edits to the generated social post, hashtags, and checklist checkboxes |
| `POST` | `/api/events/:id/ai-feedback-summary` | Event Owner | Generate an AI summary of attendee ratings & feedback comments (rate-limited; `local-template` fallback) |
| `POST` | `/api/events/:id/broadcast` | Event Owner | Send an in-app notification broadcast to all active event attendees (`200`) |
| `GET` | `/api/notifications` | Bearer JWT | List the signed-in user's in-app notifications & unread count |
| `PATCH` | `/api/notifications/read-all` | Bearer JWT | Mark all of the user's notifications as read |
| `PATCH` | `/api/notifications/:id/read` | Bearer JWT | Mark a single notification as read |
| `GET` | `/api/analytics/overview` | Public | Campus analytics overview (event/club/registration totals, fill rates, top clubs & category breakdown) |
