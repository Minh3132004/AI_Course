# AI Engineering Log – Phan Trung Hiếu (Nhom01)

> Role: QA / Test Lead | Student ID: DE180347 | File: `logs/hieu.md`
> Individual engineering log tracking how I directed, verified, and corrected the coding agent each session.

## Session 3

### 2026-12-02 – Session 3: Manual verification of Auth, 403 ownership guards, and capacity edge cases
- **Goal:** Verify all Session 3 authentication, authorization (`401`/`403`), club linking, and event registration capacity edge cases before merge, and prompt the agent to fix any failure paths uncovered during exploratory testing.
- **Key prompt(s):**
  > "Inspect `server/src/routes/events.ts`, `server/src/routes/clubs.ts`, and `server/src/services/events-service.ts`. Wrap event registration capacity checks in `prisma.$transaction` so two concurrent requests for the last seat cannot exceed `capacity`, and handle Prisma foreign-key (`P2003`) and unique (`P2002`) errors as clean HTTP `409` JSON responses instead of `500`."
- **What the agent did:** Refactored `registerForEvent` in `server/src/services/events-service.ts` to count active registrations and insert inside a Prisma transaction, mapped Prisma `P2002` (duplicate registration / duplicate email or club name) and `P2003` (deleting a club referenced by existing events) to structured `{ "error": "..." }` `409` responses, and added explicit `401` handling for malformed/expired Bearer tokens.
- **What I checked:** Executed a 14-case manual test checklist via `curl` and browser DevTools:
  - Unauthenticated `POST /api/events` and `POST /api/events/:id/register` -> `401`.
  - Organizer B sending `PUT` and `DELETE /api/events/:id` for Organizer A's event -> `403` with exact PRD message.
  - Member registering on a `capacity = 5` event up to `5/5`, then 6th registration -> `409` (never `6/5`), plus duplicate registration by the same student -> `409`, plus registration on a `CLOSED` event -> `409`.
  - Cancelling a registration decrements the seat count (`5/5 -> 4/5`) and allows another student to take the freed seat.
  - Checked `375px` mobile viewport on `/auth` and `/` for zero horizontal overflow, then ran `npm run typecheck` and `npm run build`.
- **What was wrong / what I changed:**
  1. Before my test pass, sending two rapid `POST /api/events/:id/register` requests on the final seat occasionally allowed an extra row because the count check and insert were separate queries; moving them into `prisma.$transaction` closed the race.
  2. Deleting a `Club` that still had linked `Event` rows crashed with an unhandled Prisma `P2003` (`500 Internal server error`) instead of returning a user-friendly `409`. I required a clean `409` response and documented these edge cases as the seed list for Session 4's Vitest + Supertest integration suite.
- **What I learned:** Agents almost always implement the happy path accurately on the first try, so QA value comes from probing boundary states—concurrency on the last seat, cross-user `403`s, and relational delete errors.

---

## Final reflection (Session 10)
*(To be completed in Session 10, ~1 page covering the four course prompts:)*
1. How did your way of working with the agent change from Session 1 to Session 9?
2. One situation where the agent saved you a lot of time, and one where it cost you time.
3. Which parts of the product can you explain line by line? Which parts can't you, and why?
4. Your personal rules for using coding agents from now on (3–5 rules).
