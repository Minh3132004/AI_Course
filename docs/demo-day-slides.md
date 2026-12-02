# ClubHub – Session 10 Demo Day Slides & Run-Sheet (Nhom01)

> **Export target:** `docs/demo-day.pdf` (8 slides max per Lab 09/10)
> **Presentation format:** 7-minute live demo & pitch + 5-minute panel Q&A (every member answers >= 1 individual question)
> **Pre-demo reminder:** Open the public Vercel + Render URLs **10 minutes before our slot** to wake free-tier instances, and verify `GET /health` returns `200 { "status": "ok", "db": "ok" }`.

---

## Slide Deck Script (8 Slides)

### Slide 1 – Problem & Users
**Title:** ClubHub: One Portal for FPT University Club Events
- **Users:** Campus club organizers (F-Code, JS Club, DSC, F-Media) & student attendees.
- **Pain today:** Announcements on Facebook, sign-ups in Google Forms, capacity tracked manually in Sheets, and paper check-ins at the door.
- **Consequences:** Room overbooking, duplicate registrations, hours wasted writing promo posts & attendance spreadsheets, and students missing open seats.
- **Visual:** 4-tool fragmented workflow diagram -> single **ClubHub** hub.

### Slide 2 – Solution
**Title:** Centralized Events, Real-Time Seats & AI Promo Assistant
- **One-sentence value proposition:** ClubHub lets student clubs publish events, enforce real-time seat capacities, check in attendees with CSV reporting, and generate AI event promos & prep checklists in one responsive app.
- **Delivered scope (`docs/PRD.md`):** All 5 Must stories (Event CRUD, Filtering, JWT Auth & Ownership, Atomic Registration, AI Promo/Checklist) + Should (Club Directory) + Could (Check-in, Stats & CSV Export).
- **Visual:** Clean screenshot of the live ClubHub Events Dashboard (`DashboardHero`, filter bar, event cards with seat progress bars, `375px` mobile inset).

### Slide 3 – Live Demo (Public URL)
**Title:** Live Demo – End-to-End Campus Event Flow
- *(Switch directly to browser at the public Vercel URL — never `localhost`)*
- **Act 1 (Organizer):** Sign in as seeded Organizer -> create a published club event -> click **Generate Promo & Checklist** -> edit & persist saved promo draft.
- **Act 2 (Student):** Sign in as Student -> filter by club/category -> click **Register** (seat counter increments atomically) -> view **My Tickets** -> cancel seat.
- **Act 3 (Organizer Ops):** Open **Attendees** -> toggle door check-in -> show live fill-rate stats -> export CSV & verify `GET /health`.

### Slide 4 – Architecture
**Title:** Clean Layered Architecture & Cloud Topology
- **Diagram:** `Browser (Desktop/375px)` -> `React 19 + Vite + TypeScript (Vercel)` -> `Express + Prisma + Pino + Helmet/Rate-Limit (Render)` -> `PostgreSQL 16 (Neon/Supabase)` + `Anthropic/OpenAI API (local-template fallback)`.
- **Key decisions:**
  - Thin Express routes (`zod` validation) + pure service layer (zero `req`/`res` coupling).
  - Atomic `prisma.$transaction` seat-capacity reservation (`409` on full/closed/duplicate).
  - Centralized client auth wrapper (`client/src/api/http.ts`) and token-driven CSS (`client/src/styles/tokens.css`).

### Slide 5 – How We Worked with Coding Agents
**Title:** AI-Native Engineering Workflow
- **Context & discipline:** `<150`-line `CLAUDE.md` updated every session, Plan Mode before multi-file edits, and red -> green test-first development.
- **5 project automations (`docs/automations.md`):** `/test-and-fix` (3-iteration cap, never edits tests), `/pr-ready`, read-only `code-reviewer` subagent, strictly read-only `security-auditor` (no `Bash`), and Playwright MCP (`.mcp.json`).
- **One thing that went wrong & how we caught it:** Agent generated `createEvent` accepting client-supplied `organizerId` and only checked `ensureClubExists` (allowing cross-club IDOR); our `security-auditor` + manual threat modeling caught both and locked ownership to `req.user.id` with `403` regression tests.

