# Deployment & Production Operations 🚀

The SCDS Journal is designed for deployment on **Vercel** but can be self-hosted on any Node.js environment.

## 🏗️ 1. Vercel (Recommended)
- **Framework**: Select `Next.js`.
- **Environment**: Add all mandatory keys from [ENVIRONMENT.md](./ENVIRONMENT.md).
- **Prisma**: Add a `postinstall` script in `package.json`: 
  `"postinstall": "prisma generate"`.

## 🗄️ 2. Database Migration
```bash
# Push schema in production (CAUTION: do this only on a safe environment)
npx prisma db push --force-reset (Dev only)

# Production Safe Migration
npx prisma migrate deploy
```

## 🔐 3. SSL & S3
- **SSL**: Mandatory for NextAuth to function properly.
- **S3 CORS**: Ensure your S3 bucket allows `PUT`/`GET` from `scdsjournal.badya.edu.eg`.

## 🛡️ 4. Rollback Strategy
1. **Frontend**: Use Vercel's **Instant Rollback** to the previous stable build.
2. **Database**: Use PostgreSQL point-in-time recovery (PITR) to restore data state.
3. **Storage**: S3 versioning should be enabled to recover deleted manuscripts.
