---
description: Run lint, typecheck, and Vitest test suites; diagnose root causes; fix production code without weakening tests; repeat up to 3 times.
argument-hint: [optional test file or filter pattern]
---

Run ClubHub's verification pipeline and fix any failures in **production source code only**.

## Steps

1. **Run baseline checks** from the repo root:
   - `npm run lint`
   - `npm run typecheck`
   - If `$ARGUMENTS` is provided, run the targeted test first (e.g., `npx --workspace=server vitest run $ARGUMENTS` or `npx --workspace=client vitest run $ARGUMENTS`), then run the full suite `npm test`. Otherwise run `npm test` directly.
2. **Fast exit on green:** If `npm run lint`, `npm run typecheck`, and `npm test` all pass on the first run, reply with a concise summary of pass counts and stop.
3. **Diagnose failures:** For every lint error, TypeScript error, or failing test, summarize the root cause in one line:
   - `<check or test name> -> <root cause in production code>`
4. **Fix production code only:**
   - Edit only production files under `server/src/` or `client/src/` (or Prisma schema/config if explicitly required by a type mismatch).
   - **NEVER** edit, delete, skip (`it.skip`, `test.skip`), or weaken assertions in `server/tests/`, `client/tests/`, or `e2e/`.
   - **NEVER** suppress lint or type errors with `any`, `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` unless strictly justified by a documented library typing bug.
   - Preserve all `CLAUDE.md` rules: Zod validation in routes, no Express `req`/`res` in `server/src/services/`, server-side `req.user.id` ownership checks, explicit Prisma `select` projections, and centralized auth in `client/src/api/http.ts`.
   - If you believe a test contradicts `docs/PRD.md` or has a genuine test-harness bug, **stop immediately**, do not edit the test, and explain the discrepancy for the developer to decide.
5. **Re-verify (max 3 iterations):**
   - After applying fixes, re-run `npm run lint`, `npm run typecheck`, and `npm test`.
   - Repeat steps 3–5 at most **3 times**. If failures remain after 3 attempts, stop and escalate with full diagnostic context instead of guessing.
6. **Final report:** Output a concise summary containing:
   - A Markdown table: `Check / Test | Root Cause | Fix Applied | Status`
   - Exact list of files modified
   - Any unresolved failures or suspected test issues that require human review
