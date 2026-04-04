# Contributing to SCDS Journal 👨‍💻👩‍💻

We welcome contributions from faculty members, students, and professional engineers to improve the SCDS Journal platform.

## 🏛️ 1. Code Style
- **TypeScript**: Mandatory types for all new features.
- **Components**: Use React Server Components (RSC) by default; only use `use client` when interactivity is required.
- **Linting**: Ensure `npm run lint` passes before every PR.
- **Formatting**: Use Prettier with the project configuration.

## 🌲 2. Branching Strategy
- **`main`**: Production-ready, stable code only.
- **`develop`**: Integration branch for new features.
- **`feature/name`**: Individual work branches.
- **`fix/name`**: Urgent bug fix branches.

## 🛡️ 3. Submission Rules
1. **Never commit secrets**: Check your `.env` and `.gitignored` files.
2. **Review Policy**: All pull requests must be reviewed by at least one faculty engineer or lead developer.
3. **Tests**: Ensure any new features are accompanied by manual verification of the end-to-end manuscript lifecycle.
