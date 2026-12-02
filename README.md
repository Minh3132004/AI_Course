# ClubHub – Nhom01 (Course 4: The Modern AI Software Developer)

A university club and event management web application for FPT University student clubs and attendees. Supports role-based JWT authentication, club directory management, event CRUD & filtering, atomic seat-capacity registration, organizer check-in/CSV export, an AI promo & prep checklist assistant, and a token-based responsive UI.

## Key Documents
- **Problem Statement:** [docs/problem-statement.md](docs/problem-statement.md)
- **PRD (v1):** [docs/PRD.md](docs/PRD.md)
- **Agent Context:** [CLAUDE.md](CLAUDE.md)
- **Agent Automations (S5):** [docs/automations.md](docs/automations.md)
- **MVP Responsive & Accessibility Checklist (S6):** [docs/mvp-a11y-checklist.md](docs/mvp-a11y-checklist.md)

## Team & Rotated Roles (Nhom01 – FPT University SE)

Per Lab 06, roles rotated after Session 6 so every member experiences a second engineering responsibility across the second half of the course:

| Member | Student ID | Sessions 1–5 (Starting Role) | Sessions 6–10 (Rotated Role) | Engineering Log |
|--------|------------|------------------------------|------------------------------|-----------------|
| Lê Trần Nhật Huy | `DE180335` | Product / Spec Owner | QA / Test Lead | [logs/huy.md](logs/huy.md) |
| Vũ Bình Minh | `DE180352` | Tech Lead | Reviewer | [logs/minh.md](logs/minh.md) |
| Phan Trung Hiếu | `DE180347` | QA / Test Lead | Security & DevOps Lead | [logs/hieu.md](logs/hieu.md) |
| Ngụy Như Phan Nguyên | `DE180402` | Security & DevOps Lead | Tech Lead | [logs/nguyen.md](logs/nguyen.md) |
| Nguyễn Xuân Trường | `DE190310` | Reviewer | Product / Spec Owner | [logs/truong.md](logs/truong.md) |

## Tech Stack
- **Frontend (`client/`):** React 19 + Vite + TypeScript + plain CSS with design tokens (`client/src/styles/tokens.css`) and integrated generated UI components (`client/src/components/generated/`)
- **Backend (`server/`):** Node.js + Express + TypeScript + `zod` + `bcryptjs` + `jsonwebtoken`
- **Database:** PostgreSQL 16 (`docker-compose.yml`) + Prisma ORM (`server/prisma/schema.prisma`); SQLite fallback (`schema.test.prisma` / `file:./test.db`) for isolated local test runs
- **Testing & CI:** Vitest + Supertest (`server/tests/`), Vitest + React Testing Library (`client/tests/`), Playwright (`e2e/`), ESLint 9 (`eslint.config.mjs`), GitHub Actions + PostgreSQL 16 (`.github/workflows/ci.yml`)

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

4. **Generate the Prisma client and apply PostgreSQL migrations:**
   ```bash
   npm run db:generate
   npm run db:migrate
   ```

5. **Start both backend and frontend in dev mode:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3000/api/health`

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
```

## API Endpoints Summary

All validation failures return HTTP `400`, unauthorized requests return `401`, ownership/role violations return `403`, missing records return `404`, capacity/duplicate conflicts return `409`, and upstream LLM failures return `502`, always shaped as `{ "error": "<message>" }`.

### Health & Authentication
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/health` | Public | Health check (`{ "status": "ok" }`) |
| `POST` | `/api/auth/register` | Public | Register `MEMBER` or `ORGANIZER` account (`201`, returns `{ token, user }`) |
| `POST` | `/api/auth/login` | Public | Sign in with email & password (`200`, returns `{ token, user }`) |
| `GET` | `/api/auth/me` | Bearer JWT | Return current authenticated user profile |

### Clubs
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/clubs` | Public | List clubs (optional `?search=...`) |
| `GET` | `/api/clubs/:id` | Public | Get a single club profile with event count |
| `POST` | `/api/clubs` | Organizer | Create a new club (`201`) |
| `PUT` | `/api/clubs/:id` | Club Owner | Update club details (`200`) |
| `DELETE` | `/api/clubs/:id` | Club Owner | Delete a club (`204`, `409` if events still linked) |

### Events
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/events` | Optional JWT | List events (optional `?club=&clubId=&category=&status=`) with seat counts and registration state |
| `GET` | `/api/events/:id` | Optional JWT | Get a single event by ID |
| `POST` | `/api/events` | Organizer | Create a club event (`201`) |
| `PUT` | `/api/events/:id` | Event Owner | Update an event (`200`) |
| `DELETE` | `/api/events/:id` | Event Owner | Delete an event (`204`) |

### Registrations, Check-In & Attendance Stats
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/me/registrations` | Bearer JWT | List the signed-in user's booked events ("My Tickets") |
| `POST` | `/api/events/:id/register` | Bearer JWT | Reserve a seat atomically via `prisma.$transaction` (`201`, `409` if full/closed/duplicate) |
| `DELETE` | `/api/events/:id/register` | Bearer JWT | Cancel the current user's registration and free the seat (`200`) |
| `GET` | `/api/events/:id/registrations` | Event Owner | List all registered attendees for an event |
| `GET` | `/api/events/:id/registrations/export` | Event Owner | Download attendee roster as `text/csv` |
| `PATCH` | `/api/events/:id/registrations/:regId/checkin` | Event Owner | Toggle attendee status between `REGISTERED` and `CHECKED_IN` |
| `GET` | `/api/events/:id/stats` | Event Owner | Return `capacity`, `registeredCount`, `checkedInCount`, `remainingSeats`, and `fillRate` |

### AI Event Promo & Prep Checklist
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/events/:id/ai-promo` | Event Owner | Generate social post, hashtags, and organizer checklist (`tone`: `energetic \| professional \| casual`; returns `502` on upstream failure without modifying saved data) |
| `PUT` | `/api/events/:id/ai-promo` | Event Owner | Persist organizer edits to the generated social post, hashtags, and checklist checkboxes |
