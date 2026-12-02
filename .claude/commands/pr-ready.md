---
description: Pre-PR readiness check (branch guard, diff audit, PRD acceptance criteria, secret scan, lint/typecheck/test/build) and draft PR description matching .github/pull_request_template.md.
argument-hint: [optional user story ID, e.g. US-05]
---

Prepare the current feature branch for a Pull Request into `main` without modifying git history or opening the PR automatically.

## Steps

1. **Branch safety check:**
   - Run `git branch --show-current` and `git status --short`.
   - If the current branch is `main` or detached `HEAD`, **stop immediately** and tell the developer to move their work onto a feature branch (`feat/...` or `fix/...`) before preparing a PR.
2. **Inspect the branch diff:**
   - Run `git diff main...HEAD --stat` and `git diff main...HEAD`.
   - Flag any unrelated changes, debug leftovers (`console.log`, `debugger`, commented-out code), or tracked/staged sensitive files (`.env`, `server/.env`, `*.db`).
3. **Check `docs/PRD.md` acceptance criteria & `CLAUDE.md` rules:**
   - Read `docs/PRD.md` (focusing on `$ARGUMENTS` if provided, or the user stories touched by the diff) and `CLAUDE.md`.
   - Verify every acceptance criterion is satisfied: expected HTTP status codes (`201`, `400`, `401`, `403`, `404`, `409`, `502`), `{ "error": "..." }` error responses, Zod validation on routes, server-side ownership checks via `req.user.id`, centralized `client/src/api/http.ts` calls, and negative/error-path test coverage.
4. **Secret & security hygiene check:**
   - Scan the diff for hardcoded secrets, API keys (e.g., `sk-`, `AIza`, `ghp_`, JWT secrets), `passwordHash` exposure, stack traces in HTTP responses, or missing `.env.example` updates when new environment variables are introduced.
   - **Never** read or print `.env` or `server/.env`.
5. **Run all verification gates** from the repo root:
   - `npm run lint`
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
   - Record the exact pass/fail outcome for each command. If any check fails, list the failing output clearly and mark the branch **Not ready for PR**.
6. **Draft the PR description:**
   - Read `.github/pull_request_template.md`.
   - Produce a ready-to-paste PR description matching all headings in `.github/pull_request_template.md`:
     - `## What & why` (story ID, concise summary of changes)
     - `## How it was built` (agent used, plan mode, key prompt/plan summary, and any Session 5 automations used such as `/test-and-fix`, `code-reviewer`, `security-auditor`, or Playwright MCP)
     - `## How it was tested` (accurate checkbox state for `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and concrete manual/E2E verification steps)
     - `## Review checklist (reviewer)` (leave reviewer boxes unchecked for the human reviewer)
     - `## Notes / trade-offs / follow-ups`

## Safety rules
- Do **NOT** edit source files during `/pr-ready`.
- Do **NOT** run `git add`, `git commit`, `git push`, `git reset`, `git checkout`, or `gh pr create`.
- Never check off a test/build box unless the corresponding command actually passed in step 5.
