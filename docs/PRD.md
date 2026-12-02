# PRD – StudyCrew (v1)

> Product Requirements Document written for **humans and coding agents**. Keep it short, specific and testable.
> Commit it as `docs/PRD.md` and update it whenever scope changes.

## 1. Goal
**StudyCrew** helps undergraduate Software Engineering students at FPT University quickly create, discover, and join structured small-group study sessions (3–6 seats) by course code, then turn raw session notes into an AI-generated recap and 5-question practice quiz.

## 2. Users & roles
| Role | Description | What they can do |
|------|-------------|------------------|
| Guest | Not signed in | View the landing page and browse public open study sessions (read-only) |
| Student (Member) | Signed in with email & password | Create study sessions, join/leave open sessions, view session recaps & quizzes |
| Session Host (Owner) | The signed-in student who created a specific session | Edit or delete their own session, mark it completed, generate/publish the AI recap & quiz |

## 3. User stories & acceptance criteria
Priority scale: **M**ust / **S**hould / **C**ould / **W**on't (this course).

### US-01 (Must) – Manage Study Sessions (CRUD)
**As a** student, **I want** to create, view, edit, and delete study sessions, **so that** classmates can see accurate time, topic, location, and seat limits.

Acceptance criteria (Given / When / Then):
- **Given** I am on the Sessions page, **when** I submit the form with a valid course code (`CSD201`), topic (`Binary Search Tree review`), host name, future start time, location, and max seats (`4`), **then** `POST /api/sessions` returns HTTP `201`, the session is stored in the database, and it appears in the list immediately.
- **Given** I submit the session form with an empty topic or `maxSeats` outside `2..12`, **when** I click Save, **then** I see a clear validation message, `POST /api/sessions` returns HTTP `400` with `{ "error": "..." }` if called directly, and nothing is saved.
- **Given** a session exists in the list, **when** I click Edit, change the location to `Library Room 204`, and save, **then** `PUT /api/sessions/:id` returns HTTP `200` and the updated location persists after a page reload.
- **Given** a session exists in the list, **when** I click Delete and confirm, **then** `DELETE /api/sessions/:id` returns HTTP `204` and the session disappears from both the list and the database.

### US-02 (Must) – Filter & Discover Open Sessions
**As a** student preparing for an exam, **I want** to filter sessions by course code and status, **so that** I can find a relevant open group in seconds.

Acceptance criteria (Given / When / Then):
- **Given** there are sessions for `CSD201` and `PRJ301`, **when** I filter by course code `CSD201`, **then** only `CSD201` sessions are displayed within `< 1 s` on localhost.
- **Given** no session matches my filter, **when** the filter is applied, **then** I see an empty-state message ("No study sessions match your filter") instead of a blank screen.

### US-03 (Must) – Student Authentication & Host-Only Permissions
**As a** session host, **I want** accounts with login and owner-only edit/delete checks, **so that** other students cannot alter or delete my study session.

Acceptance criteria (Given / When / Then):
- **Given** I register with a valid email and password (`>= 8` characters), **when** I submit Sign Up, **then** my password is stored hashed on the server and I receive an authenticated session.
- **Given** I am signed in as Student B and a session is owned by Student A, **when** I attempt `PUT` or `DELETE /api/sessions/:id`, **then** the server rejects the request with HTTP `403` and `{ "error": "Only the host can modify this session" }`.

### US-04 (Must) – Join & Leave a Study Session
**As a** signed-in student, **I want** to join an open session with available seats or leave before it starts, **so that** the host knows the real headcount.

Acceptance criteria (Given / When / Then):
- **Given** an open session has `3/4` seats taken, **when** I click Join, **then** a `Registration` record is created, seat count becomes `4/4`, and the button changes to Leave.
- **Given** a session is full (`4/4`) or already joined by me, **when** another join request is sent, **then** the server returns HTTP `409` with `{ "error": "Session is full" }` (or `"Already joined"`) and seat count does not exceed `maxSeats`.

### US-05 (Must) – AI Session Recap & 5-Question Quick Quiz
**As a** session host, **I want** to paste raw study notes and generate a structured recap plus 5 practice questions via an LLM API, **so that** attendees can review key points after the session.

