# SCDS Journal — Live Presentation Demo Script (5–10 Minutes)

## Before You Start
Double-click **`START_DEMO.bat`** inside `presentation/` (or run `npm run local:start` in the project folder).
Wait ~5 seconds for both the journal (`http://127.0.0.1:3000`) and the live Citation AI service (`http://127.0.0.1:8083/health`) to show ready.

---

## Act 1 — Public Journal Portal (1 min)
1. Open **http://127.0.0.1:3000** — highlight the institutional design, Research Clusters, Latest Publications, and Call for Papers.
2. Click **Browse** (`/browse`) — filter by cluster and search keyword.
3. Open the published demo article — show the **PDF Download**, **APA / BibTeX Citation Copy**, and view/download metrics.
4. Show **Citation Auditing Research** (`/research`) and **Author Guidelines** (`/guidelines`).

## Act 2 — Author Submission Workflow (1.5 min)
1. Log in as **Author** (`author@scds.test` / `BadyaAuthor!2026`).
2. Open **My Submissions** (`/dashboard/submissions`) to show the 5 pre-seeded lifecycle stages.
3. Click **New Submission** (`/dashboard/submit`):
   - Fill title, abstract, cluster, and co-author.
   - Drag and drop **`presentation/sample-pdfs/sample-manuscript.pdf`**.
   - Confirm PDF upload and submit.

## Act 3 — Live AI Citation Evidence Auditing (2.5 min — Highlight!)
1. Sign out and log in as **Editor-in-Chief** (`editor@scds.test` / `BadyaEditor!2026`).
2. Open **Editorial Queue** (`/dashboard/editorial`) and open the submitted manuscript (either the one you just submitted or **"Demo: Source Evidence Quality - Reviewer Assignment"**).
3. Scroll to **Citation evidence checks** — confirm `AI service: ready`.
4. Click **"Read this manuscript's citations"** — watch the AI service extract the PDF and populate the detected citation contexts dropdown automatically.
5. **Supporting Citation Check**:
   - Select Claim 1 (`[1]` — adaptive pruning latency reduction).
   - Upload **`presentation/sample-pdfs/cited-source-supporting.pdf`** under *Cited source PDF* — BM25 automatically retrieves the matching source sentences.
   - Check **"Include passage influence and standalone-support analysis"** and click **Check claim against source**.
   - Show the live result: **Model suggests the citation is accurate** + **Model suggests support**, with expandable influential passages!
6. **Contradicting / Misrepresented Citation Check**:
   - Select Claim 2 (`(Patel et al., 2024)` — synthetic data bias elimination).
   - Upload **`presentation/sample-pdfs/cited-source-contradicting.pdf`**.
   - Click **Check claim against source**.
   - Show the live red/amber flag: **Citation may misrepresent the source** + **Model suggests contradiction** + **Review flags** (`possible citation misrepresentation; possible contradiction`) + influential source spans!
7. Click **Export citation report** to download the full provenance JSON report.

## Act 4 — Blind Peer Review & Publication (2 min)
1. Still in the editorial page, assign **Demo Reviewer One** and **Demo Reviewer Two**.
2. Log in as **Reviewer 1** (`reviewer1@scds.test` / `BadyaReview1!2026`) → **Reviews** (`/dashboard/reviews`) → Accept the in-app invitation → Open the blinded manuscript (author identities hidden) → Submit structured rubric review.
3. Switch back to **Editor-in-Chief**, open **"Demo: Trustworthy Editorial Support - Ready to Publish"** (already has 2 completed reviews & Accepted status) → Click **Proceed to Publication** → Publish to an issue → Open the live public article permalink!

## Act 5 — Admin Console & Analytics (1 min)
1. Log in as **Administrator** (`admin@scds.test` / `BadyaAdmin!2026`).
2. Open **Admin Console** (`/dashboard/admin`) to show role management and account safety controls.
3. Open **Analytics** (`/dashboard/admin/analytics`) to show live submission, review, and publication metrics.

## After Demo
Double-click **`STOP_DEMO.bat`** to cleanly stop the journal, mail worker, and Citation AI service.
