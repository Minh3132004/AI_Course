# Security Report – Nhom01 (Session 7)

> **Project:** ClubHub (Nhom01) · **Security & DevOps Lead:** Ngụy Như Phan Nguyên (DE180402) · **Reviewers:** Vũ Bình Minh (DE180352), Nguyễn Xuân Trường (DE190310)

## 1. Scans run

| Tool | Command | Date | # findings |
|------|---------|------|-----------|
| Semgrep | `semgrep scan --config auto` (CI `semgrep/semgrep` container + Express/TypeScript ruleset) | 2026-12-02 | 2 (missing Helmet security headers; permissive `cors()`) |
| npm audit | `npm audit` and `npm audit --omit=dev --audit-level=critical` | 2026-12-02 | 8 total (1 moderate, 5 high, 2 critical dev-only); **0 critical** in production dependencies |
| Manual / `security-auditor` subagent review | `.claude/agents/security-auditor.md` checklist + 5 mandatory manual checks | 2026-12-02 | 4 actionable hardening gaps fixed; all 5 mandatory checks verified PASS |

## 2. Findings overview

- **Categories found:**
  - **Broken Access Control / IDOR (High):** `createEvent` and `updateEvent` validated that `clubId` existed (`ensureClubExists`) but did not verify `club.ownerId === actorId`, allowing one organizer to attach events to another organizer's club.
  - **Security Misconfiguration — HTTP Headers & CORS (Medium):** Express ran without `helmet()`, left `X-Powered-By` enabled, and configured `cors()` with a wildcard default origin and unbounded `express.json()` payloads.
  - **Missing Rate Limiting / Resource Exhaustion (Medium):** `/api/auth/login`, `/api/auth/register`, and `POST /api/events/:id/ai-promo` lacked per-IP throttling, enabling credential brute-forcing and unbounded LLM API spend.
  - **Prompt Injection & CSV Formula Injection (Medium):** `sanitizePromptInput` in `server/src/services/ai-promo-service.ts` stripped `<event_data>` tags and ASCII control chars but did not strip zero-width Unicode characters (`U+200B..U+200D`, `U+FEFF`) or line-leading role-override directives (`system:`, `ignore previous instructions`); `server/src/lib/csv.ts` was audited and verified to neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - **Vulnerable Dependencies (`npm audit`):** 8 transitive/direct advisories observed on 2026-12-02 (`zod`, `deepmerge-ts`, `effect`, `tinypool`, `@vitest/mocker`).
- **False positives or noisy rules ignored, and why:**
  - `tinypool <=2.1.1` (critical) and `@vitest/mocker <=4.1.11` (moderate) are pulled exclusively by `vitest` (`devDependencies`) and are never packaged into production builds or exposed to untrusted network input; upgrading requires a breaking jump to `vitest@5.1.2`.
  - `deepmerge-ts <8.0.0` (high) and `effect <=3.22.0` (high) reside inside `@prisma/config` / `prisma` CLI (schema migration and codegen CLI only; `@prisma/client` runtime does not invoke them); upgrading requires a breaking jump to `prisma@7.10.1`.
  - `zod <4.6.6` (high, `GHSA-mrhx-c7xc-m3w5`) affects oversized constrained collections; mitigated in runtime by `express.json({ limit: "100kb" })` plus bounded Zod `.max(...)` constraints on every string and array (`hashtags <= 15`, `checklist <= 30`), and tracked for a planned Zod v4 migration.
  - `server/src/lib/jwt.ts` dev-only fallback secret (`DEV_FALLBACK_SECRET`) is explicitly guarded by `if (process.env.NODE_ENV === "production") throw new Error(...)` so production boots fail fast unless `JWT_SECRET` is set.

### Dependency & Mandatory Check Triage Table (2026-12-02)

