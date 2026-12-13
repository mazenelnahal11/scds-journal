# Architecture Overview 🏗️

Current deployment and validation details: [Deployment readiness](../DEPLOYMENT_READINESS.md).

The SCDS Journal leverages a modern, typesafe full-stack architecture built on the **T3-Stack** principles.

## 🖼️ Frontend (Next.js 14)
- **App Router**: Uses server-side rendering (SSR) and Server Components for fast content delivery.
- **Client Components**: Used for interactive forms (Registration, Submissions, Editor Queue).
- **Styling**: Tailwind CSS with a custom design system ('The Digital Curator').

## 🛤️ API Layer (tRPC)
- **Typesafety**: End-to-end typesafety between the server and the browser.
- **Routers**: Logic is encapsulated into domain-specific routers (auth, submissions, editorial).
- **Procedures**:
    - `publicProcedure`: Anonymous access.
    - `protectedProcedure`: Authenticated access.
    - `editorProcedure`: Faculty/Section Editor only.
    - `eicProcedure`: Editor-in-Chief only.
    - `adminProcedure`: Global admin access.

## 🗄️ Database (Prisma + SQL Server)
- **Schema**: Centralized schema definition in `prisma/schema.prisma`.
- **Migrations**: Managed via Prisma Migrate.
- **Client**: Typesafe DB client generated from the schema.

## 📜 Core Workflow Logic
1. **Manuscript Submission**: Automated file upload (S3) and metadata collection.
2. **Double-Blind Review**: Identity redaction logic in `server/routers/submissions.ts`.
3. **Editorial Decisions**: Transitions manuscripts through statuses (DRAFT → UNDER_REVIEW → ACCEPTED).
