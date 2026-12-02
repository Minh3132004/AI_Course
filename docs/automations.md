# ClubHub Agent Automations (Session 5)

> Team: **Nhom01** (FPT University SE) | Project: **ClubHub**
> Scope: Project-level Claude Code extensions committed to Git (`.claude/commands/`, `.claude/agents/`, `.mcp.json`) so every team member shares the exact same workflows and safety boundaries.

## Overview

During Sessions 3 and 4, we repeatedly gave Claude Code the same multi-step instructions: running lint/typecheck/tests and fixing broken source code without touching tests, auditing diffs against `docs/PRD.md` and `CLAUDE.md` before PRs, checking auth/IDOR/injection/secret hygiene, drafting PR descriptions matching `.github/pull_request_template.md`, and manually clicking through `http://localhost:5173` after UI changes.

In Session 5 we codified those recurring workflows into **five project-scoped automations** and used them while building and verifying **US-05 (AI Event Promo & Organizer Checklist Generator)**:

| # | Automation | Type | File | Primary Owner |
|---|------------|------|------|---------------|
| 1 | `/test-and-fix` | Slash command | `.claude/commands/test-and-fix.md` | Phan Trung Hiếu (QA/Test) |
| 2 | `/pr-ready` | Slash command | `.claude/commands/pr-ready.md` | Vũ Bình Minh (Tech Lead) |
| 3 | `code-reviewer` | Read-only subagent | `.claude/agents/code-reviewer.md` | Nguyễn Xuân Trường (Reviewer) |
| 4 | `security-auditor` | Read-only subagent | `.claude/agents/security-auditor.md` | Ngụy Như Phan Nguyên (Security/DevOps) |
| 5 | `playwright` | Project MCP server | `.mcp.json` | Lê Trần Nhật Huy (Product/Spec) |

---

## 1. `/test-and-fix` – Automated Lint, Typecheck & Test Repair Loop

### 1. Goal
Replaces the repetitive manual loop of running `npm run lint`, `npm run typecheck`, and `npm test`, pasting stack traces back into chat, reminding the agent not to edit failing tests, and re-running checks after every fix.

### 2. Design
- **Type:** Project slash command (`.claude/commands/test-and-fix.md`).
- **Inputs:** Optional `$ARGUMENTS` (a single test file or filter such as `server/tests/events.test.ts` or `client/tests/EventCard.test.tsx`).
- **Outputs:** One-line root-cause diagnosis per failure, targeted production code fixes, re-verification results, and a final Markdown summary table (`Check / Test | Root Cause | Fix Applied | Status`) plus modified file list.
- **Tools allowed:** Standard main-session tools (`Read`, `Edit`, `Write`, `Grep`, `Glob`, `Bash`) constrained by command instructions to modify only production files under `server/src/` and `client/src/` and capped at **3 fix iterations**.
- **Why this design:** A slash command runs inline inside the active development session where the agent already needs write access to fix source files, while encoding our Session 4 test-integrity rules once instead of repeating them in every prompt.

### 3. How to run it
From Claude Code in the repository root:
```text
/test-and-fix
```
Or targeted at a single failing suite before running the full suite:
```text
/test-and-fix server/tests/ai-promo.test.ts
```

### 4. Before vs. after
- **Time:** Manually running `lint` + `typecheck` + `test`, copying errors into chat, guarding against weak test edits, and re-running took **~8–12 minutes** per red-to-green debugging cycle across `server` and `client`. With `/test-and-fix`, the same cycle completes in **~1.5–2.5 minutes** (often in 1–2 automated iterations).
- **Quality:** Eliminated two recurring Session 4 failure modes: (1) agents silently loosening `expect(...)` assertions or adding `it.skip(...)` to make a suite green, and (2) forgetting to re-run `npm run lint` and `npm run typecheck` after fixing a Vitest failure.

### 5. Safety
- **What it is NOT allowed to do:**
  - Must never edit, skip, delete, or weaken assertions in `server/tests/`, `client/tests/`, or `e2e/`.
  - Must never silence errors with `any`, `@ts-ignore`, `@ts-expect-error`, or unjustified `eslint-disable`.
  - Must never loop indefinitely on an ambiguous failure.
