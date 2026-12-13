# Troubleshooting Guide 🛠️

Common issues and resolutions for the SCDS Journal platform.

## 🗄️ 1. Prisma Errors
### `P2002: Unique constraint failed`
- **Cause**: Attempting to create a user or cluster with an existing email/slug.
- **Fix**: Verify the data before creation or use `upsert`.

### `Environment variable not found`
- **Fix**: Ensure your `DATABASE_URL` is correctly set in `.env`.

## 🔐 2. Authentication Failures
### `NextAuth: Invalid State` or `CSRF Error`
- **Fix**: Ensure `NEXT_PUBLIC_APP_URL` is set to your current local or project URL. 

### `Email Not Verified`
- **Fix**: Run `npm run services:check`, confirm SMTP authentication and ensure the verification link is reachable.

## 📤 3. S3 Upload Failures
### `RequestTimeTooSkewed`
- **Fix**: Ensure your server's system time is synchronized with UTC.

### `AccessDenied`
- **Fix**: Verify `S3_ACCESS_KEY` and `S3_SECRET_KEY`. Check the bucket policy/CORS.

## 📊 4. tRPC Inconsistencies
### `Procedure not found`
- **Fix**: Restart the `npm run dev` server to re-generate the typesafe proxy.
