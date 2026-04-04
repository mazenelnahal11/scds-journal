# API Catalog (tRPC Routers) 🛤️

The SCDS Journal API is built on **tRPC**, providing end-to-end typesafety between the frontend and backend.

## 🔐 Authentication Router (`auth.ts`)
- **`register` (Mutation)**: Allows new authors to create accounts.
    - Input: `RegisterInput` (email, password, name).
- **`verifyEmail` (Mutation)**: Processes account verification tokens.
- **`getProfile` (Query)**: Retrieves the current user's profile metadata.

## 📝 Submissions Router (`submissions.ts`)
- **`confirmUpload` (Mutation)**: Verifies manuscript file upload ownership.
- **`submit` (Mutation)**: Transitions a DRAFT to SUBMITTED state.
- **`getById` (Query)**: Retrieves submission details with **automatic reviewer identity redaction** for authors.
- **`getMySubmissions` (Query)**: Returns all submissions owned by the authenticated user.

## ⚖️ Editorial Router (`editorial.ts`)
- **`getQueue` (Query)**: Fetches prioritized editorial work list (Editor/Admin only).
- **`assignReviewer` (Mutation)**: Assigns faculty reviewers to a manuscript.
- **`sendDecision` (Mutation)**: Finalizes a submission status (ACCEPT/REJECT/REVISION).

## 📊 Articles Router (`articles.ts`)
- **`getAll` (Query)**: Public-facing catalog of published articles.
- **`getRecommended` (Query)**: Returns high-engagement research clusters.
- **`incrementView` (Mutation)**: Hardened view counter with abuse protection.

## 👥 Users Router (`users.ts`)
- **`getAll` (Query)**: Admin-only subscriber/contributor list.
- **`updateUserRole` (Mutation)**: Staff-hardened privilege management (Admin-only).
