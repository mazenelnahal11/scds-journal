# Environment configuration

Use the root [`.env.example`](../.env.example) for the current variable names and [University Services](../UNIVERSITY_SERVICES.md) for IT provisioning instructions. The application uses SQL Server, private S3 storage, and university SMTP / Microsoft 365 in local testing and production.

Required configuration:

- `DATABASE_URL`: university SQL Server connection string with encryption and certificate validation.
- `NEXTAUTH_SECRET`, `CRON_SECRET`, `EMAIL_OUTBOX_KEY`: independent random secrets, each at least 32 characters. Keep the outbox key stable while pending messages exist.
- `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_URL`: actual application origin; HTTPS in production, HTTP permitted on localhost during development.
- `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET_NAME`: private storage credentials and bucket. `MINIO_ENDPOINT` is optional for university S3-compatible storage.
- `EMAIL_FROM`: `SCDS Journal <editorialSCDS@badyauni.edu.eg>`.
- `SMTP_AUTH_MODE`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`: university-approved transport settings. Microsoft 365 OAuth additionally requires `M365_TENANT_ID`, `M365_CLIENT_ID`, and `M365_CLIENT_SECRET`. Password SMTP instead requires `SMTP_PASSWORD`.

Credentials remain empty until supplied securely by IT. Keep `.env` out of Git and use separate test and production databases, buckets, and secrets. Run `npm run services:check` to check real dependencies without sending mail. A passing check does not replace the complete workflow and delivery tests described in [Deployment Readiness](../DEPLOYMENT_READINESS.md).


## Email delivery and instant signup

Set `JOURNAL_EMAIL_ENABLED=false` to pause outgoing email and email confirmation. New registrations receive an AUTHOR account and sign in automatically. The actual `emailVerified` timestamp remains empty until confirmation is performed; the current email policy permits password login while delivery is paused. Existing active accounts also sign in with their password.

In this mode, sending and processing mail leave the queue untouched, reset-email requests direct users to journal administration, and reviewers accept or decline invitations inside their portal. The analytics page shows the paused state. Set `JOURNAL_EMAIL_ENABLED=true` and restart to restore email confirmation and configured mail delivery. The local setup currently uses the paused mode.