- **How enforced:** Explicit prohibition in `.claude/commands/test-and-fix.md` ("Edit only production files under `server/src/` or `client/src/`"; stop and explain if a test contradicts `docs/PRD.md`), hard 3-iteration cap, and post-run verification via `git diff` / `code-reviewer` before commit.

---

## 2. `/pr-ready` – Branch Gate, Verification Pipeline & PR Description Generator

### 1. Goal
Replaces the error-prone pre-PR checklist—checking that work is not on `main`, inspecting `git diff main...HEAD` for leftover `console.log`s or secrets, running all four CI checks (`lint`, `typecheck`, `test`, `build`), verifying PRD acceptance criteria, and manually filling out `.github/pull_request_template.md`.

### 2. Design
- **Type:** Project slash command (`.claude/commands/pr-ready.md`).
- **Inputs:** Optional `$ARGUMENTS` user story ID (e.g., `US-05`).
- **Outputs:** Branch/diff audit report, exact pass/fail status for `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`, and a copy-paste-ready PR description following `.github/pull_request_template.md` verbatim.
- **Tools allowed:** Main-session read and verification tools (`Read`, `Grep`, `Glob`, `Bash` for read-only `git` inspection and `npm run` checks only).
- **Why this design:** Developers invoke it once right before opening a PR on GitHub. A slash command gives a deterministic step-by-step gate and ensures every PR description records the real verification results and automations used (required for Lab 05 grading).

### 3. How to run it
On any feature branch (e.g., `feat/us05-ai-promo`):
```text
/pr-ready US-05
```

### 4. Before vs. after
- **Time:** Manually running all 4 scripts, cross-checking every bullet of `docs/PRD.md`, auditing `git diff`, and writing a complete PR description took **~12–15 minutes** per PR. With `/pr-ready`, it takes **~2–3 minutes**.
- **Quality:** Stopped incomplete PR descriptions with unchecked or fabricated test boxes, caught leftover debug logs and missing `.env.example` keys (e.g., LLM API env vars for US-05) before pushing, and kept reviewer checklists cleanly unchecked for human sign-off.

### 5. Safety
- **What it is NOT allowed to do:**
  - Must not proceed if the active branch is `main` or detached `HEAD`.
  - Must never edit production/test files, read `.env` / `server/.env`, or execute `git add`, `git commit`, `git push`, `git reset`, or `gh pr create`.
  - Must never check off a verification checkbox in the PR draft unless the command actually passed in that run.
- **How enforced:** Explicit branch guard at Step 1 (fail-fast stop on `main`), explicit read-only and no-git-mutation safety rules in `.claude/commands/pr-ready.md`, and human-in-the-loop PR creation on GitHub.

---

## 3. `code-reviewer` – Read-Only Senior PR Reviewer Subagent

### 1. Goal
Replaces asking the same main coding session that just wrote a feature to "review its own code" (which suffers from confirmation bias and crowded context) and replaces repetitive manual first-pass reviews checking `CLAUDE.md` conventions and `docs/PRD.md` acceptance criteria.

### 2. Design
- **Type:** Custom subagent (`.claude/agents/code-reviewer.md`) running in an isolated context window.
- **Inputs:** Current branch diff (`git diff main...HEAD`), `docs/PRD.md`, `CLAUDE.md`, and full surrounding files as needed.
- **Outputs:** Severity-tagged findings (`[HIGH|MED|LOW] file:line – problem – suggested fix`), PRD acceptance criteria checklist, and a final `Ready for PR: yes/no` verdict.
- **Tools allowed:** `Read, Grep, Glob, Bash` (declared in YAML frontmatter). `Edit`, `Write`, and `NotebookEdit` are **omitted**.
- **Why this design:** A subagent gets a fresh, unbiased context window focused strictly on reviewing—never rationalizing earlier implementation shortcuts—and tool restriction physically prevents the reviewer from silently mutating code while auditing.

### 3. How to run it
Verify it is loaded with `/agents`, then invoke it from Claude Code on a feature branch:
```text
Use the code-reviewer subagent to review my current branch against docs/PRD.md (US-05) and CLAUDE.md.
```