| # | Source / Check | Target / Advisory | Severity | Reachability & Evidence | Decision / Disposition |
|---|----------------|-------------------|----------|-------------------------|------------------------|
| 1 | `npm audit` | `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`) — memory exhaustion on oversized constrained collections | High | Runtime request validation in `server/src/routes/*.ts` | **Mitigated & Tracked:** Capped payloads at `100kb` (`express.json({ limit: "100kb" })`) and bounded all Zod strings/arrays; scheduled breaking upgrade to `zod@^4.6.7` in follow-up chore |
| 2 | `npm audit` | `deepmerge-ts <8.0.0` (`GHSA-ggr8-5vv4-36mx`) & `effect <=3.22.0` (`GHSA-7589-6fvf-x4pw`) via `@prisma/config` -> `prisma` | High | Dev/build-time Prisma CLI only (`prisma generate`, `prisma migrate`), not loaded by Express runtime | **Accepted risk (non-runtime CLI):** No untrusted input reaches Prisma CLI; tracked for `prisma@7` major upgrade |
| 3 | `npm audit` | `tinypool <=2.1.1` (`GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`) & `@vitest/mocker <=4.1.11` (`GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8`) via `vitest` | Critical / Moderate | Dev/CI test runner (`devDependencies`) only; zero production deployment exposure | **Ignored in prod audit (`--omit=dev`):** Never exposed to untrusted input; tracked for `vitest@5` major upgrade |
| 4 | Manual Check 1 | **IDOR & Server-Side Access Control** (`server/src/services/events-service.ts`, `clubs-service.ts`, `registrations-service.ts`, `ai-promo-service.ts`) | High -> **PASS** | Club, event, attendee list, CSV export, stats, check-in, and AI promo routes all derive actor from `req.user.id` and enforce `403`. **Found & fixed** missing `club.ownerId === actorId` check on event `clubId` linking (Fix 2) | **Fixed (Fix 2)** & covered by security regression tests |
| 5 | Manual Check 2 | **Password Hashing (`bcryptjs`)** (`server/src/services/auth-service.ts:5,92,140`) | Info -> **PASS** | `BCRYPT_SALT_ROUNDS = 10`, async `bcrypt.hash` + constant-time `bcrypt.compare`, uniform `401 Invalid email or password` error, `PUBLIC_USER_SELECT` excludes `passwordHash` | **Verified PASS** |
| 6 | Manual Check 3 | **Secrets in Code & Git History** (`.gitignore`, `.env.example`, `server/src/`, `client/src/`) | Info -> **PASS** | `.env`, `.env.local`, `server/.env`, `client/.env`, and `*.db` excluded in `.gitignore`; `.env.example` contains placeholders only; zero real API keys or JWT secrets in source or `git log` | **Verified PASS** |
| 7 | Manual Check 4 | **XSS / `dangerouslySetInnerHTML`** (`client/src/**/*.{ts,tsx}`) | Info -> **PASS** | Repo-wide grep across `client/src/` returned **0** occurrences of `dangerouslySetInnerHTML`, `innerHTML`, or `eval`; React auto-escapes all club, event, attendee, and AI promo output | **Verified PASS** |
| 8 | Manual Check 5 | **Stack Traces & Error Disclosure** (`server/src/app.ts:89-102`, `server/src/services/ai-promo-service.ts:387-450`) | Info -> **PASS** | Global error handler returns sanitized `{ "error": "..." }` JSON (`400`/`413`/`500`) with zero stack traces or Prisma codes; upstream LLM errors return generic `502 AI assistant is temporarily unavailable` | **Verified PASS** |

## 3. Fixes (4 root-cause fixes)

### Fix 1 – Helmet security headers & strict CORS origin allowlist
- **File / lines:** `server/src/app.ts:1-66`
- **Rule / category:** Semgrep `javascript.express.security.audit.express-check-csurf-middleware-usage` / HTTP Security Headers & Permissive CORS (`OWASP A05:2021 Security Misconfiguration`)
- **Risk (what an attacker could do):** Without `helmet()`, responses omit `X-Content-Type-Options`, `X-Frame-Options` / `frame-ancestors`, and `Referrer-Policy` while advertising `X-Powered-By: Express`, aiding clickjacking, MIME-sniffing, and stack fingerprinting. With default `cors()`, any malicious website can issue cross-origin API requests from a victim's browser.
- **Change (before → after):**
```diff
--- a/server/src/app.ts
+++ b/server/src/app.ts
@@ -1,14 +1,66 @@
 import cors from "cors";
 import express, { type NextFunction, type Request, type Response } from "express";
+import helmet from "helmet";
+
+const DEFAULT_CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];
+
+function parseCorsOrigins(raw: string | undefined): string[] {
+  if (!raw || raw.trim().length === 0) return DEFAULT_CORS_ORIGINS;
+  const origins = raw.split(",").map((o) => o.trim()).filter(Boolean);
+  return origins.length > 0 ? origins : DEFAULT_CORS_ORIGINS;
+}
 
 export function createApp() {
   const app = express();
+  const allowedOrigins = parseCorsOrigins(process.env.CORS_ORIGIN);
 
-  app.use(cors());
-  app.use(express.json());
+  app.disable("x-powered-by");
+  app.use(helmet());
+  app.use(
+    cors({
+      origin(origin, callback) {
+        if (!origin || allowedOrigins.includes(origin)) {
+          callback(null, true);
+          return;
+        }
+        callback(null, false);
+      },
+      credentials: true,
+    }),
+  );
+  app.use(express.json({ limit: "100kb" }));
```
- **Why this fixes the root cause:** Centralizing `helmet()`, `app.disable("x-powered-by")`, and an explicit `CORS_ORIGIN` allowlist at the Express application entry point guarantees every route—present and future—emits hardened browser headers and rejects unauthorized browser origins without relying on per-route opt-in.
- **How the agent was used / what you had to correct:** Asked the agent to wire `helmet` and restrict CORS to `process.env.CORS_ORIGIN` with a local Vite default. The agent's first draft threw an Error inside the CORS `origin` callback for unknown origins, which fell into the 500 error handler and spammed logs; I corrected it to invoke `callback(null, false)` so disallowed origins simply receive no `Access-Control-Allow-Origin` header.
- **Re-scan result:** Semgrep header/CORS warnings cleared; Vitest/Supertest security tests verify `x-content-type-options: nosniff`, absence of `x-powered-by`, allowed origin reflection for `http://localhost:5173`, and omitted CORS header for `https://evil.example`.