### Slide 6 – Quality: Tests, CI, Security & Ops
**Title:** Production-Grade Verification & Hardening
- **Testing & CI:** 45+ server API/unit tests + 15 client RTL tests + Playwright E2E running on every PR in GitHub Actions against **PostgreSQL 16**.
- **Security (`docs/security-report.md`):** Semgrep SAST + `npm audit --omit=dev --audit-level=critical` (**0 critical** prod issues) + **4 real fixes** (Helmet & CORS allowlist, cross-club `clubId` IDOR, Auth/LLM rate limits & `100kb` cap, prompt-injection & CSV formula sanitization).
- **Operations (`docs/runbook.md`, `docs/postmortem-drill.md`):** `GET /health` DB probe, `pino` structured JSON logs (`requestId`), and Session 9 incident drill lesson: mitigate fast from `/health` + `"level":50` logs and redact secrets before AI triage.

### Slide 7 – Team & Rotated Roles (Nhom01)
**Title:** Five Engineers, Rotated Ownership Across S1–S10
| Member | S1–5 -> S6–10 Roles | Key Ownership |
|--------|---------------------|---------------|
| **Vũ Bình Minh** (`DE180352`) | Tech Lead -> Reviewer | Prisma/PostgreSQL, Auth/Clubs API, CI/ESLint, `tokens.css` & UI integration |
| **Lê Trần Nhật Huy** (`DE180335`) | Product/Spec -> QA/Test | PRD (US-01..08), Auth/Event UI spec alignment, Playwright MCP & QA |
| **Phan Trung Hiếu** (`DE180347`) | QA/Test -> Security & DevOps | Test stack, test-first `/stats`, `/test-and-fix`, Render/Vercel deploy, `/health` & Runbook |
| **Ngụy Như Phan Nguyên** (`DE180402`) | Security & DevOps -> Tech Lead | Docker/JWT hygiene, `security-auditor`, 4 S7 security fixes, Semgrep CI & `db:seed` |
| **Nguyễn Xuân Trường** (`DE190310`) | Reviewer -> Product/Spec | `http.ts` refactor, `code-reviewer` subagent, S8 review comparison/bug hunt, Final Report |

### Slide 8 – Lessons Learned & Next Steps (EXE101)
**Title:** What's Next for ClubHub
- **Key lesson:** Agents accelerate scaffolding, tests, and mechanical review, but humans own architecture boundaries, negative-path assertions, and security threat models.
- **Next technical milestones:** QR ticket check-in via mobile camera, automatic seat waitlist promotion, club organizer invite codes, and Zod v4 / Prisma v7 upgrades.
- **EXE101 startup potential:** Multi-campus FPT Student Affairs portal with club participation compliance exports, budget/sponsor tracking, and VietQR/VNPay ticketing for external workshops.

---

## 7-Minute Speaker Run-Sheet (All 5 Members)

