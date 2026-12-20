# SCDS Journal — 5-Member Team Project Revision & Presentation Study Guide

> **Purpose**: This revision guide divides the entire **SCDS Journal** platform cleanly across **5 team members** (**1 Team Leader + 4 Engineers**). Every member owns concrete code modules, diagrams, test suites, and a dedicated live-demo segment so each person can explain their work confidently and answer instructor questions during the presentation.

---

## 0. Team Division Overview & 10-Minute Presentation Flow

| Member | Role | Core Ownership | Demo Slot |
|---|---|---|---|
| **Member 1 (Leader)** | **Team Leader & System Architect** | End-to-end architecture (Next.js 15 + tRPC + Prisma + Python AI), Editorial Queue/Decisions/Publication workflow, Deployment (Docker / Vercel / HF Spaces), Presentation opening & closing | 0:00–2:00 & 9:30–10:00 |
| **Member 2** | **Database, Backend & Security Engineer** | Relational schema & 3NF normalization, ER Diagram, Authentication (NextAuth v5, bcrypt, tokens), Double-Blind RBAC isolation, Signed PDF Storage | 2:00–3:45 |
| **Member 3** | **Frontend, UX & Portals Engineer** | Public Journal Portal, Author Submission & Revision Wizard, Reviewer Blind Portal, Admin Console & Analytics, Responsive UI & Performance | 3:45–5:30 |
| **Member 4** | **Citation AI & Python Microservice Engineer** | Python 3.11+ HTTP service, `DeBERTa-v3` dual-head NLI/FEVER verifier, PDF extraction & BM25 retrieval, Persistent SQLite queue, Reproducible evaluation pipeline, Baseline vs. DeBERTa metrics, Error analysis, Ethics & 26 `pytest` tests | 5:30–7:45 |
| **Member 5** | **Classical AI, Intro ML & QA Engineer** | AI Intelligence Lab (`/dashboard/ai-lab`), Search (`BFS`, `DFS`, `UCS`, `A*`), CSP Blind Reviewer Solver, KB/Propositional Logic + STRIPS Planner, Intro ML Naive Bayes Cluster Classifier, SRS & UML diagrams, 92 JS/TS unit + 5 integration tests | 7:45–9:30 |

### Quick-Reference Demo Credentials (`http://127.0.0.1:3000`)
- **Author**: `author@scds.test` / `BadyaAuthor!2026`
- **Reviewer 1**: `reviewer1@scds.test` / `BadyaReview1!2026`
- **Reviewer 2**: `reviewer2@scds.test` / `BadyaReview2!2026`
- **Section Editor**: `sectioneditor@scds.test` / `BadyaSection!2026`
- **Editor-in-Chief**: `editor@scds.test` / `BadyaEditor!2026`
- **Administrator**: `admin@scds.test` / `BadyaAdmin!2026`

---

## Member 1 — Team Leader (System Architect, Editorial Lead & Integration)

### 1. Owned Files & Modules
- **Architecture & Routing**: `server/index.ts`, `server/trpc.ts`, `middleware.ts`, `next.config.mjs`
- **Editorial Engine**: `server/routers/editorial.ts`, `app/(dashboard)/dashboard/editorial/page.tsx`, `app/(dashboard)/dashboard/editorial/[id]/page.tsx`, `app/(dashboard)/dashboard/editorial/[id]/publish/page.tsx`
- **Deployment & Launchers**: `Dockerfile`, `docker-compose.prod.yml`, `vercel.json`, `documentation/FREE_HOSTING.md`, `presentation/START_DEMO.bat`, `scripts/start-local-journal.ps1`

### 2. Deep Technical Study Notes
1. **Why a Two-Service Architecture?**
   - The **Web App** runs on **Next.js 15 (App Router, TypeScript)** with **tRPC v11** (end-to-end type-safe APIs validated by **Zod**) and **Prisma ORM**.
   - The **AI Microservice** runs as an isolated **Python 3.11+ HTTP service** (`services/citation-ai/` on port `8083`, or port `7860` on Hugging Face Spaces).
   - **Key benefit**: If the AI model is loading or offline, the entire academic journal (submissions, peer review, publishing, public portal) keeps running with zero downtime (`tests/http.test.ts` explicitly verifies `/api/health` is independent of the AI service).