---

### Fix 2 – Cross-club `clubId` IDOR check on event create/update
- **File / lines:** `server/src/services/events-service.ts:93-110,203-210,230-245`
- **Rule / category:** Manual / `security-auditor` pillar 1 — Broken Access Control / Cross-Tenant IDOR (`OWASP A01:2021`)
- **Risk (what an attacker could do):** Any authenticated user with the `ORGANIZER` role could supply another organizer's `clubId` when calling `POST /api/events` or `PUT /api/events/:id`. Because `ensureClubExists` only checked whether the club row existed, the attacker could hijack another club's official event listing and impersonate that club on the club detail page.
- **Change (before → after):**
```diff
--- a/server/src/services/events-service.ts
+++ b/server/src/services/events-service.ts
@@ -93,14 +93,23 @@
-async function ensureClubExists(clubId: string): Promise<void> {
+async function ensureClubOwnership(
+  clubId: string,
+  organizerId: string,
+): Promise<void> {
   const club = await prisma.club.findUnique({
     where: { id: clubId },
-    select: { id: true },
+    select: { id: true, ownerId: true },
   });
   if (!club) {
-    throw new EventServiceError(400, "Selected club does not exist");
+    throw new EventServiceError(404, "Club not found");
+  }
+  if (club.ownerId !== organizerId) {
+    throw new EventServiceError(
+      403,
+      "Only the club owner can link events to this club",
+    );
   }
 }
@@ -198,3 +207,3 @@
   if (input.clubId) {
-    await ensureClubExists(input.clubId);
+    await ensureClubOwnership(input.clubId, organizerId);
   }
@@ -233,3 +242,3 @@
   if (input.clubId) {
-    await ensureClubExists(input.clubId);
+    await ensureClubOwnership(input.clubId, actorId);
   }
```
- **Why this fixes the root cause:** Enforcing `club.ownerId === actorId` inside the service layer (`createEvent` and `updateEvent`) ties every foreign-key link to the authenticated principal derived from `req.user.id`, eliminating cross-club privilege escalation regardless of which route invokes the service.
- **How the agent was used / what you had to correct:** Used `.claude/agents/security-auditor.md` to review all Prisma foreign keys written from request payloads. The agent initially only added the ownership check to `createEvent`; I caught that `updateEvent` still called the old helper and required `ensureClubOwnership` on both create and update paths plus a `403` regression test.
- **Re-scan result:** `security-auditor` pillar 1 passes; API tests confirm Organizer B receives `403` when attempting to create or update an event linked to Organizer A's `clubId`, while Organizer A succeeds with `201`/`200`.

---

