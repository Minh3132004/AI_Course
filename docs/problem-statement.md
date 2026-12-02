# Problem Statement – Nhom01

> One page maximum. Due end of Session 1 (M0). Commit as `docs/problem-statement.md`.

## Team
| Name | Student ID | Starting role |
|------|-----------|---------------|
| Lê Trần Nhật Huy | DE180335 | Product/Spec owner |
| Vũ Bình Minh | DE180352 | Tech lead |
| Phan Trung Hiếu | DE180347 | QA/Test lead |
| Ngụy Như Phan Nguyên | DE180402 | Security & DevOps lead |
| Nguyễn Xuân Trường | DE190310 | Reviewer (5th member) |

## 1. Who is the user?
Student club organizers (presidents, event leads, core members) and student attendees across university clubs at FPT University (e.g. F-Code, JS Club, DSC, F-Media, music and sports clubs) who run workshops, talkshows, competitions, and recruitment events every semester.

## 2. What is their pain?
Today, clubs manage events across fragmented tools: announcements on Facebook fanpages, sign-ups in Google Forms, capacity tracking in Google Sheets, and manual check-ins at the door. Organizers frequently overshoot room capacity, waste hours copying attendee lists and drafting recap/promo posts, and students miss events because there is no single campus calendar showing available seats and event status in real time.

## 3. Proposed solution
**ClubHub** is a full-stack web application (React + TypeScript + Node.js/Express + Prisma/PostgreSQL) that centralizes student club events in one portal. Club organizers can create, publish, edit, and manage events with seat capacities and attendee registrations (with organizer-only edit/delete and check-in permissions), while students browse upcoming events by club or category and register in one click. An LLM-powered **Event Promo & Ops Assistant** turns an event's details into a ready-to-publish social announcement and organizer preparation checklist.

## 4. Why now / why us?
All five team members are FPT students who actively join or help run campus club workshops and tech talks, giving us direct access to real club leads for requirements and usability testing. The scope fits 9 weeks cleanly (core entities: `Club`, `Event`, `EventRegistration`, `User`; role-based organizer permissions; 1 LLM assistant feature) and has strong commercial/startup potential to expand in **EXE101** with QR ticket check-in, budget tracking, and multi-campus club portals.

## 5. First guess at the main user flow
1. Sign up / sign in as a Student or Club Organizer.
2. Browse and filter published club events by club name, category (`WORKSHOP`, `TALKSHOW`, `COMPETITION`, `SOCIAL`), and status.
3. Organizer creates or edits an event (club, title, category, venue, start time, seat capacity, status, description).
4. Student registers for an open event (capacity enforced server-side) or cancels before start time; organizer checks in attendees.
5. Organizer clicks **Generate Promo & Checklist** → LLM generates a structured event announcement and run-of-show checklist saved to the event.

## 6. Risks and open questions
- **Organizer verification:** Anyone signing up shouldn't impersonate an official club. *Open question:* Should organizer accounts require an invite code or admin approval in MVP?
- **No-shows at free campus events:** Students register and skip, leaving empty seats. *Open question:* Should we support a simple waitlist or capacity buffer in later milestones?
- **LLM reliability & cost:** External LLM API calls can fail or be abused; we must rate-limit generation per organizer and handle API timeouts gracefully.
