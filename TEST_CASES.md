# Journal verification

Run commands from the repository root with Node.js 22. The presentation profile uses a loopback URL, SQLite, signed local PDF storage, and captured local email. The deployment profile uses SQL Server, S3, and university SMTP.

| Cases | Verification | Command |
| --- | --- | --- |
| Types and lint | Route contracts, database types, React components, zero lint warnings | `npm run check` |
| Access control | Author ownership, editor area restrictions, accepted reviewer assignments, coauthor conflicts, deactivated accounts | `npm test` |
| Blind peer review | Authors receive anonymized reviewer data; reviewers receive anonymized manuscript data | `npm test` and `npm run test:integration` |
| Authentication | External email registration, encrypted verification email, duplicate registration, purpose-bound one-use verification and password reset | `npm run test:integration` |
| Storage | Signed uploads and downloads, content types, malformed PDFs, signature tampering, traversal protection, immutable committed manuscript | `npm run test:integration` |
| Publication | Actual PDF upload, submission, two independent reviews, acceptance, publication, duplicate protection | `npm run test:integration` |
| Email queue | Payload encryption, tamper detection, worker claims, retries, sensitive-payload removal after delivery | `npm test` |
| AI presentation | Concept mode is the default; inference/PDF endpoints stop before network or manuscript access; recorded research contracts retain provenance | `npm test` |
| Public performance | Homepage queries run concurrently; featured work is bounded; issue metadata omits article collections; public counts respect publication status | `npm test` |
| Running website | Public and author routes, PNG integrity, security headers, authentication redirects, search, health and cron protection | `npm run test:http` with `JOURNAL_HTTP_ORIGIN` set |
| Retained model service | Queue recovery, request authentication, PDF parsing, evidence retrieval and response validation | `python -m unittest discover -s services/citation-ai -p "test_*.py"` |
| Build | Production compilation, static routes and bundle sizes | `npm run build` |
| Coverage | Measured unit-test coverage for library and server code | `npm run test:coverage` |

## Reproduce the local workflow tests

`npm run test:integration` creates a unique `journal_test.db`, applies the local schema, exercises real database transactions and storage, and removes its own test directory. It uses a complete PDF fixture and its own accounts. Presentation data remains in `.local-data/journal.db`.

The SQL Server suites run when `TEST_DATABASE_URL` identifies a disposable database ending in `_test`. They remain separate from the SQLite presentation tests.

## Verify the running production build

```powershell
npm run build
npm run local:start
$env:JOURNAL_HTTP_ORIGIN = 'http://127.0.0.1:3000'
npm run test:http
npm run test:performance
```

The HTTP suite exercises the actual web server. It visits public pages, checks real asset bytes, and tests access boundaries. The browser pass additionally covers mobile navigation, form interaction, editorial pages, image loading, horizontal overflow, accessibility checks, console errors, and warm-page navigation timing. Saved evidence lives in `artifacts/readiness/`.

## Present the project

1. Open the homepage and browse the research areas and publications.
2. Show author guidelines, account registration and the author dashboard.
3. Open an editorial manuscript and explain reviewer assignment, blind review, revision, acceptance and publication.
4. Open **Citation Auditing Research** from the footer or the editorial concept card. Explain the source-passage workflow, the two model assessments, uncertainty, evidence excerpts and the editor's decision.
5. Use the paper as the research evidence. GPU-backed serving is the next deployment stage. The journal presentation operates with the AI feature in concept mode.

Local account credentials are stored privately in `.local-data/local-accounts.json`. Local verification/reset messages are captured in `.local-data/mail`. Keep both folders private.
