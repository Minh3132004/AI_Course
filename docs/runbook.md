# Runbook – ClubHub (Nhom01)

## Service overview
- **Frontend URL:** `https://clubhub-nhom01.vercel.app` *(update with final Vercel production URL on deploy)*
- **Backend URL:** `https://clubhub-api-nhom01.onrender.com` *(update with final Render production URL on deploy)*
- **Health check:** `GET /health` (returns `200 { "status": "ok", "db": "ok" }` after a lightweight Prisma `SELECT 1` probe, or `503 { "status": "error", "db": "unreachable" }` if PostgreSQL is down; legacy `/api/health` alias returns `{ "status": "ok" }`)
- **Hosting:** Vercel (Frontend static React 19 + Vite build from `client/`) / Render (Backend Node.js 22 + Express + TypeScript Web Service from `server/`)
- **Database:** Neon or Supabase managed PostgreSQL 16 (free tier) via Prisma ORM (`server/prisma/schema.prisma`)
- **Owners (on-call – Nhom01, FPT University SE):**
  - **Primary On-Call (Security & DevOps):** Ngụy Như Phan Nguyên (`DE180402`, S1–S5 Security & DevOps / S6–S10 Tech Lead) & Phan Trung Hiếu (`DE180347`, S6–S10 Security & DevOps)
  - **Escalation (Tech Lead & Reviewer):** Vũ Bình Minh (`DE180352`, S1–S5 Tech Lead / S6–S10 Reviewer)
  - **Product & QA Support:** Lê Trần Nhật Huy (`DE180335`, S1–S5 Product / S6–S10 QA) & Nguyễn Xuân Trường (`DE190310`, S1–S5 Reviewer / S6–S10 Product)

## Run locally
Run from the repository root (`AI_Course/`):
```bash
# 1. Copy example environment variables into the backend workspace
cp .env.example server/.env
# (Windows PowerShell: Copy-Item .env.example server\.env)

# 2. Start local PostgreSQL 16 container (clubhub-postgres on localhost:5432)
docker compose up -d

# 3. Install workspace dependencies (client + server)
npm install

# 4. Generate Prisma client, apply migrations, and seed demo data
npm run db:generate
npm run db:migrate
npm run db:seed

# 5. Start Express API (:3000) and Vite React frontend (:5173) concurrently
npm run dev
```

Verify local services:
```bash
curl -i http://localhost:3000/health
# Expected: HTTP/1.1 200 OK -> {"status":"ok","db":"ok"}
```
Open `http://localhost:5173` in a browser (Vite proxies `/api/*` to `http://localhost:3000` in development).

## Environment variables
Never commit `.env`, `server/.env`, `client/.env`, or real credentials. The backend must fail fast on startup if a required production variable (`DATABASE_URL`, `JWT_SECRET`) is missing.

| Name | Where set | Purpose |
|------|-----------|---------|
| `DATABASE_URL` | Render env & local `server/.env` | PostgreSQL connection string for Prisma (`postgresql://...`; include `?sslmode=require` on Neon/Supabase). Required in all non-test environments. |
| `JWT_SECRET` | Render env & local `server/.env` | Secret key (`>= 32` random bytes) used to sign and verify Bearer JWT tokens. Required when `NODE_ENV=production` (server refuses to boot if unset). |
| `PORT` | Render env (auto-injected) & local `server/.env` | HTTP port Express listens on (defaults to `3000` locally; Render sets its own port automatically). |
| `CORS_ORIGIN` | Render env & local `server/.env` | Comma-separated allowlist of browser origins permitted to call the API (e.g., `https://clubhub-nhom01.vercel.app` in prod; defaults to `http://localhost:5173,http://127.0.0.1:5173` locally). |
| `LOG_LEVEL` | Render env & local `server/.env` | Structured JSON logger verbosity (`info` in production, `debug` locally, `silent` in tests). Controls Pino JSON stdout output. |
| `ANTHROPIC_API_KEY` | Render env (optional) & local `server/.env` | Anthropic API key for `POST /api/events/:id/ai-promo`. Leave blank to use the zero-cost `local-template` fallback provider. |
| `OPENAI_API_KEY` | Render env (optional) & local `server/.env` | OpenAI API key alternative for `POST /api/events/:id/ai-promo`. Leave blank if using Anthropic or `local-template`. |
| `AI_PROVIDER` | Render env & local `server/.env` | Selects the AI promo provider: `auto` (prefers live key if present, else `local-template`), `anthropic`, `openai`, or `local-template`. |
| `VITE_API_URL` | Vercel env (Production & Preview) | Public Render backend base URL (e.g., `https://clubhub-api-nhom01.onrender.com`, no trailing slash) prefixed onto `/api/...` calls in production builds. Leave unset in local dev so Vite's `/api` proxy is used. |

