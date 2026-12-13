# SCDS Journal — Academic Research Platform 🎓

The **SCDS Journal** is a professional, peer-reviewed academic platform built specifically for the **School of Computing and Data Science at Badya University**. It automates the end-to-end lifecycle of scholarly publishing—from manuscript submission and blind peer review to digital publication and research cluster categorization.

## 🍱 Key Features
- **Manuscript Lifecycle**: Automated workflows for authors, reviewers, and editors.
- **Double-Blind Review**: Automated identity redaction to ensure unbiased academic evaluation.
- **Research Clusters**: Specialized areas including Artificial Intelligence, cybersecurity, and Bioinformatics.
- **Digital Publishing**: Automated generation of article DOIs, PDF linking, and versioning.
- **Staff Hardened**: High-security RBAC (Role-Based Access Control) and IDOR protection.

## 🛠️ Tech Stack
- **Framework**: Next.js 14 (App Router)
- **API**: tRPC (End-to-end Typesafety)
- **Database**: PostgreSQL with Prisma ORM
- **Auth**: NextAuth.js v5 (auth.js)
- **Styling**: Tailwind CSS & Framer Motion
- **Email**: University SMTP / Microsoft 365
- **Storage**: AWS S3 Compatible

## 🚀 Quick Start
```bash
# Clone the repository
git clone <repository-url>

# Install dependencies
npm install

# Set up environment
cp .env.example .env

# Initialize database
npx prisma db push
npx prisma db seed

# Run locally
npm run dev
```

For detailed instructions, see [SETUP.md](./SETUP.md).
