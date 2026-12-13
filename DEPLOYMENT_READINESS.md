# Deployment readiness and verification

This is the current operational reference. Older PostgreSQL instructions in the original project guide and documentation predate the SQL Server migration.

## What changed

- Manuscript views and downloads enforce ownership, accepted reviewer assignments, and section-editor research areas. Author responses redact reviewer identities, invitation tokens, private notes, and identifying events. Reviewer responses omit author records and response letters. Manuscript PDFs must themselves be anonymized by the author.
- Verification and reset tokens are hashed, purpose-bound, expiring, and consumed transactionally. Existing pre-upgrade links must be reissued. Password changes, role changes, and deactivation invalidate or refresh authorization; existing sessions may need to sign in again after this upgrade.
- Drafts can be resumed and updated without creating a second submission. Initial submission requires a confirmed PDF. The server checks existence, size (25 MB maximum), MIME type, and PDF signature. Preparing a revision does not advance status; confirmation verifies the uploaded file before advancing it.
- Reviewers must accept invitations. Review actions reject terminal manuscript states and obsolete manuscript rounds. Final accept/reject decisions require EIC/admin authority; acceptance requires two completed reviews of the current manuscript. Editors cannot manage their own or coauthored papers.
- Publication and audit changes are atomic. Administrative account deactivation preserves manuscripts, reviews, and publication history, and protects the last active administrator.
- Email jobs are stored encrypted in SQL Server, retried with backoff, claimed before processing, and sent using provider idempotency keys. Sensitive payloads are cleared after successful delivery. After ten failures, jobs require operator attention. The analytics page shows pending and failed counts.
- Public pages no longer depend on an opacity animation to become visible. Added consistent notifications/confirmation dialogs, mobile typography, reduced-motion styles, named navigation controls, a skip link, a working citation action, a published issue archive, and honest collection failure states.
- Production builds enforce type and lint checks. CI runs checks/build and a separate SQL Server integration job. Docker files and environment examples now use SQL Server.

## Local setup

The selected setup uses university SQL Server and S3 storage, including for local testing. Follow `UNIVERSITY_SERVICES.md`; SMTP credentials are intentionally empty until IT supplies them. `npm run services:check` verifies the real dependencies without sending email. The container instructions below are an optional isolated alternative, not the selected workstation setup.

Use Node.js 22, install dependencies with `npm ci`, and generate the client with `npx prisma generate`.

Copy `.env.example` to `.env` and fill in independent authentication, cron, and email-outbox secrets. Never copy example/local passwords into production.

If Docker is available, run `docker compose up -d`. Create the `scds_journal` database in SQL Server; the container provides the server, not the application database. Apply migrations with `npm run db:deploy`. Configure MinIO bucket CORS to allow the exact frontend origin and PUT/GET/HEAD methods; the bucket must stay private. `MINIO_ENDPOINT` must be reachable by both the application and the user's browser because uploads go directly to storage.

Run `npm run dev`. `npm run db:seed` only initializes the eight research areas and preserves existing records. It creates no accounts, passwords, issues, articles, or DOIs.

## Database migration

Back up the database before upgrading, and test a restore on a separate instance.

For a **new empty application database**, run `npm run db:deploy` to apply the baseline and email-outbox migration.

For an **existing SQL Server installation**, compare its tables, indexes, and relationships against `prisma/migrations/20261014000000_baseline/migration.sql` first. If it matches, record that baseline with:

```text
npx prisma migrate resolve --applied 20261014000000_baseline
npm run db:deploy
```

Do not apply the baseline CREATE TABLE script over an existing database or mark it applied without confirming the match. Resolve schema drift explicitly on staging first. The second migration adds `EmailDelivery`; the upgraded application needs that table.

No database migrations have been applied by this code-change task.

## Production configuration and operation

Use the standalone packaging script or the production Docker file. The script runs quality checks and builds before replacing the previous bundle, excludes build-machine `.env` files, and creates a blank `.env.example` in the package. Copy that example to `.env` and fill in production values.

Required settings:

- A SQL Server connection with an application-specific database user, encrypted connections, and a valid server certificate.
- Independent random `NEXTAUTH_SECRET`, `CRON_SECRET`, and `EMAIL_OUTBOX_KEY` values (at least 32 characters each). Generate each with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- HTTPS `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` values, a private S3/MinIO bucket, and storage credentials scoped to that bucket.
- University SMTP configuration described in `UNIVERSITY_SERVICES.md`; `EMAIL_FROM` is `SCDS Journal <editorialSCDS@badyauni.edu.eg>`. Local and production email both require actual credentials.

Keep `EMAIL_OUTBOX_KEY` stable while unsent jobs exist. Back it up separately from the database; changing it without draining/re-encrypting pending jobs makes their payloads unreadable.

Configure IIS or another reverse proxy for HTTPS and run Node as a managed service. The Docker production configuration binds the application only to localhost and expects external SQL Server and storage services.

Schedule authenticated GET requests with `Authorization: Bearer <CRON_SECRET>`:

- `/api/cron/email` every minute to deliver/retry queued emails.
- `/api/cron/reminders` daily to enqueue overdue/pending-review reminders.

Missing cron configuration denies access. Do not put cron secrets into URLs. Monitor `/api/health` for HTTP 200 before routing production traffic; it returns 503 for incomplete production configuration or an unavailable database. This check does not prove external email delivery or storage CORS work, so verify those separately.

Create the first administrator with `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`, and `INITIAL_ADMIN_NAME` set only in the bootstrap process environment, then run `npm run admin:bootstrap`. The script refuses to create another initial administrator when an active one exists. Remove the bootstrap password afterward. Do not seed demo users in production.

## Verification

`npm run check` runs TypeScript, lint (zero warnings), and Node regression tests. `npm run build` checks the production bundle. Unit/route tests use controlled database/storage doubles; they do not prove SQL Server behavior.

The SQL integration test is opt-in locally. Prepare a migrated, disposable database whose name ends in `_test`, set `TEST_DATABASE_URL`, and run `npm test`. It creates and removes only its own manuscript/users, leaves its shared test research-cluster record, and only queues encrypted messages without running the delivery worker. Storage is simulated; it does not upload to S3. CI provisions that database in an isolated SQL Server container.

Manual browser acceptance checks:

1. Public homepage, archive, about, guidelines, login, registration, reset, and verification pages render at desktop and 390px widths without horizontal overflow.
2. Keyboard users can reach labeled controls, navigate menus, cancel dialogs with Escape, and read validation/error feedback. Confirm critical color contrast manually and with an accessibility engine when available.
3. Missing verification tokens never show verified success. Invalid/expired tokens fail, resend works, and successful verification permits login.
4. With database/storage/email configured, complete author submission, reviewer invitation/acceptance, two reviews, revision, EIC decision, and publication. Confirm the actual delivered emails and anonymous published PDF download.
5. Interrupt uploads, disconnect dependencies, double-click actions, and exercise each role's denied-access cases. Verify backup restore and rollback on staging.

Browser-test package downloads were blocked by registry/network errors on this workstation, so an automated Playwright/accessibility suite has not been installed or claimed as passing. Docker is unavailable locally and SQL Server is offline; the real SQL integration test remains unrun here.

## Remaining release checks

Run the SQL CI job and complete authenticated browser journeys on staging before release. Verify external storage access/CORS, HTTPS/proxy behavior, email sender/domain delivery, scheduler execution, recovery from provider downtime, backup restore, and rollback to a known package. Institution-approved privacy/terms policies need actual content before adding policy links; the old broken policy links were removed. DOI registration remains an external editorial responsibility; no Crossref minting integration is claimed.
