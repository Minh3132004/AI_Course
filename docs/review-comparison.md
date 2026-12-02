# Review Comparison Report – Nhom01 (Session 8)

> Mini research question: **How does AI code review compare with human code review on our real code?**

## 1. Setup
- **PR reviewed:** `[FILL DURING S8 LAB: <GitHub PR link> (from paired team <Team X>, ~100–400 LOC, story <US-XX>)]`
- **Human reviewers (Step 1 – before running AI):** Nguyễn Xuân Trường (`DE190310`), Vũ Bình Minh (`DE180352`), Lê Trần Nhật Huy (`DE180335`), Phan Trung Hiếu (`DE180347`), Ngụy Như Phan Nguyên (`DE180402`) — files split across reviewers; comments posted directly on GitHub PR with bracketed category tags.
  - **Human time spent:** `[FILL DURING S8 LAB: 20 min]`
- **AI reviewer (Step 2 – after human review finishes):** ClubHub's strictly read-only `.claude/agents/code-reviewer.md` subagent (`tools: Read, Grep, Glob, Bash` restricted to read-only `git diff main...HEAD`, auditing PRD acceptance criteria, `CLAUDE.md` conventions, error paths `400`/`401`/`403`/`404`/`409`/`502`, test quality, and security hygiene), invoked with the Lab 08 prompt:
  ```text
  Review the changes in this branch compared to main (git diff main...HEAD).
  Context: the story is <paste paired team's user story + acceptance criteria>.
  Give findings as: [category] file:line – problem – why it matters – suggested fix.
  Only report issues you are confident about.
  ```
  - **AI time spent:** `[FILL DURING S8 LAB: ~10 min (including checkout, run, and posting single "AI review" PR comment)]`

### Category legend
Every human and AI comment is tagged with one of the 8 course categories:
- `[correctness]` – logic bugs, edge cases, race conditions, PRD acceptance-criteria mismatches
- `[security]` – auth/IDOR gaps, input validation, injection, secret/PII exposure, unsafe headers/CORS
- `[performance]` – N+1 queries, unbounded loops/payloads, unnecessary re-renders
- `[readability/naming]` – unclear identifiers, dead code, duplicated logic violating project conventions
- `[tests]` – missing error-path tests, weak/tautological assertions, brittle selectors, state leakage
- `[API design]` – wrong HTTP status codes, inconsistent error envelopes, breaking DTO changes
- `[UX]` – missing loading/disabled/error states, broken `375px` layout, missing accessibility labels/focus
- `[docs]` – outdated README/runbook/PRD notes or undocumented env vars

## 2. Results
*(Evaluated by the PR author team in Step 3: Valid = Y/N, Severity = H/M/L.)*

| # | Comment summary | Category* | Found by (Human / AI / Both) | Valid? (Y/N) | Severity (H/M/L) |
|---|-----------------|-----------|------------------------------|--------------|------------------|
| 1 | `[FILL DURING S8 LAB: e.g., file:line – concrete issue summary]` | `[category]` | `[Human / AI / Both]` | `[Y/N]` | `[H/M/L]` |
| 2 | `[FILL DURING S8 LAB]` | `[category]` | `[Human / AI / Both]` | `[Y/N]` | `[H/M/L]` |
| 3 | `[FILL DURING S8 LAB]` | `[category]` | `[Human / AI / Both]` | `[Y/N]` | `[H/M/L]` |
| 4 | `[FILL DURING S8 LAB]` | `[category]` | `[Human / AI / Both]` | `[Y/N]` | `[H/M/L]` |
| 5 | `[FILL DURING S8 LAB]` | `[category]` | `[Human / AI / Both]` | `[Y/N]` | `[H/M/L]` |
| 6 | `[FILL DURING S8 LAB]` | `[category]` | `[Human / AI / Both]` | `[Y/N]` | `[H/M/L]` |
| 7 | `[FILL DURING S8 LAB]` | `[category]` | `[Human / AI / Both]` | `[Y/N]` | `[H/M/L]` |
| 8 | `[FILL DURING S8 LAB]` | `[category]` | `[Human / AI / Both]` | `[Y/N]` | `[H/M/L]` |

*Categories: correctness, security, performance, readability/naming, tests, API design, UX, docs.

