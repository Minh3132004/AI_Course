# PRD – ClubHub (v1)

> Product Requirements Document written for **humans and coding agents**. Keep it short, specific and testable.
> Commit it as `docs/PRD.md` and update it whenever scope changes.

## 1. Goal
**ClubHub** is a university club and event management web app that gives student clubs one place to publish events, track seat capacity and registrations, enforce organizer permissions, and generate AI-assisted event announcements and prep checklists.

## 2. Users & roles
| Role | Description | What they can do |
|------|-------------|------------------|
| Guest | Not signed in | View public published events and filter by club/category |
| Member (Student) | Signed in | Register for or cancel registration on published events, view their upcoming events |
| Organizer (Club Lead) | Signed in with organizer role | Create, edit, publish/close, and delete their own club events; view & check in attendees; generate AI promo & prep checklist |

## 3. User stories & acceptance criteria
Priority scale: **M**ust / **S**hould / **C**ould / **W**on't (this course).

### US-01 (Must) – Manage Club Events (CRUD)
**As a** club organizer, **I want** to create, view, edit, and delete club events, **so that** students always see accurate venue, schedule, category, and seat capacity.

Acceptance criteria (Given / When / Then):
- **Given** I am on the Events Management page, **when** I submit valid event details (club name `F-Code`, title `React & AI Workshop`, category `WORKSHOP`, venue `Gamma Hall 301`, start time, capacity `50`, status `PUBLISHED`), **then** `POST /api/events` returns HTTP `201`, persists the record in the database, and displays it in the event list immediately.
- **Given** I submit the event form with an empty title or `capacity` outside `5..500`, **when** I click Save, **then** I see an inline validation error, `POST /api/events` returns HTTP `400` with `{ "error": "..." }` if called directly, and nothing is written to the database.
- **Given** an event exists in the list, **when** I click Edit, change venue to `Alpha 202` and status to `CLOSED`, and click Save, **then** `PUT /api/events/:id` returns HTTP `200` and the updated values persist after a page reload.
- **Given** an event exists in the list, **when** I click Delete and confirm, **then** `DELETE /api/events/:id` returns HTTP `204` and the event disappears from both the UI and the database.

### US-02 (Must) – Filter & Discover Club Events
**As a** student, **I want** to filter events by club name, category, and status, **so that** I can quickly find upcoming workshops or competitions that match my interests.

Acceptance criteria (Given / When / Then):
- **Given** there are events under `F-Code` (`WORKSHOP`) and `F-Media` (`SOCIAL`), **when** I filter by club `F-Code` or category `WORKSHOP`, **then** only matching events render within `< 1 s` on localhost.
- **Given** no event matches the active filters, **when** the filter is applied, **then** the UI shows `"No events match your filter."` instead of a blank screen.

### US-03 (Must) – Authentication & Organizer-Only Permissions
**As a** club organizer, **I want** account authentication and server-enforced ownership checks, **so that** other users cannot edit or delete my club's events.

Acceptance criteria (Given / When / Then):
- **Given** I register with a valid email and password (`>= 8` characters), **when** I submit Sign Up, **then** my password is stored hashed on the server and I receive an authenticated session.
- **Given** I am signed in as User B and an event belongs to Organizer A, **when** I send `PUT` or `DELETE /api/events/:id`, **then** the server rejects the request with HTTP `403` and `{ "error": "Only the event organizer can modify this event" }`.

### US-04 (Must) – Student Event Registration & Capacity Enforcement
**As a** signed-in student, **I want** to register for a published event or cancel my seat, **so that** my spot is reserved and organizers know the real attendee count.

Acceptance criteria (Given / When / Then):
- **Given** a `PUBLISHED` event has `49/50` seats taken, **when** I click Register, **then** an `EventRegistration` record is saved, the seat count updates to `50/50`, and my action changes to Cancel Registration.
- **Given** an event is already at capacity (`50/50`), `CLOSED`, or already registered by me, **when** a registration request is sent, **then** the server returns HTTP `409` with `{ "error": "..." }` and never exceeds `capacity`.

### US-05 (Must) – AI Event Promo & Organizer Checklist Generator
**As a** club organizer, **I want** to generate a social media announcement and preparation checklist from an event's details via an LLM API, **so that** I save time preparing event communications and logistics.

