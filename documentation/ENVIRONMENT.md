# Environment Variable Configuration 🔐

The SCDS Journal requires a comprehensive `.env` file for functional operation. 

## 🏗️ Mandatory Core Variables

| Variable | Purpose | Format |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection | `postgresql://user:pass@host:port/db` |
| `DIRECT_URL` | Prisma direct connection | `postgresql://user:pass@host:port/db` |
| `AUTH_SECRET` | NextAuth encryption key | `openssl rand -base64 32` |
| `NEXT_PUBLIC_APP_URL` | Production application URL | `https://scdsjournal.badya.edu.eg` |

## 📧 Email (Resend)
- **`RESEND_API_KEY`**: Obtain from [Resend](https://resend.com).
- **`EMAIL_FROM`**: The sender address (must be a verified domain).

## 🗃️ Storage (S3)
- **`S3_BUCKET`**: Name of the manuscript storage bucket.
- **`S3_REGION`**: AWS region (e.g., `me-central-1`).
- **`S3_ACCESS_KEY`**: AWS IAM User access key.
- **`S3_SECRET_KEY`**: AWS IAM User secret key.

## 🛡️ Best Practices
1. **Never commit `.env`**: Ensure it is ignored by git.
2. **Rotating Secrets**: All keys (S3, Resend) should be rotated yearly.
3. **Environment Isolation**: Maintain separate buckets/databases for Staging and Production.