| Time | Duration | Slide(s) | Speaker | Talking Points & Handover |
|------|----------|----------|---------|---------------------------|
| `0:00 – 1:00` | 60s | Slides 1–2 | **Nguyễn Xuân Trường** (Product/Spec S6–10) | Open with FPT campus club pain (4 fragmented tools), state ClubHub's value proposition, highlight all 5 Must + Should/Could stories delivered. Hand over to Huy for the live browser demo. |
| `1:00 – 3:15` | 135s | Slide 3 (Live URL) | **Lê Trần Nhật Huy** (Demo Driver & QA S6–10) | Drive live public Vercel URL: Organizer creates event & generates/edits AI Promo & Checklist -> Student filters, registers (live seat progress bar), checks My Tickets & cancels -> Organizer checks in attendee & exports CSV. |
| `3:15 – 4:30` | 75s | Slides 4–5 | **Vũ Bình Minh** (Tech Lead S1–5 / Reviewer S6–10) | Walk through the React/Express/Prisma/PostgreSQL/LLM architecture, atomic `$transaction` seat checks, `CLAUDE.md`, Plan Mode, `/pr-ready`, read-only subagents, and Playwright MCP. |
| `4:30 – 5:30` | 60s | Slide 6 (Tests & Security) | **Ngụy Như Phan Nguyên** (Security S1–5 / Tech Lead S6–10) | Summarize 45+ server + 15 client + Playwright E2E tests in Postgres 16 CI, Semgrep + `npm audit`, and the 4 real security fixes (highlighting the cross-club `clubId` IDOR catch). |
| `5:30 – 6:30` | 60s | Slide 6 (Ops) & Slide 7 | **Phan Trung Hiếu** (QA S1–5 / DevOps S6–10) | Cover Render/Vercel production ops (`GET /health`, `pino` JSON logs, runbook, Session 9 incident drill takeaway) and highlight the team's S1–5 -> S6–10 role rotation. |
| `6:30 – 7:00` | 30s | Slide 8 | **Nguyễn Xuân Trường** | Close with top engineering lesson, post-course roadmap (QR check-in, waitlists), and EXE101 multi-campus startup vision; invite panel Q&A. |

### 5-Minute Individual Q&A Readiness
- **Minh:** `server/prisma/schema.prisma`, `server/src/middleware/auth.ts`, `client/src/styles/tokens.css`, `.github/workflows/ci.yml`.
- **Huy:** `docs/PRD.md`, `client/src/pages/EventsPage.tsx`, `client/src/components/AiPromoModal.tsx`, `.mcp.json`.
- **Hiếu:** `server/src/services/registrations-service.ts` (`$transaction`), `server/tests/event-stats.test.ts`, `GET /health`, `pino` logger, `docs/runbook.md`, `docs/postmortem-drill.md`.
- **Nguyên:** `server/src/app.ts` (`helmet`/CORS), `server/src/middleware/rate-limit.ts`, `ensureClubOwnership` in `events-service.ts`, `sanitizePromptInput`, `server/src/lib/csv.ts`, `docs/security-report.md`.
- **Trường:** `client/src/api/http.ts`, `.claude/agents/code-reviewer.md`, `docs/review-comparison.md`, `docs/bug-hunt.md`.

---

## 2-Minute Backup Video Checklist

Record `clubhub-demo-backup.mp4` (`1080p`, 60fps or 30fps, clean browser tab, no personal credentials visible) the evening before Demo Day and keep it downloaded locally on the presenting laptop:

- [ ] **0:00 – 0:15:** Show public production URL in browser address bar + `GET /health` returning `200 { "status": "ok", "db": "ok" }`.
- [ ] **0:15 – 0:45:** Sign in as seeded Organizer -> create a new `PUBLISHED` event -> open **AI Promo & Checklist** -> generate, edit one checklist item, save, and reload page to prove persistence.
- [ ] **0:45 – 1:15:** Sign in as seeded Student -> filter events by club/category -> register for the event (seat count increments) -> open **My Tickets** -> cancel registration (seat count decrements).
- [ ] **1:15 – 1:40:** Switch back to Organizer -> open **Attendees** modal -> toggle check-in (`REGISTERED -> CHECKED_IN`) -> show fill-rate stats -> trigger CSV export download.
- [ ] **1:40 – 2:00:** Toggle DevTools `375px` mobile viewport to verify zero horizontal overflow + briefly flash green GitHub Actions CI (`test` + `security` jobs).
- [ ] **Sanity checks:** Realistic seeded FPT club data only (no real student emails/phones), readable 125% browser zoom, audio muted (speaker narrates live if triggered), verified playback offline in VLC/browser.
