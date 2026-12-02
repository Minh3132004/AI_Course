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

---

## Final reflection (Session 10)
*(To be completed in Session 10, ~1 page covering the four course prompts:)*
1. How did your way of working with the agent change from Session 1 to Session 9?
2. One situation where the agent saved you a lot of time, and one where it cost you time.
3. Which parts of the product can you explain line by line? Which parts can't you, and why?
4. Your personal rules for using coding agents from now on (3–5 rules).