2. **Editorial Lifecycle State Machine**:
   - `DRAFT` → `SUBMITTED` → `DESK_REVIEW` / `IN_REVIEW` → (`REVISION_REQUESTED` → resubmitted) → `ACCEPTED` → `PUBLISHED` (or `REJECTED`).
   - **Hard Policy Enforcement**:
     - `SECTION_EDITOR` can only access manuscripts in their assigned `SectionEditorArea` clusters and can request revisions, **not** issue final Accept/Reject.
     - `EDITOR_IN_CHIEF` / `ADMIN` can issue final `ACCEPT` **only after $\ge 2$ completed blind reviews** exist for the current manuscript version, with a decision letter of **$\ge 50$ characters**.
     - Publishing creates an immutable `Article` record with an optional registered DOI or clean permalink `/article/<id>`.
3. **Portability Across 3 Environments**:
   - **Local Presentation**: SQLite (`prisma/schema.local.prisma`) + signed local disk PDFs + local Python AI (`http://127.0.0.1:8083`).
   - **Free Cloud (\$0/mo)**: Vercel (Next.js) + Neon/Supabase PostgreSQL (`prisma/schema.postgres.prisma`) + Supabase S3 / Cloudflare R2 + Hugging Face Docker Space (AI).
   - **University IT**: Docker standalone container + SQL Server (`prisma/schema.prisma`) + institutional SMTP/S3.

### 3. Live Demo Talking Points
- **Opening (2 min)**: Introduce the problem (academic journals need blind peer review + trustworthy citation verification), show the homepage (`http://127.0.0.1:3000`), and explain the 2-service architecture.
- **Editorial Demo**: Log in as `editor@scds.test`, open `Demo: Trustworthy Editorial Support - Ready to Publish`, click **Proceed to Publication**, and show how it publishes cleanly into the public catalog.
- **Closing (30 sec)**: Summarize verified metrics (92 JS/TS tests, 5 integration tests, 26 Python `pytest` tests, 0 TypeScript/ESLint errors) and hand over to Q&A.

### 4. Likely Instructor Q&A + Model Answers
- **Q: Why did you use Next.js instead of Flask/Django/FastAPI?**
  - *A*: Next.js gives us SSR for SEO/academic indexing, App Router layouts, and end-to-end TypeScript safety with tRPC + Prisma, while our **AI backend IS a dedicated Python 3.11+ HTTP service** (`services/citation-ai/`). Separating them keeps heavy ML inference isolated from web request latency.
- **Q: What prevents an editor from bypassing peer review and accepting a paper immediately?**
  - *A*: `server/routers/editorial.ts` enforces a server-side check requiring at least 2 completed reviews for the current manuscript version, plus RBAC checks restricting final `ACCEPT`/`REJECT` to `EDITOR_IN_CHIEF` or `ADMIN`.
- **Q: How does the system handle free cloud deployment?**
  - *A*: Vercel hosts Next.js using `vercel.json` + `prisma/schema.postgres.prisma` on Neon/Supabase Postgres, S3-compatible storage holds PDFs, and Hugging Face Spaces runs `services/citation-ai/Dockerfile` on 2 vCPU / 16 GB RAM for \$0/month.

---

## Member 2 — Database, Backend & Security Engineer

### 1. Owned Files & Modules
- **Schemas**: `prisma/schema.prisma` (SQL Server), `prisma/schema.postgres.prisma` (PostgreSQL), `prisma/schema.local.prisma` (SQLite), `lib/db.ts`
- **Auth & RBAC**: `lib/auth.ts`, `lib/auth-tokens.ts`, `lib/permissions.ts`, `server/routers/auth.ts`, `server/routers/users.ts`
- **Storage & Email Outbox**: `lib/storage.ts`, `lib/local-storage.ts`, `lib/download-handler.ts`, `lib/email-outbox.ts`, `lib/rate-limit.ts`
- **Docs & Tests**: `documentation/DATABASE_3NF_AND_ER.md`, `documentation/SECURITY.md`, `tests/security.test.ts`, `tests/local-storage.integration.test.ts`

