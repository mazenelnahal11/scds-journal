# SCDS Journal — Presentation Accounts & Quick Links

## Live Local URLs
- **Journal Website**: http://127.0.0.1:3000
- **Login Page**: http://127.0.0.1:3000/auth/login
- **Citation AI Health**: http://127.0.0.1:8083/health

## Demo Accounts (Pre-seeded)

| Role | Email | Password | What to Demo |
|---|---|---|---|
| **Author** | `author@scds.test` | `BadyaAuthor!2026` | Submit manuscript, upload PDF, view drafts & status |
| **Reviewer 1** | `reviewer1@scds.test` | `BadyaReview1!2026` | Accept in-app invitation, download blind PDF, submit review |
| **Reviewer 2** | `reviewer2@scds.test` | `BadyaReview2!2026` | Submit second independent blind review |
| **Section Editor** | `sectioneditor@scds.test` | `BadyaSection!2026` | Area-scoped editorial queue, assign reviewers, live AI checks |
| **Editor-in-Chief** | `editor@scds.test` | `BadyaEditor!2026` | **Live Citation AI Audit**, final Accept/Reject, Publish Article |
| **Administrator** | `admin@scds.test` | `BadyaAdmin!2026` | User role management, account controls, Analytics dashboard |

## Ready-to-Drag Sample PDFs (`presentation/sample-pdfs/`)
1. **`sample-manuscript.pdf`** — Contains two realistic scientific claims with `[1]` and `(Patel et al., 2024)` citations.
2. **`cited-source-supporting.pdf`** — Cited paper that **supports** Claim 1 (`ACCURATE` + `SUPPORT`).
3. **`cited-source-contradicting.pdf`** — Cited paper that **contradicts** Claim 2 (`NOT_ACCURATE` + `CONTRADICT` + Review Flags + Influential Spans).
