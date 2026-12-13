# 📚 SCDS Journal — Complete Project Guide

> **Deployment update:** The application now uses SQL Server. Read [DEPLOYMENT_READINESS.md](DEPLOYMENT_READINESS.md) for current setup, security/workflow rules, migrations, scheduling, and validation status. Historical setup instructions below should be read with that update.

> **Presentation update:** The current app uses patched Next.js 15 and React 19, bundles its fonts locally, and presents AI citation auditing as a research concept. Read [TEST_CASES.md](TEST_CASES.md) for the local setup, test commands and presentation walkthrough.

Welcome to the definitive guide for the **SCDS Journal** platform. This document serves as a comprehensive resource for developers, editors, and administrators, covering everything from the technical architecture to the end-user functional workflows.

---

## 📖 Table of Contents
1.  [**Project Overview**](#-project-overview)
2.  [**Technical Architecture**](#-technical-architecture)
3.  [**Developer Walkthrough**](#-developer-walkthrough)
4.  [**Database & Data Model**](#-database--data-model)
5.  [**User Guide (By Role)**](#-user-guide-by-role)
6.  [**Workflow Lifecycle**](#-workflow-lifecycle)
7.  [**Deployment & Infrastructure**](#-deployment--infrastructure)

---

## 🌟 Project Overview

**SCDS Journal** is a state-of-the-art, peer-reviewed academic manuscript management system designed for the **School of Computing and Data Science (SCDS)** at Badya University.

### Core Objectives:
- **Streamlined Submission**: Provide authors with a modern, intuitive interface for manuscript submission.
- **Rigorous Peer Review**: Facilitate double-blind peer review with automated invitations and scoring.
- **Editorial Efficiency**: Enable editors to manage high volumes of submissions with research cluster filtering.
- **Professional Publication**: Generate DOI-ready articles and manage digital issues.

---

## 🏗️ Technical Architecture

The platform is built on the **T3 Stack** philosophy: end-to-end typesafety and high-performance developer experience.

### The Stack:
- **Frontend**: [Next.js 14](https://nextjs.org/) (App Router)
- **API**: [tRPC v11](https://trpc.io/) (E2E Typesafety)
- **Database**: [Microsoft SQL Server](https://www.postgresql.org/) via [Prisma ORM](https://www.prisma.io/)
- **Authentication**: [NextAuth.js v5](https://authjs.dev/) (Beta 25)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) & [Framer Motion](https://www.framer.com/motion/)
- **Storage**: [AWS S3 SDK](https://aws.amazon.com/s3/) (S3/MinIO compatible)
- **Email**: University SMTP / Microsoft 365

### Component Architecture:
```mermaid
graph TD
    Client[Next.js Client Components] -->|tRPC Queries/Mutations| Server[tRPC API Layer]
    Server -->|Prisma Client| DB[(SQL Server)]
    Server -->|Presigned URLs| S3[S3/MinIO Storage]
    Server -->|SMTP/API| Email[University SMTP]
    Auth[NextAuth.js] --- Server
```

---

## 🛠️ Developer Walkthrough

This section provides a guide for getting the environment up and running and understanding the codebase.

### 1. Local Setup
1.  **Clone & Install**:
    ```bash
    git clone <repo-url>
    cd scds-journal
    npm install
    ```
2.  **Infrastructure**:
    Start the local PostgreSQL and MinIO services:
    ```bash
    docker-compose up -d
    ```
3.  **Environment**:
    Copy `.env.example` to `.env`. The default values in `.env.example` are pre-configured for the local Docker setup.
4.  **Database Sync**:
    ```bash
    npx prisma db push
    npx prisma db seed
    ```
5.  **Run**:
    ```bash
    npm run dev
    ```

### 2. Folder Structure
- `/app`: routes, layouts, and page-level components.
- `/server/routers`: tRPC router definitions (the "Backend").
- `/prisma`: Schema definition and seed scripts.
- `/lib`: Singleton instances (db.ts, auth.ts) and shared utilities (storage.ts, email.ts).
- `/components`: Atomistic UI components (Button, Input, Modal).

### 3. Key Patterns
- **Adding an API endpoint**: Define a procedure in `/server/routers`, then export it in `root.ts`.
- **Database Changes**: Modify `prisma/schema.prisma`, then run `npx prisma db push` (dev) or `npx prisma migrate dev` (stable).
- **File Uploads**: We use **Presigned URLs**. The server generates a unique S3 link, and the client uploads directly to the storage provider, reducing server load.

---

## 🗄️ Database & Data Model

The data model is designed for strict traceability and historical logging.

### Core Entities:
```mermaid
erDiagram
    USER ||--o{ SUBMISSION : "submits"
    USER ||--o{ REVIEW : "performs"
    SUBMISSION ||--o{ REVIEW : "has"
    SUBMISSION ||--o{ REVISION : "contains"
    SUBMISSION ||--o{ SUBMISSION_EVENT : "logs"
    SUBMISSION ||--o| ARTICLE : "becomes"
    ISSUE ||--o{ ARTICLE : "contains"
    VOLUME ||--o{ ISSUE : "contains"
```

### Manuscript Status Lifecycle:
1.  **DRAFT**: Incomplete, only visible to the author.
2.  **SUBMITTED**: Received by the editorial office.
3.  **DESK_REVIEW**: Checked by the Editor-in-Chief for basic quality.
4.  **IN_REVIEW**: Sent to external reviewers.
5.  **REVISION_REQUESTED**: Feedback provided to the author.
6.  **ACCEPTED**: Approved for publication.
7.  **PUBLISHED**: Released in an issue.

---

## 👥 User Guide (By Role)

### 🖋️ Author
- **Submission**: Start a new submission by filling out title, abstract, and authors. Upload PDF manuscripts using the secure portal.
- **Revision**: If a revision is requested, authors can upload "Response Letters" and updated versions directly to the submission portal.
- **Tracking**: Real-time progress bar showing the current phase of the manuscript.

### 🔍 Reviewer
- **Dashboard**: View pending invitations and active review assignments.
- **Evaluation**: Use the structured form to score manuscripts on novelty, methodology, and clarity.
- **Double-Blind**: Reviewers cannot see Author identities, and vice versa.

### 🧑‍💼 Section Editor
- **Cluster Control**: Manage manuscripts within a specific research area (e.g., AI, Cybersecurity).
- **Reviewer Selection**: Search the user database and invite qualified reviewers.

### 👑 Editor-in-Chief
- **Final Verdict**: Make the ultimate ACCEPT/REJECT decision based on reviewer consensus.
- **Production Control**: Convert accepted manuscripts into "Articles" and assign them to Vol/Issue.

### ⚙️ Admin
- **User Management**: Grant roles (Reviewer, Editor) to registered users.
- **System Config**: Manage Research Clusters and Volume deadines.

---

## 🚀 Workflow Lifecycle: The "Path to Publication"

1.  **Creation**: Author fills out metadata and uploads PDF.
2.  **Ingestion**: Editor-in-Chief performs Desk Review (Check for plagiarism/scope).
3.  **Peer Review**: 2-3 Reviewers provide feedback and scores.
4.  **Decision**: Editor requests Minor/Major Revisions or accepts.
5.  **Galley Proofs**: Final PDF is prepared and DOI is assigned.
6.  **Release**: Article is linked to an active Issue and becomes public.

---

## 🚢 Deployment & Infrastructure

### 🐳 Docker (Production)
For production, use the `docker-compose.prod.yml` file. This setup optimizes for:
- **Build Caching**: Multistage builds for the Next.js frontend.
- **Stability**: Healthchecks for Postgres and MinIO.
- **Persistence**: Managed volumes for database and file data.

### 🔒 Security Checkpoint
- **Middleware**: All `/dashboard/*` routes are protected by the authenticated server layout and API permission checks.
- **TRPC Context**: Every procedure checks `ctx.session` before execution.
- **S3 ACLs**: Manuscript buckets are private; articles in the `/public` path are CDN-cached.

---

> [!NOTE]
> This project is proprietary software belonging to Badya University. For support, contact the SCDS IT department.
