# PRD – ClubHub (v1 -> v2 Gói A)

> Product Requirements Document written for **humans and coding agents**. Keep it short, specific and testable.
> Commit it as `docs/PRD.md` and update it whenever scope changes.

## 1. Goal
**ClubHub** is a university club and event management web app that gives student clubs one place to publish events, track seat capacity, waitlists, and QR registrations, enforce organizer and admin permissions, engage students via club communities, calendar views, bookmarks, Q&A, feedback, notifications, and campus analytics, and generate AI-assisted event promos, prep checklists, and feedback summaries.

## 2. Users & roles
| Role | Description | What they can do |
|------|-------------|------------------|
| Guest | Not signed in | View public published events, calendar, clubs, public Q&A/feedback, and campus analytics overview; filter by club/category |
| Member (Student) | Signed in (`MEMBER`) | Register/waitlist/cancel events (with QR ticket & ±90 min conflict guard), manage profile & password, request organizer role, join/follow clubs, bookmark events, post Q&A comments & 1–5★ feedback, read in-app notifications |
| Organizer (Club Lead) | Signed in (`ORGANIZER`) | Create, edit, publish/close, and delete their own clubs & events; approve club join requests & assign club roles; post club announcements; check in attendees manually or via QR `ticketCode`; broadcast announcements to attendees; export CSV; generate AI promo/checklist & AI feedback summary |
| Admin (Campus Admin) | Signed in (`ADMIN`) | Inspect all user accounts, lock/unlock user status (`isActive`), and approve/reject student organizer upgrade requests |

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

## 3.5 v2 Expansion (Gói A – 5-Member Feature Matrix)

Building on the v1.0 core (`US-01`–`US-07`, ~15 features), **Gói A (v2 Platform Expansion)** adds **~20 new features** (35+ total capabilities) split evenly across all 5 Nhom01 members:

| # | Owner | Domain | Implemented Features & Contracts |
|---|-------|--------|----------------------------------|
| 1 | **Vũ Bình Minh** (`DE180352`) | Profile & Admin Governance | **Profile Management** (`GET/PUT /api/me/profile` for `name`, `studentId`, `major`, `bio`); **Change Password** (`POST /api/me/change-password` verifying current `bcrypt` hash); **Request Organizer Upgrade** (`POST /api/me/request-organizer` -> `PENDING`); **Admin User Lock/Unlock** (`GET /api/admin/users`, `PATCH /api/admin/users/:id/status` preventing self-lock); **Admin Organizer Approval** (`PATCH /api/admin/users/:id/organizer-request` `APPROVED \| REJECTED` promoting `role` to `ORGANIZER`). |
| 2 | **Lê Trần Nhật Huy** (`DE180335`) | Club Community | **Club Join Requests** (`ClubMembership`, `POST /api/clubs/:id/join` with optional note, `GET /api/clubs/:id/members`); **Owner Approval & Role Assignment** (`PATCH /api/clubs/:id/members/:membershipId` with `APPROVED \| REJECTED` and `MEMBER \| CORE_TEAM \| PRESIDENT`); **Club Announcements** (`ClubAnnouncement`, `GET/POST/DELETE /api/clubs/:id/announcements` with `pinned` support); **Follow/Unfollow Club** (`ClubFollow`, `POST/DELETE /api/clubs/:id/follow` with follower counts). |
| 3 | **Phan Trung Hiếu** (`DE180347`) | Event Discovery & Engagement | **Calendar Month View** (`EventCalendarView` plotting campus events by date with quick inspection); **Event Bookmarks** (`EventBookmark`, `GET /api/bookmarks`, `POST/DELETE /api/events/:id/bookmark`); **Event Q&A Comments** (`EventComment`, `GET/POST /api/events/:id/comments`, `DELETE /api/events/:id/comments/:commentId` with author/organizer guard); **1–5★ Event Feedback** (`EventFeedback`, `GET/POST /api/events/:id/feedback` upserting one rating + comment per student with average score). |
| 4 | **Ngụy Như Phan Nguyên** (`DE180402`) | Smart Ticketing & Attendance | **Waitlist Auto-Promotion** (`POST /api/events/:id/register` with `joinWaitlist: true` -> `WAITLISTED`, automatic FIFO promotion to `REGISTERED` inside `prisma.$transaction` when a seat cancels); **QR Ticket Code** (unique `EventRegistration.ticketCode` rendered via `QrTicketBadge`); **Organizer QR Check-in** (`POST /api/events/:id/checkin-qr` verifying organizer ownership and marking attendee `CHECKED_IN`); **±90 min Schedule Conflict Prevention** (rejects overlapping active registrations with HTTP `409`). |
| 5 | **Nguyễn Xuân Trường** (`DE190310`) | Insights, AI & Communications | **AI Feedback Summary** (`POST /api/events/:id/ai-feedback-summary`, rate-limited organizer summary of attendee ratings/comments with `local-template` fallback); **In-App Notifications** (`Notification`, `GET /api/notifications`, `PATCH /api/notifications/read-all`, `PATCH /api/notifications/:id/read`, `NotificationsBell` unread badge); **Organizer Event Broadcast** (`POST /api/events/:id/broadcast` notifying all active attendees); **Campus Analytics Dashboard** (`GET /api/analytics/overview`, `AnalyticsSection` showing totals, fill rates, top clubs, and category breakdowns). |

