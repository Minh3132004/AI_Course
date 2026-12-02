# StudyCrew – Nhom01 (Course 4: The Modern AI Software Developer)

A campus study session finder and AI recap/quiz web app for FPT University SE students.

- **Problem Statement:** [docs/problem-statement.md](docs/problem-statement.md)
- **PRD (v1):** [docs/PRD.md](docs/PRD.md)
- **Agent Context:** [CLAUDE.md](CLAUDE.md)

## Tech Stack
- **Frontend (`client/`):** React + Vite + TypeScript (plain CSS)
- **Backend (`server/`):** Node.js + Express + TypeScript + `zod`
- **Database:** Prisma ORM + SQLite locally (`server/prisma/schema.prisma`)

## Prerequisites
- Node.js `v22+` (LTS) and `npm`
- Git

## Setup & Run (from a fresh clone)

1. **Clone the repository and install dependencies:**
   ```bash
   git clone https://github.com/Minh3132004/AI_Course.git
   cd AI_Course
   npm install
   ```

2. **Create the local environment file:**
   ```bash
   cp .env.example server/.env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example server\.env`)*

3. **Initialize the SQLite database and generate Prisma Client:**
   ```bash
   npm run db:generate
   npm run db:migrate
   ```

4. **Start both backend and frontend:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3000/api/sessions` (health check: `http://localhost:3000/api/health`)

## Useful Commands
```bash
npm run dev          # Run Express server (:3000) + Vite client (:5173)
npm run typecheck    # TypeScript check in both server and client
npm run build        # Typecheck + production build for server and client
npm run db:migrate   # Apply Prisma schema migrations to SQLite
```

## API Endpoints (US-01: StudySession CRUD)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check (`{ "status": "ok" }`) |
| `GET` | `/api/sessions` | List sessions (optional `?course=CSD201&status=OPEN`) |
| `GET` | `/api/sessions/:id` | Get a single session by ID |
| `POST` | `/api/sessions` | Create a study session (returns `201`) |
| `PUT` | `/api/sessions/:id` | Update a study session (returns `200`) |
| `DELETE` | `/api/sessions/:id` | Delete a study session (returns `204`) |

Validation errors return HTTP `400` with `{ "error": "<message>" }`.