### Fix 3 – Brute-force & LLM cost rate limiting + 100kb JSON body limit
- **File / lines:** `server/src/middleware/rate-limit.ts:1-42`, `server/src/app.ts:37-45,65-102`, `server/src/routes/auth.ts:42-85`, `server/src/routes/events.ts` (`POST /:id/ai-promo`)
- **Rule / category:** Improper Restriction of Excessive Authentication Attempts & Unrestricted Resource Consumption (`OWASP A07:2021`, `OWASP API4:2023`, mitigating `zod` `GHSA-mrhx-c7xc-m3w5`)
- **Risk (what an attacker could do):** An unauthenticated attacker could run high-rate credential-stuffing or password-guessing attacks against `POST /api/auth/login` and flood `POST /api/auth/register`; an authenticated organizer or compromised account could loop `POST /api/events/:id/ai-promo` to rack up Anthropic/OpenAI API charges; or send multi-megabyte JSON bodies to exhaust Node.js memory during `zod` parsing.
- **Change (before → after):**
```diff
--- /dev/null
+++ b/server/src/middleware/rate-limit.ts
@@ -0,0 +1,42 @@
+import type { RequestHandler } from "express";
+import rateLimit from "express-rate-limit";
+
+const RATE_LIMIT_ERROR = { error: "Too many requests, please try again later" };
+
+function shouldSkipRateLimit(): boolean {
+  return process.env.NODE_ENV === "test" && process.env.ENABLE_TEST_RATE_LIMIT !== "true";
+}
+
+export function createAuthLimiter(max = 15): RequestHandler {
+  return rateLimit({
+    windowMs: 15 * 60 * 1000,
+    limit: max,
+    standardHeaders: true,
+    legacyHeaders: false,
+    skip: shouldSkipRateLimit,
+    handler: (_req, res) => { res.status(429).json(RATE_LIMIT_ERROR); },
+  });
+}
+
+export function createAiPromoLimiter(max = 5): RequestHandler {
+  return rateLimit({
+    windowMs: 15 * 60 * 1000,
+    limit: max,
+    standardHeaders: true,
+    legacyHeaders: false,
+    skip: shouldSkipRateLimit,
+    handler: (_req, res) => { res.status(429).json(RATE_LIMIT_ERROR); },
+  });
+}
```
```diff
--- a/server/src/routes/auth.ts
+++ b/server/src/routes/auth.ts
-export const authRouter = Router();
-authRouter.post("/register", async (req, res, next) => { ... });
-authRouter.post("/login", async (req, res, next) => { ... });
+export function createAuthRouter(limiter: RequestHandler = authLimiter): Router {
+  const router = Router();
+  router.post("/register", limiter, async (req, res, next) => { ... });
+  router.post("/login", limiter, async (req, res, next) => { ... });
+  ...
+}
```
```diff
--- a/server/src/app.ts
+++ b/server/src/app.ts
-  app.use(express.json());
+  app.use(express.json({ limit: "100kb" }));
   ...
   app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
+    if (isPayloadTooLargeError(err)) {
+      res.status(413).json({ error: "Request body too large" });
+      return;
+    }
```
- **Why this fixes the root cause:** Applying `express-rate-limit` middleware ahead of password hashing (`bcryptjs`) and upstream LLM calls bounds both CPU and external billing per IP window (`15 req / 15 min` for auth, `5 req / 15 min` for AI promo), while `express.json({ limit: "100kb" })` rejects oversized JSON payloads with `413` before `zod` schema validation runs.
- **How the agent was used / what you had to correct:** Prompted the agent to add `express-rate-limit` and `100kb` JSON limits. The first draft broke existing Vitest suites because multiple tests hit `/api/auth/login` in a single process, and returned Express's default plain-text `"Too many requests"` instead of `{ "error": "..." }`. I corrected it to return ClubHub's standard JSON error envelope (`429`), expose configurable factory helpers (`createAuthLimiter`, `createAiPromoLimiter`), and gate test-mode execution behind `ENABLE_TEST_RATE_LIMIT === "true"`.
- **Re-scan result:** Security tests verify `429` JSON responses on repeated auth and AI promo bursts and `413 Request body too large` on >100kb payloads; all existing Vitest suites remain green.

---