Acceptance criteria (Given / When / Then):
- **Given** I am the host of a session and paste at least 30 characters of notes, **when** I click Generate Recap, **then** the backend calls the LLM API, saves the summary and 5 multiple-choice questions to `SessionRecap`, and displays them with a "Study aid only" disclaimer.
- **Given** the LLM API fails or times out, **when** I click Generate Recap, **then** the server returns HTTP `502` with `{ "error": "AI recap is temporarily unavailable" }` and the raw notes remain preserved in the form.

### US-06 (Should) – Attendance Confirmation Toggle
**As a** host, **I want** attendees to confirm attendance 2 hours before start time, **so that** no-show seats can be released.

### US-07 (Could) – Shareable Invite Link
**As a** host, **I want** a one-click Copy Invite Link button formatted for Zalo/Discord, **so that** I can recruit classmates faster.

### US-08 (Won't – this course)
Real-time chat, video conferencing, university SSO integration, native mobile apps, and paid tutoring payments.

## 4. Data model (first version)
| Entity | Key fields | Relations |
|--------|-----------|-----------|
| `User` *(added in S3)* | `id`, `email` (unique), `passwordHash`, `name`, `createdAt` | `1–n StudySession`, `1–n Registration` |
| `StudySession` *(M1)* | `id`, `courseCode`, `topic`, `hostName`, `location`, `startsAt`, `maxSeats`, `status` (`OPEN \| FULL \| COMPLETED`), `notes`, `ownerId?`, `createdAt`, `updatedAt` | `n–1 User`, `1–n Registration`, `1–1 SessionRecap` |
| `Registration` *(added in S3)* | `id`, `sessionId`, `userId`, `confirmed`, `createdAt` | `n–1 StudySession`, `n–1 User` (unique `sessionId + userId`) |
| `SessionRecap` *(added in S5)* | `id`, `sessionId` (unique), `summary`, `quizJson`, `createdAt` | `1–1 StudySession` |

## 5. Main screens / flow
1. **Sessions Board (`/`)**: Filter bar (course code, status), "+ New Session" form/panel, responsive list of session cards with seat count, Edit, and Delete actions. *(Implemented in M1)*
2. **Sign Up / Sign In (`/auth`)**: Email + password forms with inline validation. *(S3)*
3. **Session Detail (`/sessions/:id`)**: Full agenda, attendee list, Join/Leave button, and Host Recap & Quiz panel. *(S3–S5)*

## 6. Non-functional requirements (measurable)
- `GET /api/sessions` with 50 rows responds in `< 500 ms` on localhost; Sessions page renders in `< 1 s`.
- All API request bodies are validated with `zod`; invalid inputs return HTTP `400` with `{ "error": "<message>" }`.
- Passwords hashed with `bcrypt`/`scrypt` (S3); ownership checks enforced server-side (never client-only).
- Responsive layout usable without horizontal scrolling on a `375 px` wide mobile viewport.
- Zero secrets committed to Git; `.env` is gitignored and `.env.example` documents all required env vars.

## 7. Out of scope
- Real-time chat, WebSockets, or built-in voice/video calls.
- University FPT SSO / FeID integration or automated room booking with campus facilities.
- Push notifications, email reminders, or calendar sync.
- Payment processing or paid tutor marketplace.
- Native iOS/Android apps.

## 8. Constraints
- **Stack:** npm workspaces (`client`: React + Vite + TypeScript; `server`: Node.js + Express + TypeScript + Prisma + SQLite locally → PostgreSQL in S9; `zod` validation).
- **Timeline:** 9 weeks part-time across a 5-student team (`Nhom01`); M1 due before Session 3.
- **Budget:** Free-tier hosting/DB only (Vercel/Render + Supabase/Neon); LLM feature must be rate-limited and work with free/course API key.

## 9. Open questions
- Should `courseCode` be free text (validated against pattern like `^[A-Z]{3}\d{3}$`) or a fixed dropdown of FPT SE courses? *(Current decision for M1: uppercase string `2–12` chars so any course works.)*
- When `User` auth lands in S3, should existing anonymous M1 sessions be wiped or assigned to a seeded demo host?

