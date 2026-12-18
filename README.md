# SCDS Journal

A manuscript submission, double-blind peer-review and publication platform for the School of Computing and Data Science at Badya University.

The presentation edition runs on your computer with SQLite and local PDF storage. New users sign in immediately after registration. Reviewers accept invitations in their dashboard. Citation auditing appears as a research concept, so the demonstration runs on a CPU.

## Run the presentation

Install **Node.js 22** and Git, then run:

```bash
git clone https://github.com/mazenelnahal11/scds-journal.git
cd scds-journal
npm ci
npm run demo:setup
npm run build
npm run demo:start
```

Open **http://127.0.0.1:3000**. Keep the terminal open while presenting; press Ctrl+C to stop.

`demo:setup` creates the local configuration and database, initializes eight research areas, and prepares six presentation accounts and five manuscript scenarios. It preserves existing records. The command can be run again to refresh the presentation account passwords and retain existing demonstration manuscripts.

### Presentation accounts

These accounts are created by the local presentation seeder. The seeder requires a local SQLite profile and a loopback application URL.

| Role | Email | Password |
|---|---|---|
| Author | author@scds.test | BadyaAuthor!2026 |
| Reviewer 1 | reviewer1@scds.test | BadyaReview1!2026 |
| Reviewer 2 | reviewer2@scds.test | BadyaReview2!2026 |
| Section editor | sectioneditor@scds.test | BadyaSection!2026 |
| Editor-in-Chief | editor@scds.test | BadyaEditor!2026 |
| Administrator | admin@scds.test | BadyaAdmin!2026 |

The account table is also saved to `.local-data/presentation-accounts.md`. The section editor is assigned to Artificial Intelligence & Machine Learning. The Editor-in-Chief and administrator can make final decisions and publish accepted articles.

### Five ready-to-demo manuscripts

| Sample | What to demonstrate |
|---|---|
| Citation Evidence Auditing - Draft | Resume a draft, enter contributors and upload a PDF |
| Source Evidence Quality - Reviewer Assignment | Assign registered reviewers from the editorial queue |
| Explainable Citation Assessment - Review Invitations | Accept or decline an invitation inside the reviewer portal |
| Trustworthy Editorial Support - Ready to Publish | Publish an accepted article with an optional registered DOI |
| Scientific Citation Review - Published Example | Browse a published article, download its PDF and copy its citation |

The sample titles begin with `Demo:`. The accepted and published examples are created through the same submission, review and editorial procedures used by the application. Each completes two independent demonstration reviews before acceptance. The samples have readable PDFs. Their IDs are saved in `.local-data/presentation-manifest.json`.

## Suggested presentation walkthrough

1. Open the homepage, browse research areas and search the published example.
2. Create a new account to demonstrate immediate sign-in, or use the author account.
3. Resume the draft in **My Submissions**, upload a PDF and submit it.
4. Sign in as the editor, open **Editorial Queue** and assign two reviewers.
5. Sign in as each reviewer, accept the in-app invitation and submit scores and feedback.
6. Return to the editor account, write a decision letter and accept the manuscript. Acceptance requires two completed reviews for the current manuscript version.
7. Publish it using the article link or a registered DOI. An issue can be assigned later.
8. Open the public article, download the PDF and copy its citation. Show **Analytics** and **User Management** with the administrator account.
9. Open **Citation Auditing Research** to explain the associated AI research and planned journal integration.

Use separate browser profiles or an incognito window for author, reviewer and editor roles. This keeps their sessions separate during the presentation.

## Features

For the full local editorial profile, run `npm ci`, `npm run local:setup`, `npm run build`, and `npm run local:start` in a fresh checkout. Test credentials are in `.local-data/local-accounts.json`. The local mail worker writes verification, reset, and workflow messages to `.local-data/mail`. Editors can create volumes and issues in **Manage Issues**, and the publication form supports online-first release followed by issue assignment.

Use the [deployment guide](documentation/DEPLOYMENT.md) for an HTTPS web host and durable services. The [citation setup](documentation/CITATION_AI.md) describes the frozen checkpoint and live GPU runtime.