### 2. Deep Technical Study Notes
1. **Database Design & 3NF Verification (`documentation/DATABASE_3NF_AND_ER.md`)**:
   - **1NF**: Every table has an atomic surrogate PK (`cuid()`), and repeating groups are separated into child tables (`SubmissionAuthor`, `ArticleAuthor`, `Review`, `Revision`, `SubmissionEvent`, `CitationCheck`, `Citation`, `SectionEditorArea`).
   - **2NF**: Single-column surrogate PKs prevent partial key dependencies; composite unique constraints (`[volumeId, number]`, `[userId, clusterId]`) have no non-key partial dependencies.
   - **3NF**: No transitive non-key dependencies (`Issue` references `Volume`, `Submission` references `ResearchCluster` & `User`, `Review` references `Submission` & `User`).
   - **Intentional Snapshot Exception**: `Article` and `ArticleAuthor` freeze `title`, `abstract`, and author affiliation at publication time so historical published records never mutate if a user later changes universities.
2. **Authentication & Token Security**:
   - Passwords hashed with **bcrypt (cost 12)**.
   - Verification and password-reset tokens are **purpose-bound** and **one-use** — a verification token is cryptographically rejected by the password-reset endpoint and vice versa (`tests/security.test.ts`).
   - `middleware.ts` checks JWT session tokens on `/dashboard/:path*` before streaming any protected page.
3. **Double-Blind Peer Review & Conflict-of-Interest (COI) Isolation**:
   - Authors querying `submissions.getById` have reviewer names, emails, tokens, and `confidentialComments` stripped on the server.
   - Reviewers only gain access after **accepting** their invitation (`invitationStatus === "ACCEPTED"`), and author identities/affiliations are stripped from their view.
   - Editors cannot assign a co-author as a reviewer or audit their own co-authored manuscript.
4. **Immutable Signed PDF Storage**:
   - Uploads use time-limited signed URLs (15 min).
   - Before confirming upload, `verifyManuscript()` checks file size ($\le 25$ MB), MIME type (`application/pdf`), and actual **`%PDF-` magic bytes** (rejecting spoofed files).
   - On submission, `commitManuscript()` copies the verified PDF to a fresh immutable `/versions/<uuid>/manuscript.pdf` key that no client ever had write access to, blocking path traversal (`../`) and post-submission tampering.

### 3. Live Demo Talking Points
- Walk through the **ER Diagram** (`DATABASE_3NF_AND_ER.md`) highlighting `Submission` → `Review` / `Revision` / `CitationCheck` → `Article`.
- Explain how **Double-Blind Isolation** and **Signed PDF Magic-Byte Validation** protect academic integrity.
- Mention that `tests/security.test.ts` automatically verifies 20+ access-control, token-binding, and blind-review invariants.

### 4. Likely Instructor Q&A + Model Answers
- **Q: Is your database strictly in 3NF? What about `ArticleAuthor` duplicating author names?**
  - *A*: Yes, all operational tables satisfy 1NF, 2NF, and 3NF with no transitive dependencies. `ArticleAuthor` is an intentional **historical publication snapshot** — in academic publishing, if an author changes affiliations years later, the published paper's record must stay historically immutable.
- **Q: How do you prevent a malicious user from uploading an `.exe` renamed to `.pdf`?**
  - *A*: We verify both the `Content-Type` header and the actual first 5 bytes (`%PDF-`) on the server in `lib/storage.ts` / `lib/local-storage.ts`, reject files $> 25$ MB, and copy valid files to an immutable versioned key.
- **Q: What happens if an admin tries to deactivate their own account as the last administrator?**
  - *A*: The backend explicitly blocks deactivating the last active `ADMIN` account so the journal can never be locked out (covered in `tests/security.test.ts`).

---

## Member 3 — Frontend, UX & Portals Engineer

### 1. Owned Files & Modules
- **Design System & Layouts**: `app/globals.css`, `tailwind.config.ts`, `components/layout/navbar.tsx`, `components/layout/footer.tsx`, `app/(dashboard)/layout.tsx`, `app/(dashboard)/components/mobile-nav.tsx`
- **Public Portal**: `app/(public)/page.tsx`, `app/(public)/browse/page.tsx`, `app/(public)/article/[...doi]/page.tsx`, `app/(public)/issue/current/page.tsx`, `app/(public)/issue/archive/page.tsx`, `app/(public)/about/page.tsx`, `app/(public)/guidelines/page.tsx`, `app/(public)/research/page.tsx`
- **Author, Reviewer & Admin Portals**: `app/(dashboard)/dashboard/submit/page.tsx`, `app/(dashboard)/dashboard/submissions/page.tsx`, `app/(dashboard)/dashboard/submissions/[id]/page.tsx`, `app/(dashboard)/dashboard/reviews/page.tsx`, `app/(dashboard)/dashboard/reviews/[id]/page.tsx`, `app/(dashboard)/dashboard/admin/page.tsx`, `app/(dashboard)/dashboard/admin/analytics/page.tsx`

