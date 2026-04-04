# Local Setup Guide 🛠️

Follow these instructions to initialize a local development environment for the SCDS Journal.

## 📋 Prerequisites
- **Node.js**: v18.17+ or v20.x
- **Database**: PostgreSQL (v14+)
- **OS**: Windows / macOS / Linux
- **Storage**: AWS S3 or compatible (MinIO, R2)

## 🏗️ 1. Installation
```bash
# Clone and install
npm install
```

## 🔐 2. Configuration
Copy the template and provide your credentials:
```bash
cp .env.example .env
```
Key requirements:
- `DATABASE_URL`: Your PostgreSQL connection string.
- `RESEND_API_KEY`: For transactional emails (verification, notifications).
- `S3_BUCKET`: For manuscript and author document storage.

## 🗄️ 3. Database Initialization
```bash
# Push schema and generate Prisma Client
npx prisma db push

# Seed initial research clusters and test accounts
npm run seed
```

## 🚀 4. Run Development Server
```bash
npm run dev
```
Accessible at [http://localhost:3000](http://localhost:3000).

## 🛠️ Operational Tools
- **Admin Management**: `npx tsx scripts/admin-utils.ts`
- **Pre-Production Purge**: `npx tsx scripts/purge-placeholders.ts --dry-run`
