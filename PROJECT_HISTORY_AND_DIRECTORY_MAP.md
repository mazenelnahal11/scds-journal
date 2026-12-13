# SCDS Journal — Project History & Directory Map

**School of Computing and Data Science (SCDS) — Badya University**  
*Authoritative Documentation & Technical Architecture Dossier*

---

## Table of Contents
1. [Executive Summary & Technology Stack](#1-executive-summary--technology-stack)
2. [Chronological Project History & Key Milestones](#2-chronological-project-history--key-milestones)
   - [Phase 1: Foundation & Academic Workflow (Milestones 1–6)](#phase-1-foundation--academic-workflow-milestones-16)
   - [Phase 2: Authentication Hardening & Password Recovery](#phase-2-authentication-hardening--password-recovery)
   - [Phase 3: Essential Production Features (Analytics & Automated Reminders)](#phase-3-essential-production-features-analytics--automated-reminders)
   - [Phase 4: Standalone Production Packaging & IT Handoff](#phase-4-standalone-production-packaging--it-handoff)
   - [Phase 5: Microsoft SQL Server Migration](#phase-5-microsoft-sql-server-migration)
   - [Phase 6: Production Bug Resolution & Deployment Hardening](#phase-6-production-bug-resolution--deployment-hardening)
   - [Phase 7: Visual Design Overhaul & "Current Issue" Architecture](#phase-7-visual-design-overhaul--current-issue-architecture)
3. [Comprehensive Directory Map & File Architecture](#3-comprehensive-directory-map--file-architecture)
   - [Root Configuration & Operational Scripts](#31-root-configuration--operational-scripts)
   - [Application Layer (`/app`)](#32-application-layer-app)
   - [Component Library (`/components`)](#33-component-library-components)
   - [Core Libraries & Shared Infrastructure (`/lib`)](#34-core-libraries--shared-infrastructure-lib)
   - [Backend & API Layer (`/server`)](#35-backend--api-layer-server)
   - [Database & ORM (`/prisma`)](#36-database--orm-prisma)
   - [Production Deployment Package (`/deployment-package`)](#37-production-deployment-package-deployment-package)
   - [Static Assets (`/public`) & Documentation (`/documentation`)](#38-static-assets-public--documentation-documentation)
4. [Database Schema & Data Model Reference](#4-database-schema--data-model-reference)
5. [Production Deployment & Run Guide](#5-production-deployment--run-guide)

---

## 1. Executive Summary & Technology Stack

The **SCDS Journal** platform is an end-to-end, open-access academic publishing and manuscript management system created for the School of Computing and Data Science at Badya University. It models the entire lifecycle of scholarly research: author submission, double-blind peer review, multi-role editorial queues, automated deadline reminders, issue compilation, DOI assignment, and open-access web publication.

### Core Technology Stack
| Layer | Technology | Details |
|---|---|---|
| **Frontend Framework** | Next.js 14.2.35 (App Router) | React Server Components (RSC), Client Components, Dynamic routes |
| **API Architecture** | tRPC v11 + TanStack React Query | End-to-end type safety between client and server without code generation |
| **Database & ORM** | Microsoft SQL Server + Prisma ORM 5.22 | Enterprise SQL Server schema with JSON string compatibility helpers |
| **Authentication** | NextAuth.js v5 (Auth.js Beta) | JWT-based sessions, credential authentication, role-based access control (RBAC), `trustHost` support |
| **Styling & Animation** | Tailwind CSS + Framer Motion | Custom gallery-editorial design system ("The Digital Curator"), custom SVG filters, mesh gradients |
| **Object Storage** | AWS S3 SDK (v3) | Presigned upload/download URLs compatible with AWS S3 and MinIO |
| **Email Delivery** | Resend API | HTML academic email templates with security tokens |
| **Deployment Engine** | Next.js Standalone Build | Self-contained Node.js server packaged for Windows Server & IIS |

---

## 2. Chronological Project History & Key Milestones

### Phase 1: Foundation & Academic Workflow (Milestones 1–6)
* **Domain Modeling**: Created comprehensive relational schema for academic publishing: `User`, `ResearchCluster`, `Volume`, `Issue`, `Submission`, `SubmissionAuthor`, `Revision`, `Review`, `SubmissionEvent`, `Article`, `ArticleAuthor`, and `Citation`.
* **Six Institutional Roles**: Implemented RBAC covering `VISITOR`, `AUTHOR`, `REVIEWER`, `SECTION_EDITOR`, `EDITOR_IN_CHIEF`, and `ADMIN`.
* **Double-Blind Peer Review**: Built security checks into `server/routers/submissions.ts` and `server/routers/reviews.ts` ensuring author identity and reviewer identity remain confidential during evaluation cycles.
* **Direct-to-Storage Architecture**: Implemented presigned S3 URLs (`lib/storage.ts`) enabling clients to upload large PDF manuscripts and supplementary files directly to S3/MinIO without burdening the application server.
* **Editorial Queue**: Created interactive dashboards for Section Editors and the Editor-in-Chief to assign reviewers, track review rounds, request revisions, and issue accept/reject decisions.

### Phase 2: Authentication Hardening & Password Recovery
* **User Request**: User requested a real, fully-functional forgot password feature with UI, backend logic, and email verification.
* **Token Architecture**: Built `requestPasswordReset` and `resetPassword` mutations in `server/routers/auth.ts` generating cryptographically secure 32-byte hex tokens stored in `VerificationToken` with a 1-hour expiration window.
* **Rate Limiting Engine**: Implemented in-memory rate limiting (`lib/rate-limit.ts`) enforcing:
  - Max 3 registrations per hour per domain.
  - Max 3 password reset requests per hour per email.
  - Max 5 failed login attempts per 15 minutes.
* **Email Notification**: Automated academic HTML notification dispatch via Resend API (`lib/email.ts`).
* **Frontend Interfaces**: Added `/auth/forgot-password` and `/auth/reset-password` views with input validation, zero-trust response handling, and token expiry alerts.

### Phase 3: Essential Production Features (Analytics & Automated Reminders)
* **Audit of Missing Essentials**: Identified two crucial features required for institutional operation: real-time operational analytics and automated review reminders.
* **Live Analytics Dashboard (`/dashboard/admin/analytics`)**:
  - Engineered `server/routers/admin.ts` using native Prisma aggregations (`groupBy`, `aggregate`, `count`).
  - Calculates average reviewer turnaround time in days from completion timestamps.
  - Aggregates submissions by editorial status, active user counts by institutional role, and article metrics (views, downloads, citations).
  - Built custom auto-scaling native CSS/Tailwind charting interface avoiding external bloated dependencies.
* **Automated Reminders Engine (`/api/cron/reminders`)**:
  - Added `lastRemindedAt` field to `Review` model in Prisma schema for strict idempotency.
  - Built protected Next.js Route Handler querying:
    1. Pending review invitations older than 5 days.
    2. Accepted reviews due within 3 days or overdue.
  - Dispatches personalized HTML reminder emails and updates `lastRemindedAt` timestamp to prevent duplicate notifications.
  - Secured endpoint via `Bearer ${CRON_SECRET}` authentication.

### Phase 4: Standalone Production Packaging & IT Handoff
* **Standalone Build Pipeline**: Authored PowerShell automation (`package-standalone.ps1`) to compile Next.js into a self-contained production bundle (`deployment-package/scds-app`).
* **Initial Deployment Attempt**: Provided package to Badya University IT department for hosting on Windows Server behind IIS.
* **IT Environment Discovery**: IT reported connection failures on `localhost:1433`. Assessment revealed the university infrastructure runs **Microsoft SQL Server**, whereas the application was originally configured for PostgreSQL.

### Phase 5: Microsoft SQL Server Migration
* **Prisma Re-platforming**: Switched `datasource db` provider in `prisma/schema.prisma` from `postgresql` to `sqlserver`.
* **Array-to-JSON Serialization Engine**: SQL Server does not support native PostgreSQL array types (`String[]`). Created `lib/sql-helpers.ts` with:
  - `toJsonArray(arr)`: Serializes JavaScript arrays to JSON strings in `NVarChar(Max)` columns (`keywords`, `supplementaryUrls`, `expertise`, `guestEditors`).
  - `parseJsonArray(str)`: Safely deserializes JSON strings back to arrays with fallback parsing for legacy comma-separated values.
  - `toJsonString(obj)` / `parseJsonObject(str)`: Stores JSON payloads (`scores`, `metadata`).
* **Schema Sanitization**:
  - Removed PostgreSQL-specific `Unsupported("tsvector")` types.
  - Adjusted foreign key constraint rules to prevent SQL Server cyclical cascade errors (`onDelete: NoAction`, `onUpdate: NoAction`).
* **Direct T-SQL DDL Script**: Generated `deployment-package/database-schema.sql` via `prisma migrate diff --from-empty` enabling the IT department to execute one-click schema creation directly in SQL Server Management Studio (SSMS).
* **Removed Obsolete PL/pgSQL**: Deprecated and detached `prisma/full-text-search.sql` from docker compose.

### Phase 6: Production Bug Resolution & Deployment Hardening
A deep audit and live deployment simulation revealed several runtime failure points, which were systematically resolved:

1. **Missing CSS / Static Assets in Standalone**:
   - *Problem*: Standalone Next.js does not copy `.next/static` or `public` by default, resulting in unstyled HTML.
   - *Fix*: `package-standalone.ps1` was enhanced to explicitly copy `.next/static` into `scds-app/.next/static` and `public` into `scds-app/public`.
2. **Next.js Standalone `.env` Loading Bug**:
   - *Problem*: Standalone Next.js `server.js` assumes environment variables are injected by the host OS process. When IT placed `.env` in `scds-app`, `DATABASE_URL` resolved to an empty string, causing a Prisma initialization crash.
   - *Fix*: Patched `server.js` with `@next/env` `loadEnvConfig(__dirname)` to automatically load `.env` and `.env.production` on startup.
3. **NextAuth v5 `UntrustedHost` Crash**:
   - *Problem*: Requests accessing the server via IP address (`http://10.10.96.8:3000`) or IIS reverse proxy were rejected by NextAuth with `UntrustedHost`.
   - *Fix*: Injected `trustHost: true` into `lib/auth.ts` and set `AUTH_TRUST_HOST=true` in the production environment template.
4. **PostgreSQL-Specific Query Operators**:
   - *Problem*: `server/routers/articles.ts` contained `hasSome: [query]` and `mode: "insensitive"`, which are unsupported by Prisma on SQL Server.
   - *Fix*: Replaced `hasSome` with `{ contains: query }` on the JSON string and removed `mode: "insensitive"` (SQL Server collations are case-insensitive by default).
5. **Database Disconnect Resilience (Zero 500 Crashes)**:
   - *Problem*: If the database was temporarily offline or unreachable, server-side data fetching on public pages threw unhandled rejections, triggering Next.js error boundaries ("System Exception").
   - *Fix*: Wrapped queries in `app/(public)/page.tsx` and `app/(public)/about/page.tsx` with resilient `try/catch` handlers and default cluster fallbacks, guaranteeing continuous page rendering.

### Phase 7: Visual Design Overhaul & "Current Issue" Architecture
* **404 Route Resolution**: Identified that navigation links to `/issue/current` were missing public page routes. Created:
  - `app/(public)/issue/current/page.tsx`: Full Table of Contents for the active volume/issue, article metadata, DOI badges, PDF download links, and issue archive sidebar.
  - `app/(public)/issue/[id]/page.tsx`: Dynamic archive viewer for past issues.
* **Visual & Aesthetic Upgrade**: Overhauled `app/(public)/page.tsx` and `app/globals.css`:
  - **Atmospheric Hero**: Deep sapphire background with dual-tone radial mesh gradient (`.hero-mesh-gradient`), geometric grid texture (`.pattern-grid`), and metallic copper typography (`.copper-gradient-text`).
  - **Interactive Live Search Bar**: Integrated into the hero with instant shortcut topic filters.
  - **Academic Trust Indicators**: Visual assurance badges for Double-Blind Review, Open Access (CC-BY 4.0), Crossref DOI Minting, and 21-Day Decision Targets.
  - **Journal Impact Figures Bar**: 4 stat cards displaying university affiliation, research clusters, open-access licensing, and turnaround speed.
  - **Bento-Style Research Clusters**: Domain cards with keyword tags, custom iconography, and hover micro-interactions.
  - **4-Step Publication Journey**: Visual workflow timeline guiding prospective authors from online submission through DOI minting.
  - **Modernized Article Cards**: Elevated card styling (`.card-academic`), featured paper tags, author listing, reading metrics, and action links.

---

## 3. Comprehensive Directory Map & File Architecture

```
scds-journal/
│
├── .env                                  # Active environment variables (DB, Auth, S3, Email)
├── .env.example                          # Reference environment variables template
├── .eslintrc.json                        # ESLint configuration
├── .gitignore                            # Git exclusion rules
├── Dockerfile                            # Container definition for multi-stage Docker builds
├── docker-compose.yml                    # Local developer services (PostgreSQL, MinIO)
├── docker-compose.prod.yml               # Production container orchestration
├── IT_INSTRUCTIONS.txt                   # Deployment guide for university IT department
├── next.config.mjs                       # Next.js build configuration (standalone output enabled)
├── next-env.d.ts                         # Next.js TypeScript definitions
├── package.json                          # Project dependencies, scripts, and engine specs
├── package-lock.json                     # Deterministic dependency lockfile
├── package-standalone.ps1                # Automated compilation, asset injection & packaging script
├── postcss.config.mjs                    # PostCSS configuration for Tailwind
├── PROJECT_GUIDE.md                      # Comprehensive developer and workflow handbook
├── PROJECT_HISTORY_AND_DIRECTORY_MAP.md  # This document: complete project history & directory map
├── README.md                             # High-level repository introduction
├── tailwind.config.ts                    # Design system color tokens, typography & spacing
├── tsconfig.json                         # TypeScript compiler options and path aliases (@/*)
│
├── app/                                  # Next.js 14 App Router Directory
│   ├── layout.tsx                        # Root layout wrapping all pages with providers and fonts
│   ├── loading.tsx                       # Root Suspense loading boundary
│   ├── error.tsx                         # Global error boundary ("System Exception" UI)
│   ├── not-found.tsx                     # 404 handler page
│   ├── globals.css                       # Design system CSS, tokens, mesh gradients & cards
│   ├── providers.tsx                     # Client providers (tRPC React Query, NextAuth Session)
│   ├── robots.ts                         # Search engine crawler directive generator
│   ├── sitemap.ts                        # XML sitemap generator for published articles
│   ├── favicon.ico                       # Journal browser icon
│   │
│   ├── (auth)/                           # Route Group: Authentication Pages (clean minimalist layout)
│   │   ├── layout.tsx                    # Two-column branded authentication layout
│   │   └── auth/
│   │       ├── login/page.tsx            # Sign-in page with credential & rate-limit handling
│   │       ├── register/page.tsx         # User registration with email verification dispatch
│   │       ├── forgot-password/page.tsx  # Password reset request submission
│   │       ├── reset-password/page.tsx   # Password reset token validation & password update
│   │       └── verify-email/page.tsx     # One-click email verification confirmation
│   │
│   ├── (dashboard)/                      # Route Group: Role-Protected Management Dashboards
│   │   ├── layout.tsx                    # Sidebar + Topbar administrative navigation frame
│   │   ├── loading.tsx                   # Dashboard-scoped loading skeleton
│   │   ├── error.tsx                     # Dashboard error boundary
│   │   ├── components/
│   │   │   ├── mobile-nav.tsx            # Responsive mobile drawer navigation
│   │   │   └── sign-out-button.tsx       # Secure session termination control
│   │   └── dashboard/
│   │       ├── page.tsx                  # Role-aware dashboard dispatcher (Author/Editor/Reviewer/Admin)
│   │       ├── submit/page.tsx           # Multi-step manuscript submission form with S3 upload
│   │       ├── submissions/
│   │       │   ├── page.tsx              # Author manuscript tracking list
│   │       │   ├── error.tsx             # Submission-specific error handler
│   │       │   └── [id]/page.tsx         # Detailed submission status, timeline & blind reviews
│   │       ├── reviews/
│   │       │   ├── page.tsx              # Reviewer queue of assigned manuscripts
│   │       │   ├── error.tsx             # Reviewer error handler
│   │       │   ├── invite/page.tsx       # Invitation acceptance/rejection response interface
│   │       │   └── [id]/page.tsx         # Rubric evaluation & score submission form
│   │       ├── editorial/
│   │       │   ├── page.tsx              # Editorial queue filtered by cluster and status
│   │       │   ├── error.tsx             # Editorial error handler
│   │       │   ├── [id]/page.tsx         # Submission decision panel & reviewer assignment modal
│   │       │   └── [id]/publish/page.tsx # Article publication, DOI minting & issue assignment
│   │       └── admin/
│   │           ├── page.tsx              # User role management, promotion & account deletion
│   │           └── analytics/page.tsx    # Live operational analytics & turnaround metrics
│   │
│   ├── (public)/                         # Route Group: Public Facing Journal Web Interface
│   │   ├── layout.tsx                    # Public layout wrapping Navbar and Footer
│   │   ├── loading.tsx                   # Public view loading skeleton
│   │   ├── template.tsx                  # Framer Motion page transition wrapper
│   │   ├── page.tsx                      # Modernized Homepage (Hero, Search, Metrics, Bento, Workflow)
│   │   ├── about/page.tsx                # Journal scope, editorial board & Badya leadership
│   │   ├── browse/page.tsx               # Article catalog with cluster filters & search
│   │   ├── guidelines/page.tsx           # Author submission guide, formatting & ethical standards
│   │   ├── article/
│   │   │   └── [...doi]/
│   │   │       ├── page.tsx              # Full article view, abstract, citations & PDF viewer
│   │   │       └── ArticleActions.tsx    # Client interactive buttons (citation copy, share, download)
│   │   └── issue/
│   │       ├── current/page.tsx          # Current Issue Table of Contents & editorial metadata
│   │       └── [id]/page.tsx             # Historical issue archive viewer
│   │
│   └── api/                              # Route Handlers & Integration Endpoints
│       ├── auth/[...nextauth]/route.ts   # NextAuth authentication API route
│       ├── cron/reminders/route.ts       # Automated reminder daemon for pending/overdue reviews
│       ├── download/route.ts             # PDF download counter incrementor & S3 stream proxy
│       └── trpc/[trpc]/route.ts          # Main tRPC HTTP endpoint proxying client requests
│
├── components/                           # Reusable UI & Layout Components
│   ├── article-card.tsx                  # Standardized academic article card with metrics
│   ├── layout/
│   │   ├── navbar.tsx                    # Responsive navigation bar with scroll detection & auth state
│   │   └── footer.tsx                    # Institutional footer with Badya links & copyright
│   └── ui/
│       └── animations.tsx                # Framer Motion fade-in and scale-in primitives
│
├── lib/                                  # Core Shared Libraries, Singletons & Helpers
│   ├── auth.ts                           # NextAuth v5 configuration, credentials provider, trustHost
│   ├── db.ts                             # PrismaClient singleton with connection caching
│   ├── email.ts                          # Resend API driver & branded academic HTML templates
│   ├── rate-limit.ts                     # In-memory sliding window rate limiter
│   ├── sql-helpers.ts                    # SQL Server array/JSON serialization (`toJsonArray`, `parseJsonArray`)
│   ├── storage.ts                        # S3/MinIO client, presigned URL generators & S3 keys
│   ├── trpc.ts                           # tRPC client-side hooks and proxy configuration
│   ├── utils.ts                          # General utility helpers (cn class merge)
│   └── validations/
│       └── auth.ts                       # Zod validation schemas for login, register, password reset
│
├── server/                               # Backend Application Logic (tRPC)
│   ├── index.ts                          # Main app router combining all domain routers
│   ├── trpc.ts                           # Context creation, procedure definitions, RBAC middlewares
│   └── routers/
│       ├── admin.ts                      # Admin analytics metrics aggregations
│       ├── articles.ts                   # Article queries, full-text search, view/download counters
│       ├── auth.ts                       # Register, verify email, forgot/reset password procedures
│       ├── clusters.ts                   # Research cluster queries and metadata
│       ├── editorial.ts                  # Editorial queue, reviewer assignment, decision letters, publishing
│       ├── issues.ts                     # Volume and issue retrieval queries
│       ├── reviews.ts                    # Reviewer assignments, scores submission, invitation responses
│       ├── submissions.ts                # Manuscript creation, revision upload, status tracking, blind review
│       └── users.ts                      # User profile queries, ORCID linking, role management, user deletion
│
├── prisma/                               # Database Definition & Seeding
│   ├── schema.prisma                     # Prisma schema configured for Microsoft SQL Server (`sqlserver`)
│   ├── seed.ts                           # Comprehensive seed script creating roles, clusters, issues, articles
│   └── full-text-search.sql              # (Legacy PostgreSQL PL/pgSQL script, kept for reference)
│
├── deployment-package/                   # Self-Contained Production Package (For University IT)
│   ├── IT_INSTRUCTIONS.txt               # Plain English deployment instructions
│   ├── database-schema.sql               # Pure T-SQL schema creation script (SSMS ready)
│   ├── prisma/                           # Schema and seed scripts for optional CLI usage
│   │   ├── schema.prisma
│   │   └── seed.ts
│   └── scds-app/                         # Standalone Next.js production server
│       ├── server.js                     # Patched entry point with automatic @next/env loading
│       ├── .env                          # Production configuration file
│       ├── .env.production               # Production configuration template
│       ├── package.json                  # Standalone package metadata
│       ├── public/                       # Injected static brand and faculty images
│       ├── .next/                        # Compiled production server bundles
│       │   ├── server/                   # Server-rendered pages and tRPC routes
│       │   └── static/                   # Injected CSS styles, chunks, and fonts
│       └── node_modules/                 # Traced minimal production dependencies
│
├── public/                               # Static Web Assets
│   └── images/
│       ├── brand/
│       │   └── badya-logo.png            # Official Badya University emblem
│       └── people/
│           ├── mohamed-khafagy.png       # Dr. Mohamed Khafagy (Editor-in-Chief / Dean)
│           ├── amal-fouad.png            # Editorial Board Member
│           ├── amira-gaber.png           # Editorial Board Member
│           ├── ashraf-deraz.png          # Editorial Board Member
│           └── marwa-el-anany.png        # Editorial Board Member
│
├── scripts/                              # Developer Utilities
│   ├── admin-utils.ts                    # Administrative data manipulation scripts
│   └── purge-placeholders.ts             # Maintenance cleanup script
│
└── documentation/                        # Comprehensive Architecture Documentation
    ├── API.md                            # tRPC API specifications and contract reference
    ├── ARCHITECTURE.md                   # System component and data flow diagrams
    ├── CONTRIBUTING.md                   # Coding standards, PR guidelines, git conventions
    ├── DATABASE.md                       # Data dictionary and entity relationships
    ├── DEPLOYMENT.md                     # Production deployment architectures
    ├── ENVIRONMENT.md                    # Environment variables documentation
    ├── README.md                         # Documentation index
    ├── SECURITY.md                       # Threat model, rate limiting, and RBAC policies
    ├── SETUP.md                          # Local development environment walkthrough
    └── TROUBLESHOOTING.md                # Diagnostic guide for common deployment errors
```

---

## 4. Database Schema & Data Model Reference

The database runs on **Microsoft SQL Server** via the Prisma `sqlserver` provider.

```mermaid
erDiagram
    User ||--o{ Submission : "submits"
    User ||--o{ Review : "reviews"
    User ||--o{ SectionEditorArea : "manages"
    User ||--o{ Account : "owns"
    User ||--o{ Session : "holds"
    
    ResearchCluster ||--o{ Submission : "categorizes"
    ResearchCluster ||--o{ Article : "indexes"
    ResearchCluster ||--o{ SectionEditorArea : "assigned to"
    
    Volume ||--o{ Issue : "contains"
    Issue ||--o{ Article : "publishes"
    
    Submission ||--|| Article : "yields"
    Submission ||--o{ SubmissionAuthor : "lists"
    Submission ||--o{ Revision : "versions"
    Submission ||--o{ Review : "evaluated by"
    Submission ||--o{ SubmissionEvent : "logs"
    
    Article ||--o{ ArticleAuthor : "credits"
    Article ||--o{ Citation : "cites"
```

### Model Summary
| Model | Primary Purpose | SQL Server Type Adaptations |
|---|---|---|
| **`User`** | Stores system accounts, roles, hashed passwords, ORCID IDs, affiliations | `role`: `NVarChar(1000)` with default `'AUTHOR'`; `bio`: `NVarChar(Max)` |
| **`ResearchCluster`** | Core academic disciplines (e.g. AI/ML, Cybersecurity, Data Science) | Unique slugs and names; ordered display via `sortOrder` |
| **`Volume`** | Academic publication volume (e.g., Volume 1, 2026) | Unique integer `number` |
| **`Issue`** | Periodic journal issues compiled under a volume | Unique composite index on `[volumeId, number]` |
| **`Submission`** | Author manuscript records tracking lifecycle from draft to publication | `keywords`, `supplementaryUrls`: `NVarChar(Max)` storing serialized JSON arrays |
| **`SubmissionAuthor`** | Co-authors credited on a manuscript submission | Linked to optional `User` or explicit name/email; `NoAction` FK constraints |
| **`Revision`** | Iterative drafts submitted in response to editorial feedback | Version numbering (`v1`, `v2`, etc.) linked to S3 manuscript keys |
| **`Review`** | Double-blind evaluation records, reviewer invitations, scores, comments | `scores`: `NVarChar(Max)` JSON payload; `lastRemindedAt`: `DateTime?` for cron |
| **`SubmissionEvent`** | Audit trail of all actions on a manuscript (submission, decisions, assignments) | `metadata`: `NVarChar(Max)` JSON string storing event context |
| **`Article`** | Published scholarly article with DOI, citations, and engagement metrics | `doi`: unique index; `keywords`: `NVarChar(Max)` JSON string |
| **`ArticleAuthor`** | Formal author credits displayed on the published article | Ordered author list (`order` integer) |
| **`Citation`** | Parsed academic bibliographic references belonging to an article | `raw`: `NVarChar(Max)` string |
| **`EditorialBoardMember`** | Public editorial board roster members and credentials | `expertise`: `NVarChar(Max)` JSON array |
| **`SectionEditorArea`** | Assignment of section editors to specific research clusters | Composite unique constraint on `[userId, clusterId]` |
| **`Announcement`** | Public journal news announcements and call for papers | Standard temporal flags (`publishedAt`, `expiresAt`) |
| **`CallForPapers`** | Special issue announcement banners and guest editors | `guestEditors`: `NVarChar(Max)` JSON string |
| **`Account` / `Session`** | NextAuth OAuth accounts and active user sessions | Standard NextAuth Auth.js models |
| **`VerificationToken`** | Cryptographic tokens for email verification and password reset | 32-byte secure tokens with composite unique key on `[identifier, token]` |

---

## 5. Production Deployment & Run Guide

### Option 1: Standalone Windows Server / IIS Deployment (Recommended)
The standalone package located in `deployment-package` is completely self-contained and pre-configured.

1. **Database Setup in SSMS**:
   - Open **SQL Server Management Studio (SSMS)**.
   - Connect to the SQL Server instance.
   - Create a blank database: `CREATE DATABASE scds_journal;`.
   - Open `deployment-package/database-schema.sql` and execute the script against `scds_journal`. All tables, unique constraints, and foreign keys will be created instantly.
2. **Environment Configuration**:
   - In `deployment-package/scds-app`, open `.env`.
   - Confirm your connection string:
     ```env
     DATABASE_URL="sqlserver://localhost:1433;database=scds_journal;user=sa;password=YourStrongPassword;encrypt=true;trustServerCertificate=true;"
     NEXTAUTH_SECRET="your_32_character_random_secret"
     NEXTAUTH_URL="http://your-server-ip-or-domain:3000"
     NEXT_PUBLIC_APP_URL="http://your-server-ip-or-domain:3000"
     AUTH_TRUST_HOST=true
     ```
3. **Start the Application**:
   - Open PowerShell or Command Prompt in `deployment-package/scds-app`.
   - Run:
     ```bash
     node server.js
     ```
   - The application will automatically load `.env` via `@next/env` and start listening on port `3000`.
   - To manage as a background Windows service, use **PM2** (`pm2 start server.js --name "scds-journal"`) or configure an IIS reverse proxy with **iisnode**.

### Option 2: Local Development Execution
1. Install dependencies: `npm install`
2. Ensure `.env` is configured with a valid `DATABASE_URL`.
3. Validate and sync schema:
   ```bash
   npx prisma validate
   npx prisma generate
   ```
4. Seed demo data (optional):
   ```bash
   npx tsx prisma/seed.ts
   ```
5. Launch development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

### Default Seed Account Credentials
When using `prisma/seed.ts`, the following accounts are initialized with password: `password123`:
- **System Administrator**: `admin@badyauni.edu.eg`
- **Editor-in-Chief**: `eic@badyauni.edu.eg`
- **Section Editor**: `editor@badyauni.edu.eg`
- **Peer Reviewer**: `reviewer@badyauni.edu.eg`
- **Author**: `author@badyauni.edu.eg`

---
*Document generated on October 14, 2026. Maintained by the SCDS Journal Engineering Team.*
