# Free Cloud Hosting Guide (\$0/month)

Run the entire SCDS Journal platform — web application, PostgreSQL database, S3 PDF storage, and live Citation AI microservice — on free tiers with no credit card required.

## Architecture (\$0/month)

| Component | Free Provider | Free Allowance |
|---|---|---|
| **Next.js Web App** | Vercel Hobby | Unlimited hobby deployments, HTTPS, global CDN |
| **PostgreSQL Database** | Neon or Supabase | 500 MB free Postgres (more than enough for thousands of submissions) |
| **PDF Storage (S3)** | Supabase Storage or Cloudflare R2 | 1 GB (Supabase) / 10 GB (R2), S3-compatible presigned URLs |
| **Live Citation AI** | Hugging Face Spaces (Docker) | 2 vCPU, 16 GB RAM, 50 GB disk — runs `DeBERTa-v3-base-mnli-fever-anli` smoothly |

---

## Step 1 — Deploy the Citation AI Service to Hugging Face Spaces (Free)

1. Log in to Hugging Face CLI:
   ```powershell
   hf auth login
   ```
2. Create a free Docker Space (e.g. `YOUR_USERNAME/scds-citation-ai`) on [huggingface.co/new-space](https://huggingface.co/new-space) with **SDK: Docker (Blank)** and **Hardware: CPU basic (free)**.
3. Push `services/citation-ai/` files (`Dockerfile`, `open_backend.py`, `open_manifest.json`, `job_server.py`, `pdf_tools.py`, `service.py`, and rename `HF_SPACE_README.md` to `README.md` in the Space repo).
4. In the Space **Settings → Secrets**, add:
   - `CITATION_AI_TOKEN` = `<generate a 64-char hex secret>`
5. Once built, verify health at:
   `https://<your-username>-scds-citation-ai.hf.space/health`

---

## Step 2 — Create Free PostgreSQL + S3 Storage (Neon / Supabase)

1. Create a free project on [neon.tech](https://neon.tech) or [supabase.com](https://supabase.com) and copy the PostgreSQL `DATABASE_URL`.
2. Push the PostgreSQL schema from your local terminal:
   ```powershell
   $env:DATABASE_URL = "postgresql://..."
   npm run db:push:postgres
   ```
3. (Optional for PDF uploads) Create a private S3 bucket in Supabase Storage (S3 protocol enabled) or Cloudflare R2 and note `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET_NAME`, and `MINIO_ENDPOINT`.

---

## Step 3 — Deploy the Next.js Web App to Vercel (Free)

1. Import `https://github.com/mazenelnahal11/scds-journal` on [vercel.com/new](https://vercel.com/new).
2. Vercel automatically detects `vercel.json` and runs `npm run build:vercel`.
3. Add these **Environment Variables** in Vercel Project Settings:

```env
DATABASE_URL="postgresql://..."
NEXTAUTH_SECRET="<64-char random hex>"
CRON_SECRET="<64-char random hex>"
EMAIL_OUTBOX_KEY="<64-char random hex>"
NEXTAUTH_URL="https://your-app.vercel.app"
NEXT_PUBLIC_APP_URL="https://your-app.vercel.app"
AUTH_TRUST_HOST="true"

# Live Citation AI (connected to your free Hugging Face Space)
CITATION_AI_MODE="live"
CITATION_AI_SERVICE_URL="https://<your-username>-scds-citation-ai.hf.space"
CITATION_AI_TOKEN="<same token from HF Space Secret>"
CITATION_AI_MANIFEST_PATH="services/citation-ai/open_manifest.json"
CITATION_AI_TIMEOUT_MS="180000"

# Instant signup without SMTP (or configure SMTP/Resend later)
JOURNAL_EMAIL_ENABLED="false"

# S3-compatible PDF Storage (Supabase S3 / Cloudflare R2)
AWS_REGION="auto"
AWS_ACCESS_KEY_ID="..."
AWS_SECRET_ACCESS_KEY="..."
AWS_S3_BUCKET_NAME="scds-journal-files"
MINIO_ENDPOINT="https://..."
```

4. Deploy! Open `https://your-app.vercel.app` and verify `/api/health`.