## Deploy

### Pre-deploy checklist (automated via GitHub Actions CI)
1. Open a Pull Request targeting `main` from a feature/ops branch (never commit directly to `main`).
2. Confirm `.github/workflows/ci.yml` passes both jobs:
   - `test`: PostgreSQL 16 service container, `npm audit --omit=dev --audit-level=critical`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and Playwright E2E (`npm run test:e2e`).
   - `security`: `semgrep scan --config auto --error`.
3. Merge the approved PR to `main` — both Render and Vercel auto-deploy from `main`.

### Platform configuration
- **Backend (Render Web Service):**
  - **Branch:** `main` · **Root Directory:** repo root (`.`)
  - **Build Command:** `npm ci && npm run db:generate && npm run build --workspace=server && npx --workspace=server prisma migrate deploy`
  - **Start Command:** `npm run start --workspace=server`
  - **Health Check Path:** `/health`
  - **Environment:** `NODE_ENV=production` + all server variables in the table above.
- **Frontend (Vercel Project):**
  - **Branch:** `main` · **Root Directory:** `client` · **Framework Preset:** `Vite`
  - **Build Command:** `npm run build` · **Output Directory:** `dist`
  - **Environment:** `VITE_API_URL=https://clubhub-api-nhom01.onrender.com`

### Post-deploy verification commands
*(Note: Render free-tier instances sleep after ~15 minutes idle; allow 30–60 seconds on the first cold request before declaring an outage.)*

```bash
# 1. Verify backend health and PostgreSQL connectivity (expect 200 + {"status":"ok","db":"ok"})
curl -i https://clubhub-api-nhom01.onrender.com/health

# 2. Verify security headers (Helmet) and public API read path
curl -sI https://clubhub-api-nhom01.onrender.com/api/events | grep -iE "http/|x-content-type-options|x-powered-by"

# 3. Verify CORS allows the Vercel origin and blocks unknown origins
curl -sI -X OPTIONS \
  -H "Origin: https://clubhub-nhom01.vercel.app" \
  -H "Access-Control-Request-Method: GET" \
  https://clubhub-api-nhom01.onrender.com/api/events | grep -i "access-control-allow-origin"

# 4. Confirm live JSON request logs appear in Render Dashboard -> Logs (look for status 200 + requestId)
```
Finally, open `https://clubhub-nhom01.vercel.app` on a mobile phone (or `375px` viewport) and execute one end-to-end smoke flow: sign in → browse events → register/cancel a seat → verify seat count updates.

## Roll back

### 1. Backend rollback (Render)
- **Fast path (Render UI, ~1–2 min):** Open Render Dashboard → **ClubHub API** → **Events / Deploys** → locate the last green deploy commit → click **Rollback to this deploy**.
- **Git path (keeps `main` clean):**
  ```bash
  git checkout main && git pull
  git revert <bad-commit-sha>
  git push origin main
  ```
  Wait for Render auto-deploy to finish and re-run `curl -i https://clubhub-api-nhom01.onrender.com/health`.

### 2. Frontend rollback (Vercel)
- Open Vercel Dashboard → **ClubHub** → **Deployments** → locate the previous `Ready` production deployment → open the `...` menu → click **Instant Rollback**.
- Verify the public Vercel URL loads and API calls succeed in browser DevTools Network tab.