### 2. Deep Technical Study Notes
1. **Institutional "Sharp" Design System**:
   - Academic editorial aesthetic: crisp non-rounded (`sharp`) cards, Noto Serif display headings paired with Public Sans / Work Sans UI typography, high-contrast Badya University navy primary + gold/amber secondary accents.
   - Fully responsive across **390px (mobile)**, **768px (tablet)**, and **1440px (desktop)** with keyboard-accessible mobile drawer (`Escape` closes menu, ARIA `aria-expanded` / `aria-controls`).
2. **Performance Engineering (`lib/homepage-data.ts`, `scripts/check-performance.mjs`)**:
   - Homepage loads published articles (bounded to 4), current issue metadata (without over-fetching nested article lists), and research clusters **concurrently via `Promise.all`**.
   - Verified local production median latencies: `/` **20.4 ms**, `/about` **14.6 ms**, `/browse` **2.3 ms**, `/research` **2.5 ms**, `/api/health` **1.6 ms**.
3. **End-to-End Role Portals**:
   - **Author Portal**: 3-step submission wizard (Metadata + 1-click ML Cluster Suggestion → Ordered Co-Authors → Signed PDF Drag-and-Drop Upload), draft auto-save/resume, timeline tracking, and revision upload.
   - **Reviewer Portal**: In-app Accept/Decline invitations (works cleanly even when SMTP email is paused), blinded PDF download, and 5-criterion rubric form (Originality, Technical Quality, Clarity, Significance, References) with separate Comments to Author vs. Confidential Comments to Editor.
   - **Admin Console & Analytics**: Live role switcher, account activation controls, email queue health banner, KPI cards (Active Users, Submissions, Avg Turnaround, Views/Downloads), Submissions Pipeline bar chart, and Role Distribution breakdown.

### 3. Live Demo Talking Points
- Show the **Public Portal** (`/browse` filter + published article PDF download & APA/BibTeX citation copy).
- Log in as **Author** (`author@scds.test`), open `/dashboard/submit`, drag-and-drop `presentation/sample-pdfs/sample-manuscript.pdf`, and show **Suggest Cluster (ML)**.
- Log in as **Reviewer 1** (`reviewer1@scds.test`), show an in-app review invitation & blind review rubric.
- Log in as **Admin** (`admin@scds.test`), show `/dashboard/admin/analytics`.

### 4. Likely Instructor Q&A + Model Answers
- **Q: How did you optimize page load performance on the homepage and browse pages?**
  - *A*: We fetch homepage queries concurrently with `Promise.all`, bound featured articles to 4, omit nested article arrays from issue metadata, and verify TTFB with `npm run test:performance` (median 2.3 ms on `/browse`, 20.4 ms on `/`).
- **Q: How does the UI prevent stale mutation state or double-submitting forms?**
  - *A*: Every tRPC v11 mutation binds button `disabled={mutation.isPending}` with clear loading labels and inline feedback banners (`components/ui/feedback.tsx`).
- **Q: What happens if a user's email service is paused during a local demo?**
  - *A*: With `JOURNAL_EMAIL_ENABLED=false`, registration signs the user in immediately, reviewer invitations appear directly inside `/dashboard/reviews` with Accept/Decline buttons, and the Admin Analytics banner clearly displays `"Email delivery paused"`.

---

## Member 4 — Citation AI & Python Microservice Engineer

### 1. Owned Files & Modules
- **Python Microservice**: `services/citation-ai/service.py`, `services/citation-ai/open_backend.py`, `services/citation-ai/open_manifest.json`, `services/citation-ai/job_server.py`, `services/citation-ai/pdf_tools.py`, `services/citation-ai/run_local.py`, `services/citation-ai/requirements.txt`, `services/citation-ai/Dockerfile`
- **Evaluation & Reproducibility**: `services/citation-ai/evaluate_pipeline.py`, `services/citation-ai/eval_dataset.json`, `services/citation-ai/eval_results.json`, `services/citation-ai/test_data_pipeline.py`, `services/citation-ai/test_open_backend.py`, `services/citation-ai/test_queue.py`, `services/citation-ai/test_service.py`
- **Web Integration & Docs**: `lib/citation-ai.ts`, `lib/citation-contract.ts`, `server/routers/citations.ts`, `components/citation-checks.tsx`, `documentation/AI_EVALUATION.md`, `documentation/CITATION_AI.md`

