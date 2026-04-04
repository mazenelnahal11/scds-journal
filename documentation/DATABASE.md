# Database Schema & Models 🗄️

The SCDS Journal uses **Prisma** as its ORM, targeting a **PostgreSQL** database.

## 🏛️ Core Models

### `User`
- **Purpose**: Stores account metadata and roles.
- **Roles**: `VISITOR`, `AUTHOR`, `REVIEWER`, `SECTION_EDITOR`, `EDITOR_IN_CHIEF`, `ADMIN`.
- **Relations**: Owns `Submissions` and `Reviews`.

### `Submission`
- **Purpose**: The central entity for manuscripts.
- **Workflow State**: `DRAFT`, `SUBMITTED`, `IN_REVIEW`, `ACCEPTED`, `PUBLISHED`, `REJECTED`.
- **Security**: IDOR-hardened ownership check.

### `Article`
- **Purpose**: A read-only representation of an accepted manuscript for public research.
- **Metrics**: Tracks `viewCount`, `downloadCount`, and `citationCount`.

### `ResearchCluster`
- **Purpose**: Categorization for research areas (AI, cybersecurity).
- **Organization**: Submissions and Articles are linked to clusters.

## ⚖️ Relational Integrity
- **One-to-Many**: `User` has many `Submissions`.
- **Many-to-Many**: `ResearchCluster` (via `SectionEditorArea`) has many `Section Editors`.
- **Versioning**: `Submission` tracks `Revisions` through its lifecycle.

## 🏗️ Commands
```bash
# Push schema changes to DB
npx prisma db push

# Generate Prisma Client
npx prisma generate

# Reset DB (Development only)
npx prisma migrate reset
```