### 4. Before vs. after
- **Time:** Manual first-pass line-by-line review of a multi-file feature PR (routes, services, Prisma schema, client API, React component, tests) took **~20–25 minutes** for the reviewer. Running `code-reviewer` takes **~1–2 minutes** to surface mechanical/spec issues, reducing total human review time to **~8–10 minutes** focused on architecture and subtle edge cases.
- **Quality:** Consistently caught `CLAUDE.md` drift before human review—such as direct `localStorage` access outside `client/src/api/http.ts`, missing `403`/`502` error-path tests, and Express `Response` types leaking into `server/src/services/`. On US-05 it flagged exact HTTP status and schema-validation mismatches before merge.

### 5. Safety
- **What it is NOT allowed to do:**
  - Cannot edit, create, or delete repository files.
  - Cannot run mutating shell/git commands (`git commit`, `git push`, `sed -i`, `npm install`) or read `.env` / `server/.env` / `*.db` files.
- **How enforced:** **Platform-level tool allowlist** in YAML frontmatter (`tools: Read, Grep, Glob, Bash`—no `Edit`/`Write` tools are exposed to the subagent) combined with explicit read-only `Bash` and secret-exclusion rules in the system prompt.

---

## 4. `security-auditor` – Strictly Read-Only Application Security Subagent

### 1. Goal
Replaces ad-hoc manual security spot-checks before merging authentication, authorization, CSV export, and LLM/AI features—specifically targeting the vulnerability classes most common in AI-generated Express + Prisma + React apps (IDOR, missing Zod bounds, weak JWT/bcrypt defaults, CSV formula injection, LLM prompt injection, and leaked secrets).

### 2. Design
- **Type:** Custom subagent (`.claude/agents/security-auditor.md`) with isolated context.
- **Inputs:** Specified target files or the full `server/src/`, `client/src/`, `.env.example`, and `.gitignore` tree.
- **Outputs:** Severity-tagged security findings (`[CRITICAL|HIGH|MED|LOW|INFO] file:line – pillar – risk – remediation`), a 5-pillar summary table (`PASS / WARN / FAIL`), and a `Security gate: PASS / FAIL` decision.
- **Tools allowed:** `Read, Grep, Glob` **only**. Both file-write tools (`Edit`, `Write`) and shell execution (`Bash`) are omitted.
- **Why this design:** Security review requires the narrowest possible blast radius. Removing `Bash` completely guarantees the auditor cannot execute arbitrary commands, exfiltrate environment variables, or touch the database—even if untrusted code or prompt-injection payloads appear inside a reviewed file.

### 3. How to run it
Verify it is loaded with `/agents`, then prompt Claude Code:
```text
Use the security-auditor subagent to audit server/src/routes/events.ts, server/src/services/, and the US-05 AI promo implementation for IDOR, Zod validation, JWT hygiene, CSV/prompt injection, and secrets.
```

### 4. Before vs. after
- **Time:** Manually auditing routes, services, middleware, CSV helpers, and AI prompts across the monorepo took **~25–30 minutes** per security pass. Running `security-auditor` completes a structured 5-pillar scan in **~1.5–2 minutes**, giving the Security Lead a targeted file:line checklist to verify in **~5–8 minutes**.
- **Quality:** Turned recurring Session 3/4/5 catches—client-supplied `organizerId`, unprojected `passwordHash` fields, missing `escapeCsvCell` formula neutralization (`=`, `+`, `-`, `@`), unframed user text concatenated into LLM system prompts, and `dangerouslySetInnerHTML` on AI output—into a repeatable security gate ahead of Session 7's full audit.

### 5. Safety
- **What it is NOT allowed to do:**
  - Cannot modify any file.
  - Cannot run any shell command, network call, or database query.
  - Must never open `.env`, `server/.env`, `*.pem`, `*.key`, or `*.db` files.
- **How enforced:** **Hard tool sandboxing** via frontmatter (`tools: Read, Grep, Glob`—zero write tools, zero `Bash` tool) plus explicit prompt restrictions forbidding secret-file reads.

---

## 5. Playwright MCP Server – Interactive Browser Verification

### 1. Goal
Replaces manually opening Chrome, signing in as Organizer/Member accounts, filling forms, triggering US-05 AI Promo & Checklist generation, inspecting console/network errors, and taking verification screenshots after every frontend change.