### 2. Deep Technical Study Notes
1. **Python 3.11+ Microservice Architecture**:
   - Authenticated REST API (`Bearer <64-char token>`) with persistent **SQLite WAL job queue** (`job_server.py`) — jobs are idempotent by SHA-256 request hash, survive worker restarts, and cap at 32 queued jobs.
   - **PDF Extraction & BM25 Retrieval (`pdf_tools.py`)**: Extracts text from unencrypted PDFs ($\le 5$ MB, $\le 100$ pages, $\le 60,000$ chars), detects numeric `[1]` and author-year `(Patel et al., 2024)` citation contexts via regex, and retrieves the top-8 candidate source sentences using **BM25** (`k1=1.5, b=0.75`).
2. **Dual-Head Neural Inference (`open_backend.py`)**:
   - Backbone: **`MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli`** (MIT license, trained on MNLI + FEVER fact verification + ANLI).
   - **Head 1 — Evidence Relation**: 3-class calibrated softmax over `SUPPORT`, `CONTRADICT`, `NOINFO` using sliding windows over long passages.
   - **Head 2 — Citation Validity**: Binary calibrated softmax (`ACCURATE` vs. `NOT_ACCURATE`) computed from entailment vs. `logsumexp(contradiction, neutral)` logits.
   - **Explainability**: Leave-one-fragment-group-out omission sensitivity (up to 8 contiguous sentence groups) + standalone excerpt sufficiency, preserving exact **UTF-16 offsets** verified strictly on the Node.js side (`lib/citation-ai.ts`).
3. **Baseline Comparison, Metrics & Error Analysis (`documentation/AI_EVALUATION.md`)**:
   - **18-Pair Reproducible Benchmark** (`evaluate_pipeline.py`, dataset SHA-256 verified, `reproducible: true`):
     - **Baseline (TF-IDF Cosine + Negation Heuristic)**: **94.44% Accuracy**, **0.9441 Macro-F1**, **1 error** (`sup-06` — paraphrased *"48 percent"* vs. *"nearly in half"* gave cosine `0.0624` → false `NOINFO`).
     - **DeBERTa-v3-base**: **100.00% Accuracy**, **1.0000 Macro-F1**, **0 errors**.
   - **86-Pair Extended Scientific Benchmark**: FP32 Reference (`73.3%`, Macro-F1 `0.7325`, NLL `0.55456`) outperformed rejected 4-bit NF4 (`67.4%`, Macro-F1 `0.6516`, 23 verdict flips).
   - **Live Error Discovery & Fix**: Inline citation markers like `[1]` initially caused DeBERTa to score `NOINFO (62.3%)` because `[1]` isn't in the source text; stripping citation markers during NLI encoding jumped the exact same claim to **`ACCURATE (99.4%)` / `SUPPORT (99.4%)`**.
4. **Ethics, Bias, Privacy & Human Review**:
   - Local/private inference (no third-party commercial LLM APIs), zero manuscript text in error logs, temperature-calibrated uncertainty flags (`confidence < 0.85`), and strict human-in-the-loop rule (AI flags issues; editors decide).
5. **Testing**: **26/26 `pytest` tests passing** (`pytest services/citation-ai -v`) on Python **3.11.9** ($\ge 3.10$).

### 3. Live Demo Talking Points
- Open `editor@scds.test` → Editorial Queue → `Demo: Source Evidence Quality - Reviewer Assignment` → scroll to **Citation evidence checks** (`AI service: ready`).
- Click **Read this manuscript's citations** → select Claim 1 (`[1]`) → upload `presentation/sample-pdfs/cited-source-supporting.pdf` → run check → show **`ACCURATE (99.4%)` / `SUPPORT (99.4%)`**.
- Select Claim 2 (`(Patel et al., 2024)`) → upload `cited-source-contradicting.pdf` → check **Include passage influence** → show **`NOT_ACCURATE (100.0%)` / `CONTRADICT (100.0%)`** + review flags + influential source spans + **Export citation report**.

