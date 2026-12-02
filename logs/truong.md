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

## Session 5

### 2026-12-02 – Session 5: Designing the read-only `code-reviewer` subagent and reviewing the US-05 AI Promo PR
- **Goal:** Codify our Session 3–4 PR review checklist into a reusable, strictly read-only Claude Code subagent (`.claude/agents/code-reviewer.md`) paired with `/pr-ready`, document its design and safety boundaries in `docs/automations.md`, and run it alongside a manual line-by-line review of the US-05 AI Promo & Organizer Checklist PR.
- **Key prompt(s):**
  > "Create `.claude/agents/code-reviewer.md` with YAML frontmatter `name: code-reviewer` and `tools: Read, Grep, Glob, Bash` (explicitly excluding `Edit` and `Write`). It must inspect `git diff main...HEAD` against `docs/PRD.md` acceptance criteria, `CLAUDE.md` conventions, error paths (`400`/`401`/`403`/`404`/`409`/`502`), test rigor, and security hygiene, output `[HIGH|MED|LOW] file:line – problem – suggested fix`, and end with `Ready for PR: yes/no`."
  > "Use the `code-reviewer` subagent to review the US-05 AI Promo branch against `docs/PRD.md` and `CLAUDE.md`."
- **What the agent did:** Built `.claude/agents/code-reviewer.md` with read-only tool restrictions and structured severity output, verified `/agents` loaded the subagent, and ran an isolated review pass on the US-05 branch diff covering the AI promo route, service, Zod schemas, client API wrapper, UI preview panel, and Vitest tests.
- **What I checked:** Audited the subagent's frontmatter (`tools: Read, Grep, Glob, Bash`) and prompt constraints to confirm it could not edit files or read `.env` files, then compared every finding produced by `code-reviewer` against my own manual line-by-line review of the US-05 diff, and verified `docs/automations.md` captured all 5 required write-up sections (Goal, Design, How to run it, Before vs. after, Safety).
- **What was wrong / what I changed:**
  1. My initial draft of `code-reviewer.md` omitted an explicit restriction on `Bash` commands and `.env` reads; even without `Edit`/`Write`, unrestricted `Bash` could still mutate files via shell redirection or print `.env`. I tightened the subagent instructions to allow read-only `git` commands only and forbid reading `.env`, `server/.env`, or `*.db` files (and kept `Bash` out of `security-auditor.md` completely).
  2. During the US-05 PR review, `code-reviewer` caught two genuine `HIGH` issues immediately—a missing Zod schema validation step on the parsed LLM JSON before writing to `Event.aiPromoJson`, and an initial test suite that skipped asserting the `502` upstream-failure path preserves existing saved promo data. However, it also raised one noisy `LOW` nitpick suggesting a helper abstraction for a 6-line prompt formatter; I dismissed the over-engineering nitpick and focused the PR feedback on the blocking `HIGH` items.
- **What I learned:** Running a read-only reviewer subagent in a fresh context window eliminates the self-review blind spot of the coding session and cuts mechanical review time in half, but a human reviewer still needs to triage severity and reject unnecessary refactoring suggestions.

---

## Final reflection (Session 10)

1. **Workflow change (S1–S9):** In Session 3 I reviewed every AI-generated PR manually line by line. By Session 5 I codified our checklist into a fresh-context, read-only `code-reviewer` subagent, and Session 8's cross-team review study showed where AI excels (missing validation, duplicated helpers) versus where humans are essential (business logic, rejecting nitpicks). Rotating from Reviewer (S1–5) to Product/Spec Owner (S6–10) tied quality directly to Demo Day value.
2. **Saved vs. cost time:** `code-reviewer` cut mechanical review time by ~10–15 minutes per PR—catching missing Zod validation on LLM JSON and an untested `502` preservation path on US-05. The agent cost time when my first `code-reviewer.md` draft lacked `.env`/`Bash` restrictions and when its first Session 8 bug-hunt hypothesis blamed the UI instead of backend state.
3. **Explain line by line vs. not:** I can explain `client/src/api/http.ts`, email lowercase normalization, public club projections, `.claude/agents/code-reviewer.md`, `docs/review-comparison.md`, and `docs/final-report.md` line by line. I cannot explain `docker-compose.yml` healthchecks, `playwright.config.ts` CI retries, or `express-rate-limit` internals from memory because Minh, Hiếu, and Nguyên owned those files.
4. **Personal rules:**
   - Review diffs in a fresh, read-only context—never trust self-review from the coding session.
   - Enforce `HIGH` correctness/security findings and ignore noisy AI style nitpicks.
   - Centralize shared helpers (`http.ts`) early before duplicated agent code spreads.
   - Confirm your own root-cause hypothesis before letting the agent edit code.
