# Postmortem – [FILL DURING S9 DRILL: Incident Title] (blameless)

- **Date / duration:** `[FILL DURING S9 DRILL: YYYY-MM-DD HH:MM – HH:MM ICT (__ minutes)]` · **Severity:** `[FILL DURING S9 DRILL: SEV1 / SEV2 / SEV3]`
- **Detected by:** `[FILL DURING S9 DRILL: health check / Render JSON logs / user report on mobile]`
- **Incident response team (Nhom01):**
  - **Incident Lead:** Phan Trung Hiếu (`DE180347`) / Ngụy Như Phan Nguyên (`DE180402`)
  - **Investigator(s):** Vũ Bình Minh (`DE180352`), Ngụy Như Phan Nguyên (`DE180402`)
  - **Communicator (5-min status updates):** Nguyễn Xuân Trường (`DE190310`)
  - **Scribe (timeline & postmortem):** Lê Trần Nhật Huy (`DE180335`)

> **Blameless principle:** Focus on systems, observability, configuration, and guardrails—never on individuals.

## Summary
`[FILL DURING S9 DRILL: Write 2–3 sentences covering what broke in ClubHub production, which users/endpoints were impacted (and for how long), and what mitigation/fix restored normal service.]`

## Timeline
| Time (ICT) | Event |
|------------|-------|
| `[FILL: HH:MM]` | Instructor deploys fault to ClubHub production environment |
| `[FILL: HH:MM]` | Team detects failure (`GET /health` non-200 or `5xx` spike in Render logs / mobile smoke check fails) |
| `[FILL: HH:MM]` | Incident Lead opens drill, assigns roles, Communicator posts initial status update in class channel |
| `[FILL: HH:MM]` | Investigators run `curl /health`, capture failing `requestId`, and filter Render JSON logs (`"level":50`) |
| `[FILL: HH:MM]` | Team compares recent deploys/env changes and runs sanitized log analysis with coding agent |
| `[FILL: HH:MM]` | Root cause hypothesis confirmed (`[FILL: brief cause]`) |
| `[FILL: HH:MM]` | Mitigation applied (`[FILL: Render rollback / env fix / Prisma resolve]`) |
| `[FILL: HH:MM]` | Service recovered: `GET /health` returns `200 {"status":"ok","db":"ok"}` and main user flow verified on mobile phone |

## Root cause
`[FILL DURING S9 DRILL: Explain what was actually wrong beneath the surface symptom (e.g., corrupted env var, broken migration, bad route/query change, CORS mismatch, or DB connectivity failure) and why pre-deploy checks did not prevent it.]`

## How we diagnosed it

### Pre-configured diagnostic commands (ClubHub S9 playbook)
1. **Check `/health` and golden signals (status code, latency, `requestId`):**
   ```bash
   # Liveness + PostgreSQL connectivity check
   curl -i https://clubhub-api-nhom01.onrender.com/health

   # Reproduce failing user-facing endpoint and capture X-Request-Id / JSON requestId
   curl -i https://clubhub-api-nhom01.onrender.com/api/events
   ```
2. **Query Render structured JSON logs (Render Dashboard → ClubHub API → Logs):**
   - Filter all error-level Pino entries:
     ```text
     "level":50
     ```
   - Filter 5xx HTTP responses:
     ```text
     "statusCode":500
     ```
   - Trace a single failing request end-to-end by the `requestId` returned to the client (`{ "error": "Internal error", "requestId": "<id>" }`):
     ```text
     "requestId":"<FILL_REQUEST_ID>"
     ```
3. **Inspect recent changes (code, deploys, env vars, DB migrations):**
   ```bash
   git log -n 5 --oneline
   npx --workspace=server prisma migrate status
   ```
   Also inspect Render **Events** (last deploy commit/timestamp) and **Environment** (variable presence—never copy secret values).
4. **Sanitized AI triage prompt (scrub `DATABASE_URL`, `JWT_SECRET`, `Authorization`, and API keys before pasting!):**
   ```text
   Here are the last 50 log lines from ClubHub production (secrets removed): <paste>.
   Here is our GET /health output: <paste>.
   Here is what changed recently (deploys/env/DB): <list>.
   List the 3 most likely root causes, ranked, with the evidence for each, and what I should check next to confirm.
   ```

### Live drill diagnostic findings
- **Logs & commands that isolated the fault:** `[FILL DURING S9 DRILL: paste sanitized key log line(s) including requestId, statusCode, and exact error message/code]`
- **What the agent got right:** `[FILL DURING S9 DRILL: which ranked hypothesis matched the evidence and which verification step confirmed it]`
- **What the agent got wrong (or needed human correction on):** `[FILL DURING S9 DRILL: any false lead, missed config detail, or over-broad fix suggested by the agent]`

## Fix

### Standard ClubHub mitigation / rollback commands
- **Render code rollback:** Render Dashboard → **ClubHub API** → **Events / Deploys** → **Rollback to this deploy** (or `git revert <bad-sha> && git push origin main`).
- **Vercel frontend rollback:** Vercel Dashboard → **ClubHub** → **Deployments** → previous `Ready` deploy → **Instant Rollback**.
- **Prisma migration recovery (if DB schema fault):**
  ```bash
  npx --workspace=server prisma migrate status
  npx --workspace=server prisma migrate resolve --rolled-back "<migration_folder_name>"
  npx --workspace=server prisma migrate deploy
  ```
  *(Never run `prisma migrate reset` on production; restore Neon/Supabase PITR branch if data is corrupted.)*

### Actual change that restored service
- **Mitigation / fix applied:** `[FILL DURING S9 DRILL: exact config change, rollback target, or PR/commit SHA]`
- **Verification of recovery:**
  - `curl -i https://clubhub-api-nhom01.onrender.com/health` → `[FILL DURING S9 DRILL: HTTP 200 {"status":"ok","db":"ok"}]`
  - Main flow checked on mobile (`Sign in -> Browse Events -> Register/Cancel`): `[FILL DURING S9 DRILL: PASS + timestamp]`

## Action items
| Action | Owner | Due |
|--------|-------|-----|
| `[FILL DURING S9 DRILL: Add automated regression test in server/tests/ or e2e/ covering this failure mode]` | Lê Trần Nhật Huy (`DE180335`) | Before Session 10 |
| `[FILL DURING S9 DRILL: Add startup/CI guard or alert rule to catch this fault before production]` | Phan Trung Hiếu (`DE180347`) | Before Session 10 |
| `[FILL DURING S9 DRILL: Update docs/runbook.md "Known issues / common alerts" with this symptom & first action]` | Ngụy Như Phan Nguyên (`DE180402`) | Before Session 10 |
| `[FILL DURING S9 DRILL: Review fix PR and confirm CLAUDE.md rules remain accurate]` | Vũ Bình Minh (`DE180352`) | Before Session 10 |
