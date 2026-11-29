# Baxter Building: Fantastic Force

**Superhero Mission & Resource Management Platform**

A full-stack operations command hub built for the *Baxter Building: Fantastic Force* problem statement. Mission Commanders, Superheroes, and System Administrators can manage hero readiness, create and schedule missions, validate conflict-free hero assignments, monitor live operations on a drag-and-drop board, and review historical debriefs.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Recharts, Lucide Icons
- **Backend:** Node.js, Express 5, TypeScript, Zod validation, JWT authentication (`jsonwebtoken`), `bcryptjs`
- **Database:** Prisma ORM with SQLite (`server/prisma/dev.db`) for zero-config local execution (easily switchable to PostgreSQL by updating `provider = "postgresql"` in `server/prisma/schema.prisma`)
- **Testing:** Vitest + Supertest integration test suite

---

## Key Features

### Foundation Modules
- **Role-Based Authentication:** Genuine JWT + backend RBAC for `COMMANDER`, `HERO`, and `ADMIN` roles.
- **Hero Management & Directory:** Cards/Table views, search, status & ability filters, manageable abilities catalog, workload tracking, and profile editing.
- **Availability Management:** Consistent `Available`, `On Mission`, and `Resting` states automatically synchronized with active mission assignments.
- **Mission Management & Central Board:** `Pending`, `Ongoing`, and `Completed` columns with drag-and-drop + validated status transitions, search, priority/hero/deadline filters.
- **Hero Assignment Validation (Backend + Frontend):**
  - Blocks assigning `Resting` heroes.
  - Blocks overlapping scheduled mission windows.
  - Blocks duplicate assignments to the same mission.
  - Warns on missing required abilities and hero fatigue thresholds.
- **Operational Dashboard & Mission History:** Real-time database statistics with clickable drill-down cards, priority charts, upcoming deadlines, activity audit trail, and permanent completed-mission archive.

### Advanced Modules
- **Best-Fit Hero Recommendations:** Explainable scoring algorithm (0–100%) factoring ability match, availability, proficiency, and current workload.
- **Conflict & Fatigue Alerts:** Hard conflicts vs. configurable soft warnings.
- **Drag-and-Drop Mission Board:** Smooth status transitions with backend validation.
- **Calendar & Timeline:** 7-day operational schedule and overlapping window indicators.
- **Notifications & Analytics:** Persisted user notifications with unread badge + analytics charts (completion rate, average duration, hero workload, ability demand).

---

## Setup & Running Locally

### 1. Environment Variables
`server/.env` is preconfigured for local development:
```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="baxter-building-fantastic-force-dev-secret-2026"
PORT=4000
CLIENT_URL="http://localhost:5173"
```

### 2. Backend Setup & Seed
```bash
cd server
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```
The API server runs on `http://localhost:4000`.

### 3. Frontend Setup
In a second terminal:
```bash
cd client
npm install
npm run dev
```
The web application runs on `http://localhost:5173` (proxying `/api` to `http://localhost:4000`).

---

## Demo Accounts (Seeded)

All seeded accounts use the password **`Baxter2026!`** (and one-click demo buttons are provided on the login screen):

| Role | Name | Email | Capabilities |
| :--- | :--- | :--- | :--- |
| `COMMANDER` | Commander Nick Fury | `commander@baxter.org` | Full mission, hero, assignment, and board control |
| `HERO` | Reed Richards (Mister Fantastic) | `reed@baxter.org` | View own profile, assigned missions, update progress |
| `HERO` | Susan Storm (Invisible Woman) | `sue@baxter.org` | View own profile, assigned missions, update progress |
| `ADMIN` | H.E.R.B.I.E. Admin | `admin@baxter.org` | Manage users, roles, hero links, abilities, and thresholds |

---

## Running Tests

```bash
cd server
npm test
```
Runs the Vitest + Supertest integration suite (`server/tests/operations.test.ts`) verifying authentication, RBAC, hero availability rules, assignment conflict blocking, status transitions, dashboard telemetry, and mission history.
