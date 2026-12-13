# Local setup

The selected local environment uses university SQL Server and private S3 storage. Follow [University Services](../UNIVERSITY_SERVICES.md) to obtain actual service settings; SMTP credentials are intentionally empty until IT supplies them.

1. Install Node.js 22 and run `npm ci`.
2. Configure `.env` from the root `.env.example`, using a separate university test database and storage bucket.
3. Run `npx prisma generate`.
4. For a new empty database, run `npm run db:deploy`. For an existing database, first follow the baseline verification procedure in [Deployment Readiness](../DEPLOYMENT_READINESS.md). Do not reset university data or use schema push as a substitute for reviewed migrations.
5. Run `npm run db:seed` to initialize research areas only. It preserves existing records and creates no sample accounts or publications.
6. Bootstrap the first real administrator using `npm run admin:bootstrap` with `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_NAME`, and `INITIAL_ADMIN_PASSWORD` supplied in the process environment. Remove the password afterward.
7. Run `npm run services:check`, `npm run check`, and `npm run build`.
8. Run `npm run dev` and open [the local journal](http://localhost:3000). Configure the email and reminder schedules described in the university services guide.

Complete the actual author, reviewer, editor, and publication journeys before deployment. Automated SQL integration tests require a migrated disposable database ending in `_test`; they use isolated fixtures and do not send email.