## 3. Summary numbers
- **Human comments:** `__` (valid: `__`, precision: `__%`) · **AI comments:** `__` (valid: `__`, precision: `__%`) · **Overlap (Both):** `__`
- **High-severity valid bugs found:** Human `__` · AI `__` · Both `__`
- **Categories where humans were better:** `[FILL AFTER STEP 3: e.g., business-rule correctness, cross-entity security/IDOR, UX/PRD nuance]`
- **Categories where AI was better:** `[FILL AFTER STEP 3: e.g., mechanical validation gaps, missing null/error-path checks, repetitive convention checks]`

## 4. Examples
- **One comment AI made that humans missed (quote it):**
  > `[FILL DURING S8 LAB: paste exact quoted AI comment with [category] file:line and explain why it was valid]`
- **One comment humans made that AI missed:**
  > `[FILL DURING S8 LAB: paste exact quoted human comment with [category] file:line and explain what context AI lacked]`
- **One AI comment that was wrong (false positive):**
  > `[FILL DURING S8 LAB: paste exact quoted false-positive AI comment and explain why the author team marked Valid = N]`

## 5. Our heuristics for trusting AI review
*(Baseline heuristics grounded in Nhom01's verified Session 3–7 review catches; confirm or refine after plugging in Session 8 paired-PR numbers above.)*

1. **Use AI first for mechanical contract, schema, and missing-guard scans—then verify every cited `file:line`.**
   *ClubHub evidence (S5 & S7):* `.claude/agents/code-reviewer.md` immediately caught a missing Zod schema validation on parsed LLM JSON before persisting to `Event.aiPromoJson` and a missing `502` data-preservation assertion on the US-05 PR (`logs/truong.md`), while Semgrep/AI flagged missing `helmet()` and permissive `cors()` (`docs/security-report.md`).
2. **Never delegate cross-entity authorization (IDOR), PII projection, or exact PRD business rules to AI alone.**
   *ClubHub evidence (S3 & S7):* Human reviews caught every high-impact trust-boundary bug that AI drafts introduced or missed—client-spoofable `organizerId` in `createEventSchema` (`logs/minh.md`), `updateEvent` calling `ensureClubExists` instead of `ensureClubOwnership` (`docs/security-report.md`), `GET /api/auth/me` and `GET /api/clubs` leaking `passwordHash` and owner emails (`logs/minh.md`, `logs/truong.md`), and HTTP `400` returned instead of PRD-mandated `409` on full/closed events (`logs/huy.md`).
3. **Audit AI-written tests and security patches for happy-path bias and unintended runtime side effects.**
   *ClubHub evidence (S4 & S7):* AI's initial registration tests only asserted `201` without testing `409` overflow/duplicate paths or post-cancel DB counts (`logs/hieu.md`), and in Session 7 AI's first CORS callback threw `500` on disallowed origins, its first rate-limiter draft returned plain-text `429`s that broke Vitest suites, and it proposed a breaking `npm audit fix --force` (`docs/security-report.md`, `logs/nguyen.md`).
4. **Dismiss speculative AI refactoring/style nitpicks unless tied to a concrete defect or `CLAUDE.md` rule.**
   *ClubHub evidence (S5 & S6):* `code-reviewer` flagged a noisy `LOW` suggestion to abstract a 6-line prompt formatter (`logs/truong.md`), whereas concrete checklist items—like stripping hardcoded hex colors/mock arrays from generated UI (`logs/minh.md`) or adding a loading/disabled state and `<label>` on the AI Promo panel (`logs/huy.md`)—delivered real quality gains. Requiring `[category] file:line – problem – why it matters – suggested fix` filters noise quickly.

### Session 8 Exit Ticket – Individual personal rules
| Member | Personal rule for when to trust (or not trust) AI code review |
|--------|---------------------------------------------------------------|
| Lê Trần Nhật Huy (`DE180335`) | `[FILL IN CLASS]` |
| Vũ Bình Minh (`DE180352`) | `[FILL IN CLASS]` |
| Phan Trung Hiếu (`DE180347`) | `[FILL IN CLASS]` |
| Ngụy Như Phan Nguyên (`DE180402`) | `[FILL IN CLASS]` |
| Nguyễn Xuân Trường (`DE190310`) | `[FILL IN CLASS]` |