### 4. Likely Instructor Q&A + Model Answers
- **Q: Why did you build a lexical TF-IDF baseline when you already had DeBERTa-v3?**
  - *A*: A transparent baseline proves *why* neural NLI is necessary. On `sup-06`, TF-IDF failed (`0.0624` cosine similarity) because the claim paraphrased *"48 percent"* as *"nearly in half"*, whereas DeBERTa-v3 captured semantic entailment accurately.
- **Q: How do you guarantee your Python evaluation pipeline is reproducible?**
  - *A*: `evaluate_pipeline.py` hashes the dataset with SHA-256, runs deterministic inference without sampling, hashes the serialized predictions, and `test_data_pipeline.py` asserts identical hashes across repeated runs via `pytest`.
- **Q: Why can't the AI automatically reject a manuscript when it detects a contradiction?**
  - *A*: Because BM25 only retrieves up to 8 sentences, scanned figures/tables aren't parsed, and NLI models can misread subtle domain caveats. The AI surfaces calibrated flags and exact UTF-16 source quotes so a human editor makes the final decision.

---

## Member 5 — Classical AI, Intro ML & QA / Engineering Engineer

### 1. Owned Files & Modules
- **Classical AI & Intro ML Engine**: `lib/ai-engine/search.ts`, `lib/ai-engine/csp.ts`, `lib/ai-engine/planning-kb.ts`, `lib/ai-engine/ml.ts`
- **tRPC & Interactive Lab UI**: `server/routers/aiLab.ts`, `app/(dashboard)/dashboard/ai-lab/page.tsx`, plus ML suggestion button in `app/(dashboard)/dashboard/submit/page.tsx`
- **Engineering Docs & QA Suites**: `documentation/REQUIREMENTS.md`, `documentation/UML_DIAGRAMS.md`, `TEST_CASES.md`, `tests/ai-engine.test.ts` (and full 92-test JS/TS + 5-test integration suite)

### 2. Deep Technical Study Notes
1. **Uninformed & Heuristic Search (`lib/ai-engine/search.ts`)**:
   - Models SCDS Journal's 8 Research Clusters as a weighted interdisciplinary Knowledge Graph with 2D semantic coordinates $(x, y)$.
   - **BFS** (FIFO queue): Guarantees minimum **hop count** (unweighted shortest path), ignores edge weights (e.g., cost `12.7`, 8 expansions from Computer Vision → Cybersecurity).
   - **DFS** (LIFO stack): Explores deep chains first; non-optimal (e.g., cost `23.8`, 8 expansions).
   - **UCS** (Priority queue ordered by $g(n)$): Guarantees **minimum cumulative cost** (`11.5`, 8 expansions).
   - **A\*** (Priority queue ordered by $f(n) = g(n) + h(n)$): Uses **admissible Euclidean distance** $h(u, g) = \sqrt{(x_u - x_g)^2 + (y_u - y_g)^2} \le \text{true edge cost}$. Finds the exact same optimal cost (`11.5`) while expanding **fewer nodes (`5` vs `8`)**!