### 3. Database / Prisma migration rollback (Neon / Supabase)
**Never run `prisma migrate reset` against production** (it drops all tables and data).
1. Inspect migration state against the production `DATABASE_URL` (set locally only in an ephemeral shell, never committed):
   ```bash
   npx --workspace=server prisma migrate status
   ```
2. If a migration failed mid-deploy and left `_prisma_migrations` in a failed state:
   ```bash
   npx --workspace=server prisma migrate resolve --rolled-back "<migration_folder_name>"
   ```
3. If an applied schema change broke the previous backend release:
   - Prefer **forward-fix** via a new additive rollback SQL migration (`npx --workspace=server prisma migrate deploy`) that restores dropped columns/constraints without losing new rows.
   - For severe data corruption, restore a **Neon branch / point-in-time recovery (PITR)** snapshot or **Supabase daily backup**, update `DATABASE_URL` in Render to the restored branch/instance, and trigger a Render restart.
4. Re-verify `GET /health` returns `200 {"status":"ok","db":"ok"}` and spot-check `GET /api/events` and `GET /api/clubs`.

## Known issues / common alerts
| Symptom | Likely cause | First action |
|---------|-------------|--------------|
| `GET /health` returns `503` (`"db":"unreachable"`) | Neon/Supabase database paused or suspended, invalid `DATABASE_URL`, or missing `?sslmode=require` parameter | Check Neon/Supabase dashboard status, verify `DATABASE_URL` in Render env (without printing secrets), and re-test `curl -i https://<backend>/health`. |
| First API request takes 30–60 s or browser times out initially | Render free-tier web service spun down after 15 min of inactivity (cold start) | Hit `GET /health` once to warm the container; open the app 3–5 minutes before any live demo. |
| Browser console shows CORS error (`No 'Access-Control-Allow-Origin' header`) | `CORS_ORIGIN` on Render does not exactly match the Vercel URL (e.g., wrong domain, `http` vs `https`, or stray trailing `/`) | Update `CORS_ORIGIN` in Render Dashboard to match the exact Vercel origin(s), save to trigger restart, and verify with `curl -I -X OPTIONS`. |
| Render deploy fails on boot with `JWT_SECRET` or missing env error | Required production env var (`JWT_SECRET` or `DATABASE_URL`) was deleted, renamed, or left blank in Render | Check Render deploy logs for the exact fail-fast variable name, restore the env var in Render Dashboard, and redeploy. |
| API returns `500 Internal server error` with Prisma `P2021` / `P2022` in Render logs | A new Prisma schema change was deployed without `prisma migrate deploy` completing | Run `npx --workspace=server prisma migrate status` against prod DB, verify the Render Build Command includes `npx --workspace=server prisma migrate deploy`, and trigger a manual deploy or rollback. |
| Users see `429 Too many requests, please try again later` | `express-rate-limit` triggered (`15 req / 15 min` on `/api/auth/login` & `/api/auth/register`; `5 req / 15 min` on `POST /api/events/:id/ai-promo`), often behind shared campus NAT Wi-Fi | Check Render JSON logs for repeated IP bursts to confirm benign campus traffic vs. abuse; wait out the 15-minute window or temporarily tune limiter thresholds in `server/src/middleware/rate-limit.ts`. |
| `POST /api/events/:id/ai-promo` returns `502 AI assistant is temporarily unavailable` | Upstream Anthropic/OpenAI outage, quota exceeded, or invalid API key | Check Render JSON error logs by `requestId`; immediately set `AI_PROVIDER=local-template` in Render env to keep promo generation working with zero downtime while rotating the key. |
| Client requests fail with `413 Request body too large` | Request JSON payload exceeded the `100kb` limit in `server/src/app.ts` | Inspect the client payload in DevTools Network tab (e.g., accidental base64 image pasted into description); keep payloads under `100kb` per `CLAUDE.md` security rules. |
