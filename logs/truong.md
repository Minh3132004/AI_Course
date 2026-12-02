# AI Engineering Log – Nguyễn Xuân Trường (Nhom01)

> Role: Reviewer | Student ID: DE190310 | File: `logs/truong.md`
> Individual engineering log tracking how I directed, verified, and corrected the coding agent each session.

## Session 3

### 2026-12-02 – Session 3: PR review of Auth routes, Clubs API, and centralized frontend HTTP client
- **Goal:** Review the Session 3 backend (`auth`, `clubs`, updated `events`) and frontend (`http.ts`, `auth-api.ts`, `clubs-api.ts`) changes against `CLAUDE.md` conventions, catch duplicated or leaky patterns, and verify clean TypeScript compilation before merge.
- **Key prompt(s):**
  > "Review the Session 3 changes in `client/src/api/` and `server/src/routes/auth.ts` + `clubs.ts` against `CLAUDE.md`: refactor all frontend API modules (`events-api.ts`, `clubs-api.ts`, `auth-api.ts`) to use a single `client/src/api/http.ts` wrapper for token storage, `Authorization` headers, and `{ error }` parsing; normalize auth emails to lowercase; and ensure `GET /api/clubs` does not expose owner email addresses."
- **What the agent did:** Consolidated token read/write and `fetch` error handling into `client/src/api/http.ts`, updated `auth-api.ts`, `clubs-api.ts`, and `events-api.ts` to call `apiFetch` from `http.ts`, added `.trim().toLowerCase()` email normalization in `server/src/routes/auth.ts` and `auth-service.ts`, and trimmed the `GET /api/clubs` Prisma `select` to public club fields plus owner `id` and `name`.
- **What I checked:** Read every changed file line-by-line against `CLAUDE.md` (strict TypeScript with zero `any`, Zod validation in routes only, zero `req`/`res` references inside `server/src/services/`, consistent `{ "error": "..." }` error format, relative `/api/...` paths in client), grepped `client/src/` for stray `localStorage` calls outside `http.ts`, and ran `npm run typecheck` and `npm run build`.
- **What was wrong / what I changed:**
  1. Before my review, `events-api.ts` and `clubs-api.ts` each copied their own `localStorage.getItem(...)` and `parseError` helpers. Consolidating them into `client/src/api/http.ts` removed duplication and became a permanent workflow rule in `CLAUDE.md`.
  2. `POST /api/auth/register` previously stored mixed-case emails as-is, so `Minh@fpt.edu.vn` and `minh@fpt.edu.vn` could register as two different accounts. Normalizing email to lowercase before uniqueness check and persistence fixed the bug.
  3. `GET /api/clubs` included the club owner's full `User` object (exposing private email addresses on a public listing). I restricted the relation projection to `{ id, name }`.
- **What I learned:** Reviewing AI-generated code works best as a targeted checklist—duplication across modules, input normalization, and public API data minimization catch the highest-impact issues quickly.

---

## Final reflection (Session 10)
*(To be completed in Session 10, ~1 page covering the four course prompts:)*
1. How did your way of working with the agent change from Session 1 to Session 9?
2. One situation where the agent saved you a lot of time, and one where it cost you time.
3. Which parts of the product can you explain line by line? Which parts can't you, and why?
4. Your personal rules for using coding agents from now on (3–5 rules).
