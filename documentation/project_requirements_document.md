# Project Requirements Document (PRD)

## 1. Project Overview

This project is an **Automated Student Attendance System** that combines a secure web-based administrative dashboard with a real-time scanning endpoint for student card readers. Teachers and administrators will log in to a Next.js-based dashboard to view daily attendance summaries and dig into class- or student-level reports. At the school entrance, RFID or barcode scanners will send a student’s ID to the backend API, which automatically tags each scan as a check-in or check-out.

The system is being built to replace manual roll calls and paper-based tracking, reducing errors and saving time. Our key objectives for the first release are: 1) reliable, low-latency processing of scan events (IN/OUT), 2) a clear, responsive dashboard displaying daily attendance data, and 3) secure, role-based access for teachers and administrators. Success will be measured by scanning throughput, uptime, and positive user feedback on the dashboard’s ease of use.

---

## 2. In-Scope vs. Out-of-Scope

**In-Scope (Version 1):**
- Administrator/Teacher sign-up, sign-in, and session management via Better Auth.
- PostgreSQL database schema for `students`, `classes`, and `attendance_records` using Drizzle ORM.
- API endpoint (`/api/scan`) to accept POST requests with a student ID, determine `IN` or `OUT`, and store a timestamped record.
- Protected dashboard route that shows a **daily attendance report** with filtering by date, class, or student.
- Basic CRUD interfaces for managing students and classes from the dashboard.
- Docker configuration for local development and Vercel deployment scripts.
- Input validation and error handling in the API using Zod.

**Out-of-Scope (Later Phases):**
- Monthly and semesterly aggregated reports (beyond basic daily view).
- CSV or PDF export of attendance data.
- Email or push notifications for absences or lateness alerts.
- Mobile-first UI optimizations or native mobile apps.
- Machine learning lateness prediction or advanced analytics.

---

## 3. User Flow

A teacher or administrator navigates to the app’s sign-in page (`/sign-in`) and enters their credentials. The system verifies their role via Better Auth and, upon success, redirects them to the protected `/dashboard`. Here they see a daily attendance overview table built with Shadcn UI components and Tailwind CSS. They can pick a date, class, or student from dropdown filters to refine the data. They can also navigate to an administration panel to add, update, or remove student and class records.

Separately, a student approaches a card scanner at the school gate. The scanner device issues an HTTP POST to `/api/scan` with `{ studentId: "12345" }`. The backend validates the ID, looks up the last attendance record for that student today, and toggles between `IN` and `OUT` status automatically. It saves the new record in PostgreSQL via Drizzle ORM. If the dashboard is open, SWR or React Query can poll or subscribe to show the new record in near real-time.

---

## 4. Core Features

- **Authentication & Authorization**: Sign-up/sign-in flows, session management, and role-based access control for teachers vs. administrators.
- **Database Schema**: Type-safe definitions for `students` (id, name, classId), `classes` (id, name), and `attendance_records` (studentId, timestamp, status).
- **Real-Time Scan Endpoint**: `/api/scan` POST route that: 1) validates input with Zod, 2) queries last scan, 3) determines `IN` or `OUT`, 4) inserts new record.
- **Daily Attendance Dashboard**: A Next.js page showing a table of today’s check-ins and check-outs, with filters by date, class, and student.
- **CRUD Management UIs**: Interfaces under `/dashboard` for adding, editing, and deleting student and class entries.
- **Error Handling & Feedback**: Clear API error codes (e.g., 400 for invalid ID, 500 for database errors) and user notifications in the UI.
- **Containerization & Deployment**: Dockerfiles for consistent environments and Vercel configuration for staging/production.

---

## 5. Tech Stack & Tools

**Frontend:**
- Next.js 15 (App Router) with React 19 & TypeScript
- Tailwind CSS & Shadcn UI components for fast, responsive layouts
- Next-themes for light/dark mode support
- SWR or React Query for data fetching and live updates

**Backend:**
- Next.js API Routes for REST endpoints
- Better Auth library for authentication
- Drizzle ORM for database schema and queries
- PostgreSQL for relational data storage
- Zod for request schema validation

**DevOps & Tooling:**
- Docker for local development and containerization
- Vercel for CI/CD and hosting
- ESLint & Prettier for code consistency
- GitHub Actions (optional) for automated testing and linting

---

## 6. Non-Functional Requirements

- **Performance:** API `/scan` latency under 200 ms under normal load; dashboard initial load under 2 s.
- **Security:** All endpoints served over HTTPS; role-based access checks on frontend routes and backend handlers; input sanitized and validated.
- **Scalability:** Database design must handle thousands of scan events per day without performance degradation.
- **Reliability:** System uptime target of 99.9% in production; retry logic for transient database failures.
- **Usability:** Dashboard optimized for desktop and tablet; intuitive filter controls and clear error messages.

---

## 7. Constraints & Assumptions

- Scanner hardware can make authenticated HTTP POST requests to a public endpoint.
- School network provides stable internet connectivity; offline handling is not required initially.
- Better Auth, Drizzle ORM, and Next.js 15 features are available and compatible.
- PostgreSQL version ≥13 is used in production.
- Vercel environment variables (DATABASE_URL, AUTH secret) are configured securely.

---

## 8. Known Issues & Potential Pitfalls

- **Duplicate Scans:** Students might tap twice quickly; implement debounce or duplicate-check logic.
- **Time Zone Boundaries:** Midnight scans could misattribute to previous day; ensure consistent timezone handling.
- **Database Migrations:** Schema changes must be managed carefully to avoid downtime; use Drizzle’s migration tool.
- **API Rate Limits:** High-traffic scanners could flood the endpoint; consider basic throttling or queueing.
- **Error Propagation:** Ensure scanners receive clear status codes so they can retry or alert an operator.
- **Data Volume:** Large tables may slow queries; plan indexes on `studentId` and `timestamp` columns.

---

*This PRD provides a clear, unambiguous blueprint for building the first version of the Automated Student Attendance System. All subsequent documents—technical stack details, frontend and backend architectures, file structures, and testing plans—should directly reference these requirements.*