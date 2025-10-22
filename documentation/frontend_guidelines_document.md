# Frontend Guidelines for the Automated Student Attendance System

These frontend guidelines describe the architecture, design principles, and technologies behind the school administration portal for the Automated Student Attendance System. By following these standards, any developer can understand, extend, and maintain the frontend without requiring a deep technical background.

## 1. Frontend Architecture

### 1.1 Core Frameworks and Libraries
- **Next.js 15 (App Router)**: Provides file-based routing, server components, and API routes. Ideal for fast page loads and clean URL structures (e.g., `/dashboard/daily`, `/dashboard/student/[id]`).
- **React 19 & TypeScript**: Ensures interactive UIs with type safety, reducing runtime errors and simplifying refactoring.
- **Tailwind CSS & Shadcn UI**: Utility-first styling and a library of pre-built React components (tables, date pickers, cards) speed up development and enforce visual consistency.
- **Next-themes**: Manages light and dark mode by toggling CSS classes at the root level.

### 1.2 How It Scales, Stays Maintainable, and Performs
- **Scalability**: File-based routing and modular API routes (`/app/api/scan`, `/app/api/auth`) keep features isolated. Adding new report pages or API endpoints is straightforward.
- **Maintainability**: TypeScript types and a clear folder structure (`app/`, `components/ui/`, `lib/`) make it easy to locate and update code. Linting and formatting tools enforce a consistent style.
- **Performance**: Server components fetch and render data on the server, reducing client bundle size. Code splitting and dynamic imports ensure only needed code is sent to the browser.

## 2. Design Principles

### 2.1 Usability
- Clear call-to-actions (e.g., “Generate Report,” “Scan Now”).
- Logical workflows: sign-in → dashboard → report filters → detail view.
- Consistent component behavior (buttons, forms, tables).

### 2.2 Accessibility
- Semantic HTML (e.g., `<nav>`, `<main>`, `<table>`).
- ARIA roles and labels on interactive elements.
- Keyboard navigation support (focus outlines, skip links).
- Sufficient color contrast for text and UI elements.

### 2.3 Responsiveness
- Mobile-first breakpoints defined in Tailwind (`sm`, `md`, `lg`, `xl`).
- Flexible grids and fluid containers for tables and charts.
- Collapsible side navigation on narrow screens.

## 3. Styling and Theming

### 3.1 Styling Approach
- **Utility-First with Tailwind CSS**: Write classes directly in JSX for margin, padding, typography, colors, and responsive rules.
- **Shadcn UI**: Use pre-built, accessible components and customize them via Tailwind’s theming hooks.

### 3.2 Theming
- **Light/Dark Modes**: Controlled by Next-themes. Toggle stored in local storage.
- CSS classes `dark:` prefix switch colors and backgrounds seamlessly.

### 3.3 Visual Style
- **Design Style**: Modern flat design with subtle glassmorphism on key dashboard cards. Clean lines, minimal shadows, and smooth transitions.

### 3.4 Color Palette
- Primary: #4F46E5 (Indigo 600)
- Secondary: #10B981 (Emerald 500)
- Accent: #F59E0B (Amber 500)
- Background Light: #F3F4F6 (Gray 100)
- Background Dark: #1F2937 (Gray 800)
- Text Light: #111827 (Gray 900)
- Text Dark: #F9FAFB (Gray 50)
- Border: #E5E7EB (Gray 200)

### 3.5 Typography
- **Font Family**: “Inter”, system-ui, sans-serif
- **Base Sizes**: 16px for body, scale up to 24px for headings. Use Tailwind’s `text-base`, `text-lg`, `text-xl`, `text-2xl` classes.

## 4. Component Structure

### 4.1 Folder Organization
- **app/**: Page and layout files using the App Router.
- **components/ui/**: Reusable UI atoms and molecules (Button, Input, Table, Card).
- **components/**: Feature-specific components (DailyReportTable, StudentSearch).
- **lib/**: Utility functions (date formatting, attendance status logic).

### 4.2 Reusability and Maintainability
- Build small, focused components (single responsibility).
- Pass data via props; avoid deep prop drilling by using React Context sparingly (e.g., theme).
- Organize by feature or domain to keep related files together.

## 5. State Management

### 5.1 Data Fetching & Caching
- **TanStack Query (React Query)**: Handles server state, caching, background updates, and optimistic updates. Excellent for report data and live scan updates.

### 5.2 Global UI State
- **Next-themes**: Manages theme state.
- **React Context**: Used sparingly for small bits of global state (e.g., sidebar open/closed). Avoid bloating; prefer component-level state where possible.

## 6. Routing and Navigation

- **File-Based Routing**: Next.js App Router interprets `app/dashboard/daily/page.tsx` as `/dashboard/daily`.
- **Dynamic Routes**: `app/dashboard/student/[id]/page.tsx` allows viewing a specific student’s history.
- **Protected Routes**: Use Next.js middleware or `getServerSideProps` in server components to check authentication via Better Auth. Redirect unauthorized users to `/sign-in`.
- **Navigation Components**: SideNav and TopNav in `components/ui/` provide links to daily, monthly, and semesterly reports.

## 7. Performance Optimization

- **Server Components**: Fetch and render large datasets on the server, reducing client bundle size.
- **Code Splitting**: Use dynamic imports (`next/dynamic`) for heavy components (charts, date pickers).
- **Lazy Loading**: Images and charts loaded only when scrolled into view.
- **Asset Optimization**: Tailwind’s JIT purge removes unused CSS. Next.js Image component optimizes images automatically.
- **API Caching**: React Query caches responses and refetches in the background for fresh data.

## 8. Testing and Quality Assurance

### 8.1 Linting and Formatting
- **ESLint** with TypeScript plugin: Enforces code consistency and catches errors early.
- **Prettier**: Auto-formats code on save or pre-commit hooks.

### 8.2 Unit and Integration Tests
- **Jest + React Testing Library**: Test component rendering, utility functions (e.g., attendance status logic), and API client code.
- **MSW (Mock Service Worker)**: Mock API responses for integration tests.

### 8.3 End-to-End Tests
- **Playwright** (or Cypress): Automate flows like sign-in → select date → view report → verify table data.
- Run E2E tests on every pull request via GitHub Actions.

## 9. Conclusion and Summary

This document outlines a clear, modular frontend setup built on Next.js 15, React 19, and TypeScript. By adhering to these guidelines—and leveraging Tailwind CSS, Shadcn UI, React Query, and Next-themes—you ensure a scalable, maintainable, and high-performing administration portal. Accessibility, responsive design, and thorough testing guarantee a robust user experience. Following these standards will keep the codebase organized, accelerate feature development, and help deliver a reliable Automated Student Attendance System.