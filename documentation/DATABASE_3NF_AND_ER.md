# Database Normalization (3NF) Audit & Entity-Relationship Diagram

This document verifies the relational schema defined in `prisma/schema.prisma` (SQL Server), `prisma/schema.postgres.prisma` (PostgreSQL), and `prisma/schema.local.prisma` (SQLite) against **First, Second, and Third Normal Forms (1NF, 2NF, 3NF)** and provides the matching ER diagram.

---

## 1. Normalization Verification (1NF → 2NF → 3NF)

### First Normal Form (1NF)
- Every table has an explicit atomic primary key (`id String @id @default(cuid())` or composite unique key on `VerificationToken`).
- Repeating groups are decomposed into dedicated child tables rather than numbered columns:
  - Co-authors → `SubmissionAuthor` (1:N from `Submission`) and `ArticleAuthor` (1:N from `Article`)
  - Peer reviews → `Review` (1:N from `Submission`, N:1 to `User`)
  - Manuscript revisions → `Revision` (1:N from `Submission`)
  - Audit timeline → `SubmissionEvent` (1:N from `Submission`)
  - AI citation assessments → `CitationCheck` (1:N from `Submission`)
  - Bibliography citations → `Citation` (1:N from `Article`)
  - Section editor scopes → `SectionEditorArea` (M:N join table between `User` and `ResearchCluster`)
- *Controlled exception*: Short display-only metadata lists (`keywords`, `supplementaryUrls`, `expertise`) and structured rubric/AI JSON payloads (`scores`, `resultJson`) are stored as serialized JSON strings for cross-engine portability across SQL Server, PostgreSQL, and SQLite.

### Second Normal Form (2NF)
- Every non-key attribute depends on the **entire** primary key.
- Because every domain table uses a single-column surrogate primary key (`id`), partial key dependencies are structurally impossible.
- Join/uniqueness tables (`SectionEditorArea` with `@@unique([userId, clusterId])`, `Issue` with `@@unique([volumeId, number])`, `Account` with `@@unique([provider, providerAccountId])`) contain no non-key attributes that depend on only one half of the composite candidate key.

### Third Normal Form (3NF)
- Every non-key attribute depends **only** on the primary key — no transitive dependencies (`PK → A → B`):
  - `Issue` references `Volume` via `volumeId` (volume `number` and `year` live solely in `Volume`, not duplicated on `Issue`).
  - `Submission` references `ResearchCluster` via `clusterId` and `User` via `submittedById` (cluster name/slug and author profile fields live in their own tables).
  - `Review` references `Submission` (`submissionId`) and `User` (`reviewerId`) without duplicating manuscript title or reviewer email/affiliation.
  - `CitationCheck` references `Submission` (`submissionId`) and stores version-bound provenance (`manuscriptKey`, `requestHash`) without duplicating submission metadata.
  - `Article` references `Submission` (`submissionId`), `Issue` (`issueId`), and `ResearchCluster` (`clusterId`).
- *Intentional archival snapshot note*: `Article` and `ArticleAuthor` capture a frozen snapshot of `title`, `abstract`, and author attribution (`name`, `affiliation`, `orcidId`) at the moment of publication. This is a deliberate academic publishing requirement (historical immutability: if an author changes universities 3 years later, their published paper's affiliation must remain historically accurate).

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    User ||--o{ Submission : submits
    User ||--o{ SubmissionAuthor : coauthors
    User ||--o{ Review : writes
    User ||--o{ SectionEditorArea : manages
    User ||--o{ Account : owns
    User ||--o{ Session : holds

    ResearchCluster ||--o{ Submission : categorizes
    ResearchCluster ||--o{ Article : indexes
    ResearchCluster ||--o{ SectionEditorArea : scoped_to

    Volume ||--o{ Issue : contains
    Issue ||--o{ Article : publishes

    Submission ||--o{ SubmissionAuthor : lists
    Submission ||--o{ Revision : versions
    Submission ||--o{ Review : evaluated_by
    Submission ||--o{ SubmissionEvent : logs
    Submission ||--o{ CitationCheck : audited_by
    Submission ||--o| Article : published_as

    Article ||--o{ ArticleAuthor : credits
    Article ||--o{ Citation : references

    User {
        string id PK
        string email UK
        string name
        string role
        string affiliation
        boolean isActive
    }
    ResearchCluster {
        string id PK
        string name UK
        string slug UK
        int sortOrder
    }
    Volume {
        string id PK
        int number UK
        int year
    }
    Issue {
        string id PK
        int number
        string title
        string status
        string volumeId FK
    }
    Submission {
        string id PK
        string title
        string articleType
        string status
        string manuscriptUrl
        string clusterId FK
        string submittedById FK
    }
    SubmissionAuthor {
        string id PK
        string submissionId FK
        string userId FK
        string name
        string email
        boolean isCorresponding
        int order
    }
    Revision {
        string id PK
        string submissionId FK
        int versionNumber
        string manuscriptUrl
    }
    Review {
        string id PK
        string submissionId FK
        string reviewerId FK
        int round
        string decision
        boolean isComplete
        string invitationStatus
    }
    SubmissionEvent {
        string id PK
        string submissionId FK
        string eventType
        string actorId
    }
    CitationCheck {
        string id PK
        string submissionId FK
        string manuscriptKey
        string requestHash UK
        string modelId
        string resultJson
    }
    Article {
        string id PK
        string submissionId UK
        string title
        string doi UK
        string pdfUrl
        int viewCount
        int downloadCount
        string clusterId FK
        string issueId FK
    }
    ArticleAuthor {
        string id PK
        string articleId FK
        string name
        string affiliation
        int order
    }
    Citation {
        string id PK
        string articleId FK
        string raw
        string doi
    }
    SectionEditorArea {
        string id PK
        string userId FK
        string clusterId FK
    }
```