Acceptance criteria (Given / When / Then):
- **Given** I own an event with a title, category, venue, and description (`>= 20` characters), **when** I click Generate Promo & Checklist, **then** the server calls the LLM API, saves the generated post and checklist items to the event, and displays them with an editable preview.
- **Given** the LLM API fails or times out, **when** I click Generate Promo & Checklist, **then** the server returns HTTP `502` with `{ "error": "AI assistant is temporarily unavailable" }` and existing event data remains intact.

### US-06 (Should) – Club Profiles & Member Roster
**As a** club lead, **I want** a dedicated club page listing our description, core team, and all past/upcoming events, **so that** new students can learn about the club in one link.

### US-07 (Could) – Attendee Check-In List & CSV Export
**As an** event organizer, **I want** to toggle attendees as checked-in at the door and export the attendance list as CSV, **so that** I can report participation to the Student Affairs office.

### US-08 (Won't – this course)
Online ticket payments, automated Facebook/Zalo posting bots, university FeID SSO, live video streaming, and native mobile apps.

## 4. Data model (first version)
| Entity | Key fields | Relations |
|--------|-----------|-----------|
| `User` *(S3)* | `id`, `email` (unique), `passwordHash`, `name`, `role` (`MEMBER \| ORGANIZER`), `createdAt` | `1–n Club`, `1–n Event`, `1–n EventRegistration` |
| `Club` *(S3)* | `id`, `name` (unique), `code`, `description`, `ownerId`, `createdAt` | `n–1 User`, `1–n Event` |
| `Event` *(M1)* | `id`, `clubName`, `title`, `category` (`WORKSHOP \| TALKSHOW \| COMPETITION \| SOCIAL`), `location`, `startsAt`, `capacity`, `status` (`DRAFT \| PUBLISHED \| CLOSED \| COMPLETED`), `description`, `aiPromoJson?`, `clubId?`, `organizerId?`, `createdAt`, `updatedAt` | `n–1 Club`, `n–1 User`, `1–n EventRegistration` |
| `EventRegistration` *(S3)* | `id`, `eventId`, `userId`, `status` (`REGISTERED \| CHECKED_IN \| CANCELLED`), `createdAt` | `n–1 Event`, `n–1 User` (unique `eventId + userId`) |

## 5. Main screens / flow
1. **Events Dashboard (`/`)**: Summary stats, filter bar (club name, category, status), Create/Edit Event form, responsive grid of event cards with capacity, status badges, Edit & Delete actions. *(Implemented in M1)*
2. **Sign Up / Sign In (`/auth`)**: Student/Organizer login and registration with inline validation. *(S3)*
3. **Event Detail & Attendees (`/events/:id`)**: Full event brief, Register/Cancel button, attendee roster + check-in, and AI Promo & Checklist panel. *(S3–S5)*
4. **Clubs Directory (`/clubs`)**: List of student clubs and their linked events. *(S6)*

## 6. Non-functional requirements (measurable)
- `GET /api/events` with 50 rows responds in `< 500 ms` on localhost; Events page renders in `< 1 s`.
- Every API request body and query is validated with `zod`; invalid inputs return HTTP `400` with `{ "error": "<message>" }`.
- Passwords hashed with `bcrypt`/`scrypt` (S3); organizer ownership checks enforced server-side.
- Responsive layout usable without horizontal scrolling on a `375 px` wide mobile viewport.
- Zero secrets committed to Git; `.env` is gitignored and `.env.example` documents all required env vars.

## 7. Out of scope
- Paid ticketing or payment gateway integrations (VNPay, MoMo, Stripe).
- Automated posting directly to Facebook Graph API or Zalo OA.
- University SSO (FeID) or automated campus room booking integrations.
- Real-time chat, live streaming, or native mobile apps.

## 8. Constraints
- **Stack:** npm workspaces (`client`: React + Vite + TypeScript; `server`: Node.js + Express + TypeScript + Prisma + SQLite locally → PostgreSQL in S9; `zod` validation).
- **Timeline:** 9 weeks part-time across a 5-student team (`Nhom01`); M1 due before Session 3.
- **Budget:** Free-tier hosting/DB only (Vercel/Render + Supabase/Neon); LLM calls rate-limited and compatible with free/course API keys.

## 9. Open questions
- Should `clubName` stay a free-text input in M1 and migrate to a foreign key `clubId` referencing `Club` in S3? *(Decision: yes, keeps M1 single-entity CRUD clean and extends naturally in S3.)*
- How should organizer roles be assigned during Demo Day testing? *(Proposed: role selector on Sign Up for demo convenience, with a note in security docs for S7.)*
