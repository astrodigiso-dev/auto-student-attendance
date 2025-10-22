# auto-student-attendance Backend Structure Document

This document explains, in clear everyday language, how the backend of the Automated Student Attendance System is built, hosted, and maintained. Anyone reading it—technical or not—will understand how data flows, where it lives, and how the system stays secure and reliable.

---

## 1. Backend Architecture

Our backend is built on **Next.js API routes** and **Server Components**, using a layered approach to keep things organized and easy to maintain:

• Presentation Layer (API Routes): Handles incoming HTTP requests (for example, sign-in requests or scan data).  
• Service/Business Logic Layer (`lib/`): Contains utility functions and rules, such as determining whether a scan is "IN" or "OUT," calculating lateness, and enforcing role permissions.  
• Data Access Layer (Drizzle ORM): Manages all interactions with the PostgreSQL database, using type-safe models and queries.

Key benefits:

• Scalability:  
  – Next.js API routes run as serverless functions (on Vercel), automatically scaling up or down based on demand.  
  – Database connection pooling (managed by Drizzle) handles many concurrent connections.  
• Maintainability:  
  – Clear separation of concerns (controllers, services, models).  
  – TypeScript and Drizzle’s type safety reduce bugs.  
• Performance:  
  – Server Components fetch and aggregate data on the server, sending only the final HTML/JSON to the client.  
  – Built-in caching and incremental data loading options in Next.js speed up repeat requests.

---

## 2. Database Management

We use a relational database (PostgreSQL) for reliability, strong data integrity, and powerful reporting queries:

• Type: SQL (relational)  
• System: PostgreSQL (hosted as a managed service—e.g., AWS RDS, Heroku Postgres, or DigitalOcean Managed Postgres)  
• ORM: Drizzle ORM (type-safe, code-first schema definitions)

Data handling practices:

• Schemas and tables are defined in `db/schema.ts` using Drizzle.  
• Migrations are tracked and applied automatically when the application deploys, ensuring schema changes stay in sync.  
• Connection pooling prevents overload by reusing database connections.  
• Backups and point-in-time recovery are configured on the managed database service.

---

## 3. Database Schema

**Human-Readable Overview**

• users: Stores admin and teacher accounts.  
  – id, email, hashed_password, role ("admin" or "teacher"), created_at  
• students: Records student information.  
  – id, name, class_id, created_at  
• classes: Defines class groups.  
  – id, name, created_at  
• attendance_records: Logs each scan.  
  – id, student_id, timestamp, type ("IN" or "OUT")