2. **Constraint Satisfaction Problem — CSP (`lib/ai-engine/csp.ts`)**:
   - Solves **Blind Peer-Reviewer Assignment** over live database submissions and active reviewers.
   - **Variables**: Each open review slot `(submissionId, slotIndex)`.
   - **Domains**: Active registered reviewers sorted by cluster expertise match & lowest load.
   - **Hard Constraints**: (1) `ActiveReviewer`, (2) `NoConflictOfInterest` (`reviewer.email ∉ authorEmails`), (3) `DistinctReviewers` per paper, (4) `WorkloadCapacity` ($\le \text{maxLoad}$).
   - **Algorithm**: **Backtracking** enhanced with **MRV** (Minimum Remaining Values — choose the most constrained slot first) + **Forward Checking** (prune early if any remaining variable's domain becomes empty).
3. **Knowledge Base (Propositional Logic) & STRIPS Planning (`lib/ai-engine/planning-kb.ts`)**:
   - **KB / PL Forward Chaining**: Encodes 7 formal Horn-clause rules (`R1`–`R7`), e.g.:
     - `R1`: `HasManuscriptPdf ∧ HasMetadata → Submittable`
     - `R3`: `CitationContradiction → RequiresCitationAudit`
     - `R5`: `Submitted ∧ PeerReviewQuorumMet ∧ ¬ConflictOfInterest ∧ ¬RequiresCitationAudit → EligibleForAcceptance`
     - Iterates to fixed point, returning initial atoms, derived facts, and the complete step-by-step **Proof Trace**.
   - **STRIPS Planner**: Forward BFS over state-space operators (`UploadManuscriptPDF`, `SubmitManuscript`, `ResolveRevisionAndResubmit`, `AssignAndCompleteBlindReviews`, `ResolveCitationAudit`, `AcceptManuscript`, `PublishArticle`) with formal `preconditions`, `addEffects`, and `deleteEffects`, synthesizing the shortest plan from any live manuscript's status to `Published`.
4. **Intro ML — Multinomial Naive Bayes (`lib/ai-engine/ml.ts`)**:
   - Predicts which of the 8 SCDS Research Clusters matches any manuscript title + abstract using log-probabilities with **Laplace smoothing ($\alpha = 1.0$)**:
     $$P(w \mid c) = \frac{\text{count}(w, c) + \alpha}{\text{totalWords}(c) + \alpha |V|}$$
   - Dynamically incorporates live published articles from the database as additional training documents and normalizes log-scores via log-sum-exp softmax.
5. **Engineering Docs & QA**:
   - Authored SRS (`REQUIREMENTS.md`: `FR-01`–`FR-16`, `NFR-01`–`NFR-08`) and UML Use Case + Class diagrams (`UML_DIAGRAMS.md`).
   - Verified **92 JS/TS unit tests** (`npm test`), **5 isolated DB integration tests** (`npm run test:integration`), **5 HTTP tests** (`npm run test:http`), **0 TypeScript errors**, and **0 ESLint warnings**.

### 3. Live Demo Talking Points
- Open **AI Intelligence Lab** (`/dashboard/ai-lab`) from the sidebar:
  1. **Search tab**: Point out `A*` hitting optimal cost `11.5` in only `5` expansions vs `UCS` (`8` expansions) and `DFS` (`23.8` cost).
  2. **CSP tab**: Click **Re-solve CSP** on live DB submissions; point out `SATISFIED`, constraints checked, and 0 conflicts.
  3. **Planning & KB tab**: Switch between a `DRAFT` manuscript (shows 5-step STRIPS plan) and a `PUBLISHED` manuscript (shows fired PL rules `R1, R5, R6, R7` + proof trace).
  4. **Learning tab**: Click **Classify Research Cluster (Naive Bayes)** and show the probability bars + matched keywords.

### 4. Likely Instructor Q&A + Model Answers
- **Q: How do you know your A\* heuristic is admissible?**
  - *A*: Every edge cost $w(u, v)$ in `RESEARCH_GRAPH_NODES` is strictly $\ge$ the Euclidean distance $\sqrt{(x_u - x_v)^2 + (y_u - y_v)^2}$ between its endpoints, so $h(n)$ never overestimates the true remaining cost. That guarantees A\* is optimal and expands $\le$ UCS nodes (asserted in `tests/ai-engine.test.ts`).
- **Q: Why use MRV + Forward Checking in your CSP solver instead of plain backtracking?**
  - *A*: MRV picks the manuscript slot with the fewest legal reviewers first ("fail-first"), and Forward Checking immediately detects dead-ends if assigning a reviewer exhausts another slot's domain, dramatically cutting backtracks.
- **Q: Why do you use Laplace smoothing ($\alpha = 1$) and log-probabilities in Naive Bayes?**
  - *A*: Laplace smoothing prevents unseen words in a new abstract from multiplying the entire class probability to zero, and summing log-probabilities prevents floating-point underflow on long abstracts.

---

## Quick Verification Cheat Sheet (Before Stepping Up to Present)

```powershell
# 1. Start both the Journal (port 3000) and Live Citation AI (port 8083)
presentation\START_DEMO.bat

# 2. Verify all automated tests (if instructor asks to see live tests)
npm run check                                                   # TS + ESLint + 92 JS/TS tests
npm run test:integration                                        # 5 isolated DB + PDF storage tests
.venv-ai\Scripts\python.exe -m pytest services/citation-ai -v   # 26 Python pytest tests
.venv-ai\Scripts\python.exe services/citation-ai/evaluate_pipeline.py  # Reproducible AI metrics
```
