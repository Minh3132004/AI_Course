# AI Engineering Log – Lê Trần Nhật Huy (Nhom01)

> Role: Product / Spec Owner | Student ID: DE180335 | File: `logs/huy.md`
> Individual engineering log tracking how I directed, verified, and corrected the coding agent each session.

## Session 3

### 2026-12-02 – Session 3: Aligning US-03 (Auth & Ownership) and US-04 (Registration & Capacity) with `docs/PRD.md`
- **Goal:** Translate US-03 and US-04 acceptance criteria from `docs/PRD.md` into the frontend auth flow (`/auth` Sign Up / Sign In), club-linked event creation, student Register/Cancel seat actions, and strict error/status alignment across client and server.
- **Key prompt(s):**
  > "Check US-03 and US-04 in `docs/PRD.md`. Update the frontend (`AuthPage.tsx`, `EventCard.tsx`, `EventForm.tsx`, `EventsPage.tsx`) so Guests only see public browsing, signed-in Members can Register or Cancel on `PUBLISHED` events with live `registeredCount/capacity` display, and only the event's Organizer sees Edit/Delete controls. Ensure 403 and 409 error messages match the PRD acceptance criteria."
- **What the agent did:** Built `client/src/pages/AuthPage.tsx` with Sign Up / Sign In tabs and inline validation (`password >= 8` chars, role selector `MEMBER | ORGANIZER` per PRD Section 9), updated `EventCard.tsx` to display seat counts (`registeredCount / capacity`) and Register/Cancel buttons, and connected `EventsPage.tsx` to the authenticated session state.
- **What I checked:** Walked through every Given/When/Then bullet in `docs/PRD.md` US-01 through US-04 in the browser (Guest, Member, Organizer A, Organizer B accounts), verified inline validation errors on invalid Sign Up inputs, checked network tab responses for `201`, `400`, `401`, `403`, and `409`, and ran `npm run typecheck` and `npm run build`.
- **What was wrong / what I changed:**
  1. The agent initially rendered Edit and Delete buttons for every logged-in `ORGANIZER` even when the event belonged to another organizer, only failing after clicking Save. I changed `EventCard.tsx` to gate Edit/Delete on `currentUser?.id === event.organizerId` while keeping server-side `403` enforcement intact.
  2. When a student tried to register for a `CLOSED` or full (`50/50`) event, the backend returned HTTP `400` instead of the PRD-specified `409`, and the ownership denial message was `"Forbidden"` instead of `"Only the event organizer can modify this event"`. I updated both server responses and verified the UI surfaces those exact messages cleanly without breaking layout.
  3. Kept scope tight: rejected the agent's unsolicited suggestion to add a "Forgot Password" email flow because it is outside v1 PRD scope.
- **What I learned:** Referencing exact user-story IDs and HTTP status codes from `docs/PRD.md` in prompts prevents most spec drift, but checking every Given/When/Then path manually is still essential to catch subtle UI/API mismatches.

## Session 5

### 2026-12-02 – Session 5: US-05 AI Promo & Organizer Checklist acceptance criteria and Playwright MCP verification
- **Goal:** Translate US-05 (*AI Event Promo & Organizer Checklist Generator*) in `docs/PRD.md` into testable client/server acceptance criteria, connect the project-scoped Playwright MCP server (`.mcp.json`), and interactively verify the end-to-end organizer flow in a real browser.
- **Key prompt(s):**
  > "Check US-05 in `docs/PRD.md`. Ensure the AI Promo & Checklist endpoint enforces organizer ownership (`403`), requires `description.length >= 20` (`400`), saves structured promo post + checklist JSON to `Event.aiPromoJson`, supports editable preview persistence, and returns HTTP `502` with `{ \"error\": \"AI assistant is temporarily unavailable\" }` without altering existing event data when the LLM fails or times out."
  > "Using the Playwright MCP tools from `.mcp.json`, open `http://localhost:5173`, sign in as an organizer, create a published event with a `>= 20`-character description, click Generate Promo & Checklist, verify the editable preview updates and persists after reload, check mobile `375px` layout, and take a screenshot."
- **What the agent did:** Configured `.mcp.json` with the official `@playwright/mcp@latest` server, verified the US-05 API contract and editable promo/checklist UI against `docs/PRD.md`, and drove a live Chromium session via Playwright MCP against `http://localhost:5173` to walk through organizer login, event creation, AI Promo generation, inline editing, reload persistence, and error-banner rendering on simulated `502` upstream failures.
- **What I checked:** Confirmed `/mcp` listed `playwright` as connected, inspected Playwright MCP's accessibility snapshots and console/network logs during the live walkthrough, tested both a short (`< 20` chars) description (`400` inline validation) and a valid (`>= 20` chars) description, verified reload persistence of edited promo text and checklist items, and verified the `375px` mobile viewport had no horizontal overflow.
- **What was wrong / what I changed:**
  1. In the first UI draft tested via Playwright MCP, clicking "Generate Promo & Checklist" did not disable the button while the request was in flight, allowing double-clicks to fire duplicate LLM calls, and the edit textarea lacked an accessible `<label>` (`getByLabel` failed in the accessibility snapshot). I required a loading/disabled state and proper label bindings so both keyboard users and Playwright E2E specs can interact with the panel cleanly.
  2. When testing the upstream LLM failure path, the initial UI cleared previously saved promo text on a `502` error instead of preserving existing event data as required by US-05. I updated the state handler so a `502` displays `"AI assistant is temporarily unavailable"` while keeping the existing saved promo/checklist intact.
  3. Documented the Playwright MCP setup, before/after timing, and `localhost`-only safety rules in `docs/automations.md`.
- **What I learned:** Connecting Playwright MCP turns acceptance testing from manual click-throughs into an interactive browser loop where accessibility tree issues and real loading/error state bugs show up immediately—things unit tests in jsdom rarely catch.

---

## Final reflection (Session 10)

1. **Workflow change (S1–S9):** Early prose prompts caused spec drift. Once we wrote Given/When/Then criteria in `docs/PRD.md`, I cited exact user story IDs (US-01..US-05) and HTTP codes (`400`, `403`, `409`, `502`) in every prompt. Rotating from Product/Spec Owner (S1–5) to QA/Test Lead (S6–10) shifted my focus to live browser checks via Playwright MCP.
2. **Saved vs. cost time:** `.mcp.json` (`@playwright/mcp@latest`) saved huge time—driving live Chromium flows, accessibility snapshots, and `375px` checks in minutes. The agent cost rework in Sessions 3 and 5 by returning `400` instead of `409` on full events, showing Edit/Delete to non-owners, and wiping saved AI promos on a `502` error.
3. **Explain line by line vs. not:** I can explain `docs/PRD.md`, `EventsPage.tsx`, `EventCard.tsx`, `AuthPage`/`AuthModal`, US-05 AI Promo error-preservation state, and `.mcp.json` flows line by line. I cannot explain `express-rate-limit` factory wiring or Prisma migration SQL line by line because Nguyên and Minh owned those layers.
4. **Personal rules:**
   - Anchor prompts to Given/When/Then criteria and exact HTTP status codes.
   - Reject out-of-scope additions (e.g., unsolicited "Forgot Password" flows).
   - Verify loading, double-click, and failure (`403`/`409`/`502`) states in a real browser.
   - Treat accessibility labels and `375px` responsiveness as core acceptance criteria.
