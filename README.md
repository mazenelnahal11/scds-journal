# 🏛️ SCDS Journal: Academic Manuscript Management Platform

Welcome to the **SCDS Journal** repository. This platform is a sophisticated, full-stack academic journal management system designed for the School of Computing and Data Science at Badya University. It facilitates the entire lifecycle of scholarly publishing—from submission and double-blind peer review to final publication and indexing.

---

## 🚀 Quick Start (A to Z)

To launch the server locally, follow these steps in order:

### 1. Prerequisites
Ensure you have the following installed on your machine:
- **Node.js 18.x or 20.x** (LTS recommended)
- **PostgreSQL** (v14+) or a Supabase project
- **npm** (comes with Node.js)

### 2. Installation
Clone the repository and install the dependencies:
```bash
git clone <your-private-repo-url>
cd scds-journal
npm install
```

### 3. Environment Configuration
The platform requires several environment variables for authentication, database access, and email delivery.
1.  Copy the example template:
    ```bash
    cp .env.example .env
    ```
2.  Open `.env` and fill in your credentials:
    - **DATABASE_URL**: Your PostgreSQL connection string.
    - **NEXTAUTH_SECRET**: Generate one using `openssl rand -hex 32`.
    - **RESEND_API_KEY**: Required for sending transactional emails (verification, notifications).
    - **AWS/MinIO**: Required for manuscript file storage (PDF/Docx).

### 4. Database Setup
The platform uses **Prisma ORM**. Sync the schema and seed the initial data (Clusters, Volumes, and Admin accounts):
```bash
npx prisma db push
npx prisma db seed
```

### 5. Launching the Server
Run the development server with hot-reloading:
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 🏗️ Technical Stack

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router)
- **API Strategy**: [tRPC](https://trpc.io/) (End-to-end typesafe APIs)
- **Authentication**: [NextAuth.js v5](https://authjs.dev/)
- **ORM**: [Prisma](https://www.prisma.io/)
- **Styling**: Vanilla CSS + [TailwindCSS](https://tailwindcss.com/)
- **Communications**: [Resend](https://resend.com/) (Transactional Email)
- **Storage**: S3-Compatible (AWS S3 or MinIO)

---

## 📂 Key Directory Structure

- `/app`: Next.js App Router (Pages, Layouts, API Routes).
- `/components`: Reusable UI components (Shared, Layout, Dashboard).
- `/prisma`: Database schema and seeding scripts.
- `/server`: tRPC router definitions and server-side logic.
- `/lib`: Shared utilities (auth, email, file storage).
- `/public`: Static assets (Logos, portraits, icons).
- `/scripts`: Diagnostic and maintenance scripts.

---

## 🛠️ Management Scripts

During development, you may find these scripts useful:
- `npm run build`: Create a production-optimized build.
- `npx prisma studio`: Visual interface for your database.
- `npx tsx scripts/add-section-editor.ts`: Manually add editorial board members.

---

## 👨‍🏫 Note for the Professor
This repository has been configured with strict `.gitignore` rules to protect your environment secrets.
For any technical support or architectural deep-dives, please refer to the internal documentation or contact the development lead.

**© ${new Date().getFullYear()} School of Computing and Data Science, Badya University.**
