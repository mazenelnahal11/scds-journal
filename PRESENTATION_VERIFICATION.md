# Presentation verification - 13 December 2026

The local journal runs at **http://127.0.0.1:3000**. The presentation profile uses SQLite, local PDF storage, immediate signup and in-app reviewer invitations. AI citation auditing is shown in its research concept view.

## Completed checks

| Check | Result |
|---|---|
| TypeScript and lint | Passed |
| Default automated test profile | 87 passed; 11 environment-selected cases |
| Disposable database/storage workflow profile | 5 passed |
| Live HTTP acceptance | 5 groups passed |
| Full Chrome workflow | 20 checks passed |
| JavaScript page errors during the browser workflow | 0 |
| HTTP 5xx responses during the browser workflow | 0 |
| Permanent presentation logins and role screens | All 6 accounts passed |
| Prepared presentation manuscripts | 5 scenarios |
| Production build | Passed |
| Production dependency audit | 0 reported vulnerabilities |

The Chrome workflow exercised immediate signup and authenticated entry, password-assistance behavior with email paused, metadata and contributors, saved draft reload, PDF upload, final submission, reviewer assignment, in-app invitation acceptance, two blinded reviews, editorial acceptance, publication through the article permalink, public PDF download, citation copy, search refresh, administrator role changes, analytics, sign-out and public layouts at 390, 768 and 1440 pixels.

The presentation accounts were checked independently: author drafts, each reviewer's pending invitation, section-editor decision restrictions, Editor-in-Chief publication access, and administrator analytics. A published presentation article was opened anonymously. Temporary browser fixtures were removed afterward; the prepared presentation accounts and manuscripts remain.

## Presentation changes

- `JOURNAL_EMAIL_ENABLED=false` pauses new outgoing mail and queue delivery. Signup signs in immediately, and actual email-verification timestamps retain their meaning.
- Reviewer invitations are visible in the reviewer portal, with accept/decline actions.
- Password assistance directs users to journal administration while email is paused.
- Publication supports a normal article permalink when a DOI is absent, and navigates to the created article identifier.
- Six reproducible accounts and five manuscript stages are prepared with `npm run demo:setup`.
- README instructions cover a fresh local installation and the presentation walkthrough.

The repository's CI includes unit, isolated SQLite workflow and separate SQL Server checks. This local run used the SQLite presentation profile. The production audit gate evaluates runtime dependencies; compatible development dependency patches were also applied.
