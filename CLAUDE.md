# CLAUDE.md

> Auto-read by Claude Code at the start of every session. Keep under 150 lines, concrete, and true to the current repo state.

## Project
**ClubHub** (Nhom01) – university club and event management web app with capacity tracking, attendee registrations, and an AI promo/checklist assistant. Full spec: `docs/PRD.md`. Problem statement: `docs/problem-statement.md`.

## Tech stack
- Monorepo: npm workspaces (`client`, `server`)
- Frontend (`client/`): React + Vite + TypeScript, plain CSS (no UI library)
- Backend (`server/`): Node.js + Express + TypeScript (`tsx` in dev)
- Database: Prisma ORM (`server/prisma/schema.prisma`) with SQLite locally (`DATABASE_URL="file:./dev.db"`); switches to PostgreSQL in Session 9
- Validation: `zod`

## Commands
Run from repo root unless noted:
```bash
npm install               # install all workspaces
npm run db:generate       # generate Prisma client
npm run db:migrate        # apply SQLite migrations (prisma migrate dev)
npm run dev               # start server (:3000) + client (:5173) together
npm run typecheck         # tsc --noEmit across server + client
npm run build             # typecheck + production build for server + client
```
*(Tests with Vitest/Supertest/Playwright and ESLint will be added in Session 4.)*

## Project structure
- `docs/` – `problem-statement.md`, `PRD.md`
- `server/prisma/schema.prisma` – database schema and migrations
- `server/src/index.ts` – server bootstrap (loads env, listens on `PORT`)
- `server/src/app.ts` – Express app, middleware, route registration, error handler
- `server/src/routes/` – one Express router per resource (`events.ts`); zod validation here
- `server/src/services/` – business logic & Prisma calls (no Express `req`/`res` objects here)
- `server/src/lib/prisma.ts` – shared `PrismaClient` singleton
- `client/src/pages/` – top-level views (`EventsPage.tsx`)
- `client/src/components/` – reusable UI components (`EventForm.tsx`, `EventCard.tsx`)
- `client/src/api/` – typed `fetch` wrappers (`events-api.ts`)
- `client/src/types/` – shared frontend TypeScript types (`event.ts`)

## Conventions
- TypeScript `strict: true`; avoid `any` unless justified in a comment.
- Validate every request body and query with `zod` in the route layer.
- Return all errors as `{ "error": "<clear message>" }` with proper HTTP status (`400`, `403`, `404`, `409`, `500`).
- Use `kebab-case` for non-component files (`events-service.ts`, `events-api.ts`) and `PascalCase` for React components (`EventCard.tsx`).
- Keep client requests relative (`/api/...`); Vite proxies `/api` to `http://localhost:3000` in dev.
- Only implement what is asked. List optional suggestions separately instead of silently adding features.

## Workflow rules for the agent
- For any change touching more than one file: **propose a short plan first** and wait for approval.
- Run `npm run typecheck` and `npm run build` before claiming work is done.
- Never commit directly to `main`; work on feature branches (`feat/...`, `fix/...`) and merge via PR.
- Never run `git push --force` or reset shared history.
- Never read, print, or commit `.env` files or real secrets; update `.env.example` when adding env vars.
- If a requirement is unclear in `docs/PRD.md`, ask instead of guessing.

## Security rules (expanded in Session 7)
- Never expose stack traces or raw Prisma errors in API responses.
- Keep `.env` and SQLite `*.db` files in `.gitignore`.
