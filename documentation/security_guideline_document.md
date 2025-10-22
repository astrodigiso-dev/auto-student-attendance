# Security Guidelines for the `auto-student-attendance` System

This document defines the security requirements and best practices for building and operating the Automated Student Attendance System. It aligns with security-by-design principles and covers authentication, data protection, API hardening, infrastructure, and development hygiene.

---

## 1. Security by Design & Governance

- **Embed security early**: Incorporate threat modeling and security reviews during feature design (e.g., when extending the `/api/scan` endpoint or adding new report pages).
- **Least privilege**: Grant services, database roles, and users only the permissions they need.
- **Defense in depth**: Layer controls (e.g., network rules, API validation, RBAC) so no single point of failure exposes sensitive data.
- **Secure defaults**: All new routes, components, and infrastructure should default to “deny” or “private” and be explicitly opened only as needed.

---

## 2. Authentication & Access Control

### 2.1 Strong Authentication
- Use Better Auth with:
  - Secure password hashing (bcrypt or Argon2) and unique salts.
  - Enforced password complexity and rotation policies for admin/teacher accounts.
  - Optional MFA for privileged roles (e.g., head administrators).
- Prevent session fixation by regenerating session identifiers upon login and privilege changes.

### 2.2 Role-Based Access Control (RBAC)
- Define roles: `admin`, `teacher`, `scanner-device` (if applicable).
- Enforce server-side checks in both API routes (e.g., `/api/scan`, `/api/students`) and page middleware:
  ```js
  // Example Next.js middleware
  if (!token || !hasRole(token, 'teacher')) {
    return NextResponse.redirect('/sign-in');
  }
  ```
- Limit database credentials: Use separate DB users for read-only reporting queries versus write-only scanning operations.

---

## 3. Input Validation & Output Encoding

- **Server-side validation**: Use Zod schemas for all API request bodies. For example, in `/api/scan/route.ts`:
  ```ts
  const ScanSchema = z.object({ studentId: z.string().uuid() });
  ```
- **Prevent SQL injection**: Always use Drizzle ORM’s parameterized queries—never interpolate raw values.
- **Sanitize output**: When rendering student names or classes in React components, use React’s built-in escaping and avoid `dangerouslySetInnerHTML` unless strictly sanitized.
- **Validate redirects**: If you implement deep links or return URLs after login, check them against a allow-list of internal routes only.

---

## 4. Data Protection & Privacy

### 4.1 Encryption
- **In transit**: Enforce HTTPS (TLS 1.2+) in production, with HSTS header:
  ```http
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  ```
- **At rest**: Use PostgreSQL TDE (if available) or disk-level encryption provided by the cloud provider.

### 4.2 Secrets Management
- Store connection strings, API keys, and certificates in a secrets manager (e.g., AWS Secrets Manager, Vercel Environment Secrets).
- Avoid committing `.env.local` or Dockerfiles containing credentials to version control.

### 4.3 Data Minimization & Retention
- Only store PII (student names, IDs) and attendance timestamps. Avoid logging sensitive fields (e.g., full student address).
- Implement a retention policy: purge or archive attendance records older than the regulatory requirement (e.g., 2 years).

---

## 5. API & Service Security

- **Rate limiting & throttling**: Protect `/api/scan` against flood attacks (e.g., max 100 requests/min per IP or device key).
- **CORS**: Restrict to trusted origins (e.g., your school’s dashboard domain), disallow wildcard origins.
- **CSRF protection**: For any state-changing endpoints used by the browser (e.g., CRUD pages), use anti-CSRF tokens (NextAuth or built-in Next.js CSRF).
- **HTTP verbs**: Use POST for `/api/scan`, PUT/PATCH for updates, DELETE for removals, and GET only for reads.
- **Versioning**: Prefix APIs (e.g., `/api/v1/scan`) to support future changes safely.

---

## 6. Web Application Security Hygiene

- **Security headers**:
  - `Content-Security-Policy`: Restrict script and style sources.
  - `X-Frame-Options: DENY` or CSP `frame-ancestors 'none'`.
  - `X-Content-Type-Options: nosniff`.
  - `Referrer-Policy: strict-origin-when-cross-origin`.
- **Secure cookies**: Set `HttpOnly`, `Secure`, and `SameSite=Lax` or `Strict` on session cookies.
- **Avoid client-side storage**: Do not store JWTs or PII in `localStorage` or `sessionStorage`.
- **SRI**: Use Subresource Integrity on any third-party scripts.

---

## 7. Infrastructure & Configuration Management

- **Docker hardening**:
  - Use minimal base images (e.g., Alpine).
  - Run application processes as non-root users.
  - Disable SSH and unnecessary services in containers.
- **Server hardening**:
  - Disable default credentials and remove unused accounts.
  - Close all unused ports; only expose 443 (HTTPS) and management endpoints over a secured VPN.
- **Patch management**: Regularly update the OS, Node.js, and all dependencies.
- **Disable debug features** in production builds (`next build && next start --production`).

---

## 8. Dependency & Supply Chain Security

- **Lockfiles**: Commit `package-lock.json` or `pnpm-lock.yaml` to enforce deterministic builds.
- **Vulnerability scanning**: Integrate SCA tools (e.g., `npm audit`, Dependabot, Snyk) into CI pipelines.
- **Minimal dependencies**: Only include libraries you actively use; remove unused Shadcn UI or sample code components.

---

## 9. Logging, Monitoring & Incident Response

- **Secure logging**: Avoid logging PII or raw request bodies. Log high-level events: `scan_success`, `scan_failure`, `login_failed`, `unauthorized_access`.
- **Centralized logs**: Ship logs to a secure SIEM or log aggregation service with retention and alerting.
- **Alerting**: Trigger alerts on repeated scan failures, authentication brute-force patterns, or abnormal traffic spikes.
- **Incident playbook**: Document steps to isolate services, rotate secrets, and notify stakeholders.

---

## 10. Developer & Testing Guidelines

- **Static analysis**: Enforce ESLint, Prettier, and TypeScript strict mode on every PR.
- **Unit & integration tests**:
  - Validate scan-determination logic for IN/OUT.
  - Test authentication flows and RBAC enforcement.
- **E2E tests**: Automate Playwright/Cypress tests for dashboard login, filtering, and data refresh.
- **Code reviews**: Mandate at least one security-minded peer review for sensitive changes (e.g., API endpoints, schema modifications).

---

By following these guidelines, the `auto-student-attendance` system will maintain a robust security posture, protect student data, and ensure trustworthiness and reliability in its day-to-day operations.