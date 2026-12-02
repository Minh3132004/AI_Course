# AI Engineering Log – Ngụy Như Phan Nguyên (Nhom01)

> Role: Security & DevOps Lead | Student ID: DE180402 | File: `logs/nguyen.md`
> Individual engineering log tracking how I directed, verified, and corrected the coding agent each session.

## Session 3

### 2026-12-02 – Session 3: bcrypt hashing, JWT configuration, PostgreSQL `docker-compose.yml`, and env hygiene
- **Goal:** Stand up a reproducible local PostgreSQL 16 environment via `docker-compose.yml`, align `.env.example` and `.gitignore` for zero-secret commits, and audit the agent's `bcryptjs` and `jsonwebtoken` implementation before merging Session 3.
- **Key prompt(s):**
  > "Create `docker-compose.yml` running `postgres:16-alpine` with a named volume, `pg_isready` healthcheck, and credentials matching `.env.example`. Audit `server/src/services/auth-service.ts` and `server/src/middleware/auth.ts`: enforce `bcryptjs` cost factor `>= 10`, require `JWT_SECRET` from env with no hardcoded production fallback, set token expiration (`JWT_EXPIRES_IN`, default `7d`), and never log tokens or secrets."
- **What the agent did:** Added `docker-compose.yml` for PostgreSQL 16, expanded `.env.example` with `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `PORT`, updated `auth-service.ts` to hash passwords with `bcryptjs` (`10` salt rounds) and sign JWTs with `{ sub, email, role }` plus explicit expiration, and added startup validation for `JWT_SECRET`.
- **What I checked:** Verified `docker compose config` and container startup/healthcheck, inspected `git status` and `git diff` to confirm `.env` and `server/.env` remain untracked and listed in `.gitignore`, checked database rows to confirm `passwordHash` stores `$2a$10$...` hashes rather than plaintext, verified tampered/expired JWTs return `401` without leaking stack traces, and ran `npm run typecheck` and `npm run build`.
- **What was wrong / what I changed:**
  1. In the agent's initial auth draft, `jwt.sign` fell back to `"dev-secret"` when `process.env.JWT_SECRET` was missing and omitted `expiresIn`, creating an indefinite token signed with a predictable key. I removed the hardcoded secret fallback so the server fails fast if `JWT_SECRET` is unset, and enforced a `7d` default expiry via `JWT_EXPIRES_IN`.
  2. The initial `docker-compose.yml` used database name `postgres` while `.env.example` pointed to `clubhub`, causing `prisma migrate dev` to fail on first run. I unified both to `clubhub` / port `5432` and added a brief note in `CLAUDE.md` on the SQLite fallback for environments without Docker.
  3. Confirmed `cors()` and Express error handling never print `Authorization` headers or Prisma connection strings in error responses.
- **What I learned:** Coding agents frequently insert convenience defaults like fallback JWT secrets that silently weaken security, so every auth and infra diff needs a dedicated config and secret-hygiene pass.

---

## Final reflection (Session 10)
*(To be completed in Session 10, ~1 page covering the four course prompts:)*
1. How did your way of working with the agent change from Session 1 to Session 9?
2. One situation where the agent saved you a lot of time, and one where it cost you time.
3. Which parts of the product can you explain line by line? Which parts can't you, and why?
4. Your personal rules for using coding agents from now on (3–5 rules).
