# Security Standards & Hardening 🛡️

The SCDS Journal has undergone a **Staff-level security audit** to ensure its production readiness and data integrity.

## 🛡️ 1. IDOR Protection (Insecure Direct Object Reference)
Every mutation (confirming upload, submitting review, updating user role) now performs a server-side ownership check:
- **`ctx.session.user.id`**: Verified against the `authorId` or `reviewerId` on the target record.
- **Access Control**: Users cannot manipulate manuscripts they do not own, even if they guess the UUID.

## 🙈 2. Double-Blind Review Enforcement
The `submissions.getById` procedure automatically redacts reviewer data for authors:
- **Redaction Logic**: Names and emails are stripped when the requestor is the manuscript's author.
- **Confidential Notes**: Editor-only comments are filtered to prevent leakage of internal deliberation.

## 🔐 3. Password Complexity (Staff Hardened)
- **Minimum Requirements**: 8 characters, 1 uppercase, 1 lowercase, 1 number, and 1 special character.
- **Dual Verification**: Password confirmation field implemented on the frontend and validated as a shared schema on the backend.

## 🏗️ 4. Administrative Safety
- **Anti-Lockout**: Admins are prevented from self-demoting.
- **Anti-Solo-Admin**: The system ensures at least one global administrator is active at all times.