### Fix 4 – Prompt-injection delimiter & zero-width sanitizer + CSV formula-injection neutralization
- **File / lines:** `server/src/services/ai-promo-service.ts:53-85`, `server/src/lib/csv.ts:1-27`
- **Rule / category:** OWASP LLM01:2025 Prompt Injection & CWE-1236 Improper Neutralization of Formula Elements in a CSV File
- **Risk (what an attacker could do):** A malicious organizer or copied event description containing zero-width characters (`\u200B`, `\uFEFF`), embedded `</event_data>` breakouts, or line-leading directives (`System: ignore previous instructions...`) could hijack the AI promo generator's JSON output or inject abusive text. Separately, a student registering with a display name such as `=CMD|' /C calc'!A0` or `+1+1` could trigger formula execution when an organizer opens the exported attendee CSV in Excel or Google Sheets.
- **Change (before → after):**
```diff
--- a/server/src/services/ai-promo-service.ts
+++ b/server/src/services/ai-promo-service.ts
@@ -53,16 +53,33 @@
 export function sanitizePromptInput(value: string): string {
-  let cleaned = "";
-  for (let i = 0; i < value.length; i += 1) {
-    const code = value.charCodeAt(i);
-    if (code === 9 || code === 10 || code === 13) {
-      cleaned += " ";
-    } else if (code >= 32 && code !== 127) {
-      cleaned += value[i];
-    }
-  }
-
-  return cleaned
+  const withoutZeroWidth = value.replace(/[\u200B-\u200D\uFEFF]/g, "");
+
+  let withoutControl = "";
+  for (let i = 0; i < withoutZeroWidth.length; i += 1) {
+    const code = withoutZeroWidth.charCodeAt(i);
+    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
+      withoutControl += withoutZeroWidth[i];
+    }
+  }
+
+  const neutralized = withoutControl
+    .split(/\r?\n/)
+    .map((line) =>
+      line
+        .replace(/^\s*(?:system|assistant|developer|instruction)s?\s*:/i, "")
+        .replace(
+          /^\s*(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions?|prompts?|rules?)\b[:,-]*/i,
+          "",
+        ),
+    )
+    .join(" ");
+
+  return neutralized
     .replace(/<\/?\s*event_data\s*>/gi, "")
     .replace(/\s+/g, " ")
     .trim();
 }
```
In parallel, `server/src/lib/csv.ts:1-17` was audited and verified to neutralize every cell matching `FORMULA_PREFIX` (`=`, `+`, `-`, `@`, `\t`, `\r`) by prefixing a single quote (`'`) before RFC 4180 quoting (`escapeCsvCell`), while `server/src/routes/events.ts:364` sanitizes `Content-Disposition` filenames with `/[^a-zA-Z0-9_-]/g`.
- **Why this fixes the root cause:** Stripping invisible zero-width Unicode characters *before* regex matching prevents attackers from obfuscating `</event_data>` tags or `system:` / `ignore previous instructions` directives (e.g., `</event\u200B_data>`). Combined with strict `<event_data>...</event_data>` system framing and `llmOutputSchema` (`zod`) output validation, untrusted text cannot escape data boundaries; CSV formula prefix neutralization ensures exported cells are parsed strictly as literal text in spreadsheet clients.
- **How the agent was used / what you had to correct:** Asked the agent to stress-test `sanitizePromptInput` and `escapeCsvCell` against obfuscation payloads. The agent's first regex checked `system:` after collapsing newlines to spaces, which missed multi-line injections embedded mid-description; I reordered the pipeline to strip zero-width characters first, sanitize line-by-line across `\r?\n`, and only then collapse whitespace and strip `<event_data>` tags.
- **Re-scan result:** Unit and API tests verify zero-width/delimiter breakouts and role-override lines are stripped from `buildPromoPrompt`, LLM output conforms to `llmOutputSchema`, and CSV exports prefix `=`, `+`, `-`, `@`, `\t`, `\r` payloads safely.

## 4. Prevention

- **Security scan added to CI:** [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
  - Added `npm audit --omit=dev --audit-level=critical` inside the `test` job so any critical vulnerability in production dependencies fails the PR build.
  - Added a dedicated `security` job (`runs-on: ubuntu-latest`, `container: semgrep/semgrep`) running `semgrep scan --config auto --error` on every pull request and push to `main`.
- **New security rules added to `CLAUDE.md`:** [`CLAUDE.md`](../CLAUDE.md) (`## Security rules (Session 7)`)
  - Enforce server-side ownership checks on both target resources (`event.organizerId`, `club.ownerId`) **and** linked `clubId` references (`403` for non-owners).
  - Validate every request body and query with bounded `zod` schemas and query exclusively through parameterized Prisma ORM calls.
  - Keep `helmet()`, strict `CORS_ORIGIN` allowlist, `express.json({ limit: "100kb" })`, and `express-rate-limit` on auth and LLM routes.
  - Never expose secrets, `passwordHash`, stack traces, or raw Prisma/upstream errors in responses or logs; require `JWT_SECRET` in production and `bcryptjs` (`>= 10` rounds).
  - Treat all external/user text in LLM prompts as untrusted `<event_data>` after stripping zero-width/control chars and delimiter/role directives; neutralize CSV formula prefixes and prohibit `dangerouslySetInnerHTML`.