## 4. Data model (11 Prisma models – PostgreSQL)
| Entity | Key fields | Relations |
|--------|-----------|-----------|
| `User` | `id`, `email` (unique), `passwordHash`, `name`, `role` (`MEMBER \| ORGANIZER \| ADMIN`), `studentId?`, `major?`, `bio`, `isActive`, `organizerRequestStatus` (`NONE \| PENDING \| APPROVED \| REJECTED`), `createdAt` | `1–n Club`, `Event`, `EventRegistration`, `ClubMembership`, `ClubAnnouncement`, `ClubFollow`, `EventBookmark`, `EventComment`, `EventFeedback`, `Notification` |
| `Club` | `id`, `name` (unique), `code` (unique), `category`, `description`, `ownerId`, `createdAt`, `updatedAt` | `n–1 User` (owner), `1–n Event`, `ClubMembership`, `ClubAnnouncement`, `ClubFollow` |
| `Event` | `id`, `clubName`, `clubId?`, `organizerId?`, `title`, `category` (`WORKSHOP \| TALKSHOW \| COMPETITION \| SOCIAL`), `location`, `startsAt`, `capacity`, `status` (`DRAFT \| PUBLISHED \| FULL \| CLOSED \| COMPLETED`), `description`, `aiPromoJson?`, `createdAt`, `updatedAt` | `n–1 Club`, `n–1 User` (organizer), `1–n EventRegistration`, `EventBookmark`, `EventComment`, `EventFeedback` |
| `EventRegistration` | `id`, `eventId`, `userId`, `status` (`REGISTERED \| WAITLISTED \| CHECKED_IN \| CANCELLED`), `ticketCode` (unique), `createdAt` | `n–1 Event`, `n–1 User` (unique `eventId + userId`) |
| `ClubMembership` *(v2)* | `id`, `clubId`, `userId`, `role` (`MEMBER \| CORE_TEAM \| PRESIDENT`), `status` (`PENDING \| APPROVED \| REJECTED`), `note`, `createdAt` | `n–1 Club`, `n–1 User` (unique `clubId + userId`) |
| `ClubAnnouncement` *(v2)* | `id`, `clubId`, `authorId`, `title`, `content`, `pinned`, `createdAt` | `n–1 Club`, `n–1 User` (author) |
| `ClubFollow` *(v2)* | `id`, `clubId`, `userId`, `createdAt` | `n–1 Club`, `n–1 User` (unique `clubId + userId`) |
| `EventBookmark` *(v2)* | `id`, `eventId`, `userId`, `createdAt` | `n–1 Event`, `n–1 User` (unique `eventId + userId`) |
| `EventComment` *(v2)* | `id`, `eventId`, `userId`, `content`, `createdAt` | `n–1 Event`, `n–1 User` |
| `EventFeedback` *(v2)* | `id`, `eventId`, `userId`, `rating` (`1..5`), `comment`, `createdAt` | `n–1 Event`, `n–1 User` (unique `eventId + userId`) |
| `Notification` *(v2)* | `id`, `userId`, `type`, `title`, `message`, `link?`, `read`, `createdAt` | `n–1 User` |

## 5. Main screens / flow
1. **Events Dashboard & Calendar (`/`):** Summary hero stats, filter bar (club name, category, status), Grid / Calendar Month View toggle (`EventCalendarView`), Bookmark button, Create/Edit Event form, and `EventDetailModal` (full brief, Register/Waitlist/Cancel with ±90 min conflict check, Q&A comments, 1–5★ feedback, AI feedback summary, and organizer broadcast).
2. **Sign Up / Sign In Modal:** Student/Organizer authentication with inline validation and account-lock (`isActive`) enforcement.
3. **My Tickets & Bookmarks:** Student's registered & waitlisted events with QR ticket badges (`QrTicketBadge`) alongside saved bookmarked events.
4. **Clubs Directory & Community:** Public/authenticated club directory with owner CRUD, Follow/Unfollow toggle, Join Request submission, owner member approval + role assignment, and pinned club announcements.
5. **Organizer Controls (`AttendeesModal` & `AiPromoModal`):** Live fill-rate stats, manual & QR `ticketCode` check-in, CSV export, and AI Promo & Checklist generation/persistence.
6. **Profile, Admin Governance, Notifications & Analytics:** `ProfileAdminSection` (profile editor, password change, organizer request, Admin user lock/unlock & organizer approval), `NotificationsBell` (unread badge & mark-read drawer), and `AnalyticsSection` (campus-wide overview).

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
