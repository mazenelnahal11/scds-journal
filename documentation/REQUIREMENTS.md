# Software Requirements Specification (SRS) — SCDS Journal

## 1. Purpose & Scope
The **SCDS Journal** platform is an end-to-end academic publishing and AI-assisted editorial management system for the School of Computing and Data Science (Badya University). It supports manuscript submission, double-blind peer review, editorial decision workflows, online-first & issue-based publication, live AI citation evidence auditing, and classical/ML AI editorial tooling.

## 2. Architecture & Web Framework Note
- **Web Application**: Next.js 15 (App Router, TypeScript) + tRPC v11 + Prisma ORM (SQLite local / PostgreSQL cloud / SQL Server university IT) + NextAuth v5.
- **Python AI Microservice**: Dedicated **Python 3.11+ HTTP service** (`services/citation-ai/`) serving REST endpoints (`/health`, `/v2/citation/jobs`, `/v2/citation/check`, `/v2/documents/extract`, `/v2/documents/retrieve`) with a persistent SQLite job queue, PDF extraction, BM25 retrieval, and `DeBERTa-v3` inference.
- *Instructor Confirmation Note*: Confirm with the course instructor that **Next.js (TypeScript) + Python HTTP Microservice** is accepted as the full-stack architecture in place of a monolithic Flask/Django/FastAPI web app.

## 3. Stakeholders & Roles
1. **Public Reader**: Browses articles, issues, research clusters, guidelines, and downloads published PDFs.
2. **Author**: Registers, creates/saves drafts, uploads verified PDFs, submits manuscripts, tracks status, uploads revisions.
3. **Reviewer**: Accepts/declines blinded review invitations, downloads anonymized PDFs, submits structured 5-criterion rubric evaluations.
4. **Section Editor**: Manages manuscripts within assigned Research Clusters, assigns reviewers, runs live AI citation checks, requests revisions.
5. **Editor-in-Chief (EIC)**: Full editorial authority across all clusters, final Accept/Reject decisions (requiring $\ge 2$ completed reviews), publishes articles.
6. **Administrator**: Manages user roles, account activation/deactivation (with last-admin protection), and views journal analytics.

---

## 4. Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| **FR-01** | Public Portal | Users can browse published articles with keyword search, Research Cluster filtering, article-type filtering, and pagination. |
| **FR-02** | Public Portal | Users can view individual articles (`/article/[...doi]`), download PDFs, copy APA/BibTeX citations, and inspect view/download counters. |
| **FR-03** | Public Portal | Users can browse Current Issue, Issue Archive, About/Editorial Board, Author Guidelines, and Citation Auditing Research pages. |
| **FR-04** | Authentication | Users can register, sign in, sign out, verify email (when SMTP enabled), and reset forgotten passwords via purpose-bound one-use tokens. |
| **FR-05** | Author | Authors can create drafts, enter metadata & ordered contributors, upload PDFs (validated for `%PDF-` magic bytes and $\le 25$ MB), resume drafts, and submit immutable manuscript versions. |
| **FR-06** | Author | Authors can view submission status, activity timeline, anonymized reviewer feedback, and upload revised manuscripts when revision is requested. |
| **FR-07** | Peer Review | Editors can assign registered reviewers to submitted manuscripts with automatic Conflict-of-Interest (co-author) checks. |
| **FR-08** | Peer Review | Reviewers receive in-app (and optional email) invitations, can accept/decline, view blinded manuscripts (author identities masked), and submit rubric scores + comments. |
| **FR-09** | Editorial | Section Editors can request revisions within assigned clusters; EIC/Admin can issue final `ACCEPT` (enforcing $\ge 2$ completed reviews) or `REJECT` decisions with mandatory decision letters ($\ge 50$ chars). |
| **FR-10** | Publication | EIC/Admin can publish accepted manuscripts online-first or into a Volume/Issue with an optional registered DOI. |
| **FR-11** | Admin | Admins can update user roles, activate/deactivate accounts (preventing deactivation of the last active Admin), and view live pipeline & role analytics. |
| **FR-12** | Live Citation AI | Editors can extract citation contexts from manuscript PDFs, upload cited source PDFs for BM25 passage retrieval, run asynchronous dual-head (`SUPPORT`/`CONTRADICT`/`NOINFO` + `ACCURATE`/`NOT_ACCURATE`) verification, inspect UTF-16 omission explanations, and export JSON audit reports. |
| **FR-13** | AI Lab — Search | Users can run and compare **BFS, DFS, UCS, and Heuristic A\*** across SCDS Journal's Research Knowledge Graph. |
| **FR-14** | AI Lab — CSP | Editors can run the **Constraint Satisfaction Problem (CSP)** solver (Backtracking + Forward Checking + MRV) to compute conflict-free blind reviewer assignments. |
| **FR-15** | AI Lab — KB & Planning | Users can evaluate any live submission with the **Propositional Logic (PL) Knowledge Base** forward-chaining engine and generate a **STRIPS** editorial workflow plan to `Published`. |
| **FR-16** | AI Lab — Intro ML | Authors and editors can classify manuscripts into the 8 Research Clusters using the **Multinomial Naive Bayes** classifier (both in `/dashboard/ai-lab` and via 1-click suggestion on `/dashboard/submit`). |

---

## 5. Non-Functional Requirements (NFR)

| ID | Attribute | Target / Enforcement |
|---|---|---|
| **NFR-01** | Security & RBAC | Server-side tRPC role guards, bcrypt password hashing (cost 12), signed upload/download URLs, path-traversal protection, bearer-token auth for AI service, rate limiting, and security headers. |
| **NFR-02** | Blind Review Privacy | Authors never receive reviewer identities, tokens, or confidential comments; reviewers never receive author identities or affiliations on blinded manuscripts. |
| **NFR-03** | Performance | Local production median TTFB $< 50$ ms on public routes (verified: `/` 20.4 ms, `/browse` 2.3 ms, `/api/health` 1.6 ms); live Citation AI check $< 5$ s on CPU. |
| **NFR-04** | Reproducibility | Fixed-seed deterministic Python evaluation pipeline (`evaluate_pipeline.py`) with SHA-256 dataset and prediction digests verified via `pytest`. |
| **NFR-05** | Reliability | Persistent SQLite job queue in `services/citation-ai/job_server.py` survives worker restarts; web app degrades gracefully if AI microservice is offline. |
| **NFR-06** | Usability & Accessibility | Responsive layouts across mobile (390px), tablet (768px), and desktop (1440px), keyboard-accessible navigation, ARIA labels, and live status announcements. |
| **NFR-07** | Maintainability | Zero TypeScript errors, zero ESLint warnings, 92+ JS/TS unit tests, 5 isolated DB integration tests, and 26+ Python `pytest` tests. |
| **NFR-08** | Portability | Supports SQLite (local demo), PostgreSQL (free cloud — Vercel + Neon/Supabase), and SQL Server (university IT), plus Dockerized Hugging Face Spaces AI deployment. |