- Registration, sign-in, sign-out, password hashing and role-based access.
- Manuscript metadata, ordered contributors, saved drafts, resumable PDF uploads and versioned manuscripts.
- Editor area assignments, reviewer invitations, independent review scores, feedback, revision decisions and final decisions.
- Blinded manuscript/reviewer data and access-controlled PDF downloads.
- Online-first publication, optional registered DOI, issue assignment, public browsing, research-area filters and search.
- Public article PDFs, citation copying, article views and download metrics.
- User role management, account deactivation and journal analytics.
- Desktop, tablet and mobile layouts with keyboard-accessible navigation.
- A citation-auditing research view and a separately versioned AI service interface.

## Email and AI settings

The presentation setup writes these server settings to `.env.local`:

```dotenv
JOURNAL_LOCAL_MODE=true
JOURNAL_EMAIL_ENABLED=false
CITATION_AI_MODE=concept
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000
```

With email paused, signup proceeds directly to an authenticated dashboard, messages are skipped, and reviewer invitations appear inside the reviewer portal. Password assistance directs users to journal administration. The actual email-verification timestamp is retained for confirmations performed through the verification flow.

For a university deployment, configure SQL Server, private S3-compatible storage and institutional SMTP using [UNIVERSITY_SERVICES.md](UNIVERSITY_SERVICES.md) and [DEPLOYMENT_READINESS.md](DEPLOYMENT_READINESS.md). Set `JOURNAL_EMAIL_ENABLED=true` to restore confirmation and email delivery. The local presentation seeder is scoped to the local profile.

## Verification commands

```bash
npm run check
npm run test:integration
npm run build
```

With the server running, use a second terminal:

```powershell
# PowerShell
$env:JOURNAL_HTTP_ORIGIN = 'http://127.0.0.1:3000'
npm run test:http
npm run test:performance
```

```bash
# macOS/Linux
JOURNAL_HTTP_ORIGIN=http://127.0.0.1:3000 npm run test:http
JOURNAL_HTTP_ORIGIN=http://127.0.0.1:3000 npm run test:performance
```

The isolated integration suite creates a disposable database and tests signup policies, confirmation/reset tokens, signed PDF storage, two independent reviews, editorial acceptance and publication. It cleans up its own fixtures. [TEST_CASES.md](TEST_CASES.md) contains the broader case matrix.

See [PRESENTATION_VERIFICATION.md](PRESENTATION_VERIFICATION.md) for the completed presentation verification.

## Project layout

| Folder | Purpose |
|---|---|
| `app/` | Public pages, account pages, dashboards and HTTP routes |
| `components/` | Shared interface and navigation components |
| `server/` | tRPC procedures, workflow logic and permissions |
| `lib/` | Authentication, database, storage, email, caching and helpers |
| `prisma/` | Relational schemas, migrations and research-area seed |
| `scripts/` | Local setup, presentation fixtures, startup and checks |
| `tests/` | Security, contracts, storage and workflow integration tests |
| `services/citation-ai/` | Separate citation model service code |
| `.local-data/` | Generated local database, PDFs and presentation account details |

The generated `.local-data/` folder, `.env.local`, caches and model weights are excluded from Git. Setup generates fresh authentication secrets on each new installation.

## Troubleshooting

- **Port 3000 is in use:** stop the earlier server before running `demo:start`. On the prepared Windows installation, `npm run local:stop` stops its background presentation server.
- **Missing database/client:** run `npm run demo:setup` from the repository root.
- **Missing production build:** run `npm run build` before `npm run demo:start`.
- **A sample workflow has already advanced:** use another prepared sample or submit a fresh manuscript through the author account.
- **Reviewer assignments:** use the reviewer accounts for acceptance and scoring, and the Editor-in-Chief account for final decisions.

## Stack and research

Next.js 15, React 19, TypeScript, tRPC, Auth.js v5, Prisma 5 and Tailwind CSS. The presentation database is SQLite; the institutional profile uses SQL Server.

The associated citation-verification study and reproducibility records are available at [citation-verification-reliability](https://github.com/mazenelnahal11/citation-verification-reliability). The journal presentation exposes the research concept and editor workflow independently of model inference.

School of Computing and Data Science, Badya University.