**PostgreSQL Schema (SQL)**

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  hashed_password TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'teacher')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE classes (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE students (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE attendance_records (
  id SERIAL PRIMARY KEY,
  student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  type TEXT NOT NULL CHECK (type IN ('IN', 'OUT'))
);
```  

---

## 4. API Design and Endpoints

We follow a RESTful style using Next.js API routes. All endpoints expect and return JSON.

### Authentication
• **POST** /api/auth/sign-up  
  – Create new admin or teacher account  
• **POST** /api/auth/sign-in  
  – Validate credentials, start a session  
• **GET** /api/auth/session  
  – Check current user’s session and role

### Attendance Capture
• **POST** /api/scan  
  – Body: `{ studentId: number }`  
  – Validates student, checks last record for today, decides "IN" or "OUT," inserts new attendance_records entry  
  – Returns `{ status: 'IN'|'OUT', timestamp }` or error codes for invalid scans

### Reporting and Management
• **GET** /api/reports/daily?date=YYYY-MM-DD  
  – Fetches all attendance_records for that date, joined with student and class data  
• **GET** /api/reports/monthly?year=YYYY&month=MM  
  – Aggregated daily summaries for the month  
• **POST** /api/students  
  – Create a new student record  
• **GET** /api/students  
  – List students (with optional class filter)  
• **PUT** /api/students/:id  
  – Update student data  
• **DELETE** /api/students/:id  
  – Delete a student  
• **CRUD** endpoints similarly available for `/api/classes`

Each endpoint has input validation (via Zod) and role checks (via Better Auth) to ensure only authorized users perform sensitive actions.

---

## 5. Hosting Solutions

• **Platform**: Vercel (Serverless Functions + CDN + Edge Network)  
  – Automatic scaling: handles varying traffic without manual intervention  
  – Built-in CDN: static assets and API responses are cached globally for low latency  
  – Zero-config deployments from GitHub branches/PRs

• **Database Hosting**: Managed PostgreSQL (e.g., AWS RDS)  
  – Automatic backups and replication  
  – Encryption at rest and in transit  

• **Containerization (Development)**: Docker  
  – Ensures consistent local environments  
  – Facilitates on-prem or alternative cloud deployment if needed

---

## 6. Infrastructure Components

Although Vercel abstracts much of the infrastructure, the following components work together behind the scenes:

• **Load Balancers**: Vercel automatically routes requests to healthy edge nodes and serverless function instances.  
• **Content Delivery Network (CDN)**: Distributes static assets and API route responses to edge locations worldwide.  
• **Caching**:
  – Next.js ISR (Incremental Static Regeneration) and Edge Caching for read-heavy endpoints (e.g., daily reports).  
  – Browser-level caching via cache headers.

• **Database Replicas**: Read replicas (provided by the managed service) can offload heavy reporting queries, keeping write performance smooth.

---

## 7. Security Measures

We protect data and user privacy with multiple layers:

• **Authentication & Authorization**:
  – Better Auth library manages secure, http-only cookies for sessions.  
  – Role-based access controls at both route and query levels (teachers see only their classes; admins see all).  
• **Input Validation**:
  – Zod schemas validate all incoming JSON bodies to prevent malformed or malicious data.  
• **Encryption**:
  – HTTPS/TLS enforced on all endpoints (Vercel provides certificates automatically).  
  – Managed DB encrypts data at rest and in transit.  
• **Environment Variables**:
  – Secrets (DB connection strings, JWT keys) are stored outside code in Vercel/GitHub secrets.  
• **Secure Coding Practices**:
  – ESLint and Prettier enforce code style and catch common security issues (injection, unsafe calls).  
  – Regular dependency audits to patch vulnerabilities.

---

## 8. Monitoring and Maintenance

To keep the system healthy and performant:

• **Logging & Error Tracking**:
  – Vercel Function Logs for API errors and performance metrics.  
  – Sentry (or Logflare) integrated for real-time error alerts and stack traces.  
• **Performance Monitoring**:
  – Vercel Analytics (latency, throughput).  
  – Database metrics (CPU, connections, query times) via the managed DB dashboard.

• **Automated Testing**:
  – **Unit Tests** for utility functions (attendance logic, date calculations).  
  – **Integration Tests** for critical API flows (scan endpoint, auth).  
  – **End-to-End Tests** (Playwright or Cypress) simulate admin workflows.

• **CI/CD**:
  – GitHub Actions run tests, lint, build, and deploy to Vercel on every push to `main`.  
  – Migration checks ensure database schema is up-to-date before deploy.

• **Backups & Disaster Recovery**:
  – Automated daily snapshots of the database.  
  – Rollback plans for quick recovery in case of issues.

---

## 9. Conclusion and Overall Backend Summary

The backend of the **auto-student-attendance** system is a modern, scalable, and secure setup built on Next.js and PostgreSQL. It uses best practices like type-safe schemas, serverless functions, managed hosting, and layered architecture to deliver reliable real-time attendance capture and powerful reporting. By combining Drizzle ORM, Better Auth, and Vercel’s infrastructure, the system ensures:

• **High Reliability**: Automatic scaling and managed services reduce downtime.  
• **Strong Security**: End-to-end encryption, role-based access, and rigorous validation protect student data.  
• **Easy Maintenance**: Clear code separation, automated tests, and CI/CD pipelines make updates and feature additions straightforward.

This backend foundation meets the project’s goals—handling millions of scans, providing interactive dashboards, and keeping data safe—while remaining flexible for future growth or customization.