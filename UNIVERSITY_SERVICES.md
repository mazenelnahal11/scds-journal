# University services for local testing and deployment

The journal's confirmed shared mailbox is **editorialSCDS@badyauni.edu.eg** for general and editorial inquiries. Public registration accepts any valid email domain. Appoint real editorial users after they register and verify their own addresses; no sample board members or publications are seeded.

Local development uses university SQL Server and S3 storage. Use a separate university test database and private test bucket so local testing cannot modify production research records. Production uses the same application paths and validation, with its own credentials and HTTPS origin.

## IT configuration

Fill in `.env` securely using `.env.example` as the field reference. Credentials are intentionally empty. Do not send passwords, application secrets, or connection strings through chat or commit them.

- SQL Server: provision the application database and a scoped login. Supply `DATABASE_URL` with `encrypt=true;trustServerCertificate=false`, the real server hostname, database name, username, and password. Ensure this workstation can reach it through the university network/VPN. Back up existing databases before migration.
- Storage: supply `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_S3_BUCKET_NAME`. Leave `MINIO_ENDPOINT` empty for AWS S3; use the real HTTPS endpoint for university S3-compatible storage. Keep the bucket private and credentials restricted to its contents. For AWS, enable all four S3 Block Public Access flags. Allow the exact frontend origin in bucket CORS, with PUT, GET, HEAD, and the Content-Type header (or all headers). Local origin is `http://localhost:3000`; add the actual HTTPS origin for deployment. Storage must be reachable by both the server and browser.
- Microsoft 365: use `SMTP_AUTH_MODE=oauth2`, `SMTP_HOST=smtp.office365.com`, `SMTP_PORT=587`, and `SMTP_USER=editorialSCDS@badyauni.edu.eg`. Supply `M365_TENANT_ID`, `M365_CLIENT_ID`, and `M365_CLIENT_SECRET` for an IT-approved Entra application. IT must grant Exchange Online application permission `SMTP.SendAsApp` with admin consent, register the service principal in Exchange, grant the mailbox permissions required by Microsoft, and enable SMTP AUTH as appropriate for that mailbox. The application requests the `https://outlook.office365.com/.default` scope using client credentials. Confirm the application is authorized to send as the shared mailbox.
- University SMTP alternative: set `SMTP_AUTH_MODE=password`, the actual `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASSWORD` provided by IT. Port 465 uses implicit TLS; other ports require STARTTLS. Certificate verification is always enabled. Password SMTP should only be used if IT supports it; it is not the default Microsoft 365 method.
- `EMAIL_FROM` remains `SCDS Journal <editorialSCDS@badyauni.edu.eg>`. Confirm IT has provisioned and authorized that sender. Replies go to the same mailbox.

Microsoft references: [OAuth for SMTP, including application permissions](https://learn.microsoft.com/en-us/exchange/client-developer/legacy-protocols/how-to-authenticate-an-imap-pop-smtp-application-by-using-oauth/) and [Microsoft 365 SMTP setup](https://learn.microsoft.com/en-us/Exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365).

Generate independent random `NEXTAUTH_SECRET`, `CRON_SECRET`, and `EMAIL_OUTBOX_KEY` values of at least 32 characters. The local outbox key has already been initialized. Keep it stable while queued emails exist. Use HTTP only for localhost; production URLs must use HTTPS.

## Initialize and verify

1. Run `npm ci` and `npx prisma generate`.
2. For a new empty database, run `npm run db:deploy`. For an existing database, follow the baseline verification procedure in `DEPLOYMENT_READINESS.md`; never reset or overwrite university data.
3. Run `npm run db:seed` to initialize research areas only. Create the first real administrator with `npm run admin:bootstrap`, supplying `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_NAME`, and `INITIAL_ADMIN_PASSWORD` securely in the process environment. No shared or default passwords are supplied.
4. Run `npm run services:check`. It exits unsuccessfully if configuration, database tables, S3 access/CORS, AWS public-access blocking, or SMTP authentication fail. It prints no credentials and sends no email. For S3-compatible endpoints, also verify the provider's private-bucket policy manually. This check does not prove object writes, browser uploads, or recipient delivery; test those through the real application.
5. Run `npm run check`, then `npm run build`, then `npm run dev` for local testing (or `npm start` to exercise the production build).
6. Schedule authenticated calls to `/api/cron/email` every minute and `/api/cron/reminders` daily, locally and in production. Supply the CRON_SECRET in the Authorization bearer header. The local app uses the same encrypted email queue and retry worker as deployment. SMTP provides at-least-once delivery: a connection failure after the server accepts a message can cause a retry and a duplicate; stable Message-ID headers help correlation but do not guarantee deduplication.

Before release, complete registration with an external address, actual inbox verification, manuscript upload, reviewer invitation, blind review, revision, editorial decision, publication, and private/public download checks. Credentials have not yet been supplied, so these real-service journeys are not currently certified as passing. SQL integration tests must use a disposable database ending in `_test`; they use isolated fixtures and never send email.

The dependency audit currently reports additional existing high/critical advisories in the application stack. Resolve and retest those before calling the system deployment-ready. The SMTP dependency is explicitly overridden to the patched version rather than the obsolete optional Auth.js email-provider dependency.