### 2. Design
- **Type:** Project-scoped MCP server configured in `.mcp.json` (`playwright` running `npx @playwright/mcp@latest`, the official Microsoft Playwright MCP server).
- **Inputs:** Natural-language browser walkthrough instructions targeting the local ClubHub dev server (`http://localhost:5173`, proxying `/api` to `http://localhost:3000`).
- **Outputs:** Live accessibility-tree snapshots, real browser interactions (clicks, form submissions, role switches), console/network error checks, and visual screenshots of final UI states.
- **Tools allowed:** Official `@playwright/mcp@latest` browser automation tools (navigate, snapshot, click, type, screenshot, console/network inspection) scoped to localhost verification during development.
- **Why this design:** Vitest + jsdom tests mock the network and do not verify real layout, CSS overflow on `375px` mobile viewports, Vite `/api` proxy routing, or live browser rendering. Connecting Playwright via MCP lets the agent directly verify real UI flows end-to-end and helps us derive accessible `getByRole`/`getByLabel` locators for permanent `e2e/` Playwright specs.

### 3. How to run it
1. Ensure `.mcp.json` is in the repository root (committed to Git for the whole team; equivalent to `claude mcp add --scope project playwright -- npx @playwright/mcp@latest`).
2. Restart Claude Code and run `/mcp` to confirm `playwright` is connected.
3. Start the local dev stack (`npm run dev`), then prompt Claude Code:
```text
Use the Playwright MCP tools to open http://localhost:5173, sign in as an organizer,
create a PUBLISHED event with a description of at least 20 characters, open the AI Promo & Checklist panel,
click Generate Promo & Checklist, verify the editable preview renders without console errors,
and take a screenshot of the final state.
```

### 4. Before vs. after
- **Time:** Manually walking through Organizer sign-in, event creation, AI Promo generation, reload persistence, and `375px` mobile viewport checks across browser DevTools took **~10–15 minutes** per UI iteration. Using Playwright MCP executes the full walkthrough with console/network checks and screenshot capture in **~2–3 minutes**.
- **Quality:** Caught real browser-only defects that jsdom unit tests missed—such as missing `aria-label`/accessible button names, disabled-state flicker while awaiting the AI Promo API response, and minor horizontal layout overflow on narrow mobile screens.

### 5. Safety
- **What it is NOT allowed to do:**
  - Must only target local development URLs (`http://localhost:5173` / `http://localhost:3000`) with disposable local test accounts—never production URLs, external third-party websites, or real student credentials.
  - Must never install or connect unverified third-party MCP servers; only official/instructor-approved packages (`@playwright/mcp@latest`) are allowed in `.mcp.json`.
  - Must not bypass authentication or store screenshots containing real secrets/tokens in Git.
- **How enforced:** `.mcp.json` is version-controlled and PR-reviewed (pinning only the official `@playwright/mcp@latest` package), local dev runs against isolated local PostgreSQL/SQLite test data, and Claude Code prompts for user approval before executing external browser tool calls.

---

## Least-Privilege Principle: Why We Limit Agent Tools (Exit Ticket)

Giving a coding agent unrestricted tools (file writes + unrestricted `Bash` + arbitrary MCP servers) increases the blast radius of both **mistakes** and **prompt injection**: for example, a reviewer agent with `Edit` access can silently rewrite code without a plan, or an auditor with `Bash` access reading an untrusted event description or third-party file containing prompt-injection text could be tricked into printing `.env` secrets or running destructive commands.

In ClubHub we limit that risk with three concrete controls:
1. **Least-privilege tool allowlists:** `security-auditor` has only `Read, Grep, Glob` (no `Bash`, no `Edit`/`Write`); `code-reviewer` omits `Edit`/`Write`; write access stays in the main session where humans approve plans.
2. **Bounded loops & explicit stop conditions:** `/test-and-fix` caps retries at 3 and forbids modifying test files; `/pr-ready` aborts on `main` and forbids git commits/pushes.
3. **Approved MCP sources only:** `.mcp.json` only registers the official `@playwright/mcp@latest` server and is scoped exclusively to `localhost` testing.
