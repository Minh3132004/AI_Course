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

## Session 7

### 2026-12-02 – Session 7: Security triage, cross-club IDOR fix, rate-limit hardening, and Semgrep CI integration
- **Goal:** Run the Session 7 security review across ClubHub (`npm audit`, Semgrep ruleset, and manual + `security-auditor` subagent review), triage every advisory and manual check, drive root-cause fixes for real findings, expand `CLAUDE.md` security rules, and wire automated security gates into `.github/workflows/ci.yml`.
- **Key prompt(s):**
  > "Audit `server/src/` and `client/src/` against our 5 mandatory security checks (IDOR/access control, bcrypt password hashing, secret hygiene, XSS/dangerouslySetInnerHTML, stack-trace leakage) plus HTTP headers, CORS, rate limiting, CSV export, and LLM prompt sanitization. Propose root-cause fixes with failing security regression tests first, then update `.github/workflows/ci.yml` with `npm audit --omit=dev --audit-level=critical` and a Semgrep `security` job."
- **What the agent did:**
  - Triaged `npm audit` output (8 total advisories: 1 moderate, 5 high, 2 critical) and confirmed `npm audit --omit=dev --audit-level=critical` reports 0 critical production vulnerabilities.
  - Identified and fixed four real root-cause security gaps: (1) added `helmet()` and strict `CORS_ORIGIN` allowlist + `100kb` JSON body limit in `server/src/app.ts`; (2) replaced `ensureClubExists` with `ensureClubOwnership` in `server/src/services/events-service.ts` to block cross-club `clubId` IDOR on event create/update (`403` for non-owners, `404` for missing club); (3) created `server/src/middleware/rate-limit.ts` (`authLimiter` 15 req/15 min, `aiPromoLimiter` 5 req/15 min) mounted on `/api/auth/login`, `/api/auth/register`, and `POST /api/events/:id/ai-promo`; (4) hardened `sanitizePromptInput` in `server/src/services/ai-promo-service.ts` (stripping zero-width Unicode chars, control bytes, role-override prefixes, and `<event_data>` tags) and verified CSV formula-injection neutralization in `server/src/lib/csv.ts`.
  - Added the `npm audit --omit=dev --audit-level=critical` step and the `security` job (`container: semgrep/semgrep`, `semgrep scan --config auto --error`) to `.github/workflows/ci.yml`, authored `docs/security-report.md`, and expanded `## Security rules (Session 7)` in `CLAUDE.md`.
- **What I checked:**
  - Verified `npm audit` vs `npm audit --omit=dev` advisories directly: `tinypool <=2.1.1` (critical, GHSA-5gmw-xhrv-c9v3 / GHSA-85c8-ppgw-ccpr) and `@vitest/mocker <=4.1.11` (moderate) live exclusively inside `vitest` (devDependency test runner); `deepmerge-ts <8.0.0` (GHSA-ggr8-5vv4-36mx) and `effect <=3.22.0` (GHSA-7589-6fvf-x4pw) live inside `@prisma/config` / `prisma` CLI (build/migration-time only, not imported at runtime); `zod <4.6.6` (GHSA-mrhx-c7xc-m3w5, high) is mitigated in runtime by the `100kb` JSON body cap and bounded Zod collection/string lengths while tracked for the breaking Zod v4 migration.
  - Checked all 5 manual controls: `bcryptjs` (`10` salt rounds + constant-time `bcrypt.compare`), zero `dangerouslySetInnerHTML` occurrences in `client/src/`, zero committed secrets or `.env` files in repo/git history, generic `{ "error": "Internal server error" }` responses with no stack traces, and server-side ownership checks across clubs, events, registrations, check-ins, and AI promo routes.
  - Inspected `.github/workflows/ci.yml` YAML structure and verified `CLAUDE.md` remains well under the 150-line budget.
- **What was wrong / what I changed:**
  1. The agent initially wanted to run `npm audit fix --force`, which would have performed breaking major upgrades (`prisma@7`, `vitest@5`, `zod@4`) mid-sprint and broken existing Prisma/Zod schemas. I rejected blind `--force` upgrades, documented each advisory's actual runtime reachability and compensating controls in `docs/security-report.md`, and scoped CI to `npm audit --omit=dev --audit-level=critical`.
  2. In the initial cross-club IDOR check, `events-service.ts` only verified that `clubId` existed (`ensureClubExists`), allowing Organizer B to attach events to Organizer A's club. I had the agent enforce `club.ownerId === organizerId` (`ensureClubOwnership`) on both `createEvent` and `updateEvent`.
  3. The first rate-limiter draft stayed active during Vitest suites and caused existing auth/promo integration tests to hit `429`. I required a clean `NODE_ENV === "test"` bypass gated by `ENABLE_TEST_RATE_LIMIT === "true"` so security tests can explicitly exercise `429` without breaking unrelated test suites.
- **What I learned:** Automated scanners (`npm audit`, Semgrep) catch supply-chain and header/config gaps quickly, but business-logic flaws like cross-club IDOR only surface through manual threat modeling—and every dependency alert needs reachability triage rather than blind `audit fix --force`.

---

## Final reflection (Session 10)
*(To be completed in Session 10, ~1 page covering the four course prompts:)*
1. How did your way of working with the agent change from Session 1 to Session 9?
2. One situation where the agent saved you a lot of time, and one where it cost you time.
3. Which parts of the product can you explain line by line? Which parts can't you, and why?
4. Your personal rules for using coding agents from now on (3–5 rules).
