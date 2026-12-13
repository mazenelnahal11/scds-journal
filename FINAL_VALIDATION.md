# Final presentation verification — 29 November 2026

The optimized production journal runs at **http://127.0.0.1:3000**. Its AI citation-auditing feature is presented as a research concept at **/research**, on the homepage, and in manuscript management. The local startup command runs the journal and captured-email worker independently of GPU inference.

## Executed checks

| Check | Result |
| --- | --- |
| TypeScript and ESLint | Passed; zero lint warnings |
| Unit, security and recorded-contract tests | 84 passed |
| Isolated database/storage integration | 4 passed |
| Live HTTP acceptance | 5 groups passed, including 12 public/auth pages |
| Retained Python service tests | 18 passed |
| Production build | Passed; final compilation 6.7 seconds |
| npm dependency audit | Zero vulnerabilities |
| Lockfile install dry run | Passed |
| Standalone packaging script syntax | Passed |
| Browser acceptance | Editor sign-in, manuscript metadata-to-contributors, editorial controls, search filtering, and keyboard navigation passed |
| Responsive research page | Passed at 320, 390, 768, 1024 and 1280 pixels |
| Final browser form audit | Zero unnamed controls or unlabelled fields on the checked author, editor and search forms |
| Tablet editorial panel | Fits inside its 504-pixel content pane at a 768-pixel viewport |

The default test command reports 94 cases: 84 execute in the unit profile and ten are environment-selected cases. The integration and HTTP commands execute their corresponding cases against the actual local database/storage and running server. The SQL Server suites are configured separately in CI against a disposable SQL Server database.

Unit-only V8 coverage of the included library/server modules measures **69.67% lines, 81.69% branches and 75.78% functions**. Workflow integration, HTTP and browser checks provide additional verification of the running application.

## Final warm local response measurements

Ten measured requests follow two warmups for each route. Times include receipt of the full HTTP response body on this machine.

| Route | Median | P95 |
| --- | --- | --- |
| Homepage | 17.7 ms | 30.3 ms |
| About | 11.4 ms | 13.6 ms |
| Browse | 2.1 ms | 2.6 ms |
| Research concept | 2.8 ms | 7.2 ms |
| Health | 1.9 ms | 2.4 ms |

This measurement describes warm loopback HTTP responses. Browser rendering and institutional hosting have their own performance measurements.

## Delivered changes

- Patched Next.js 15, React 19, authentication, SMTP, validation, CSS and build-tool dependencies. Removed unused animation and bundler packages.
- Local WOFF2 fonts with included font licenses; server-rendered presentation content; lightweight CSS loading and navigation states.
- Concurrent homepage queries, bounded featured results, smaller issue queries, and a 60-second public catalogue cache refreshed immediately after publication.
- Publication-status filtering across public pages and research-area counts; institutional board profiles; eight configured research areas.
- Early authenticated-dashboard redirects, accessible form names, keyboard-focused mobile navigation, a corrected tablet layout, and clean dashboard scrolling.
- Publication supports registered DOIs and online-first articles, with optional issue assignment.
- Explicit concept mode, guarded inference endpoints, resilience to earlier model-file paths, and a research explanation page linked from the footer and editorial view.
- Disposable test databases, complete PDF fixtures, reproducible HTTP/performance/coverage commands, and expanded CI checks.
- Node.js 22 container configuration, credential/cache exclusions, explicit production packaging configuration, and startup health verification.

## Reproduce and present

Read [TEST_CASES.md](TEST_CASES.md) for the case matrix and walkthrough. Run:

```powershell
npm run check
npm run test:integration
npm run build
npm run local:start
$env:JOURNAL_HTTP_ORIGIN = 'http://127.0.0.1:3000'
npm run test:http
npm run test:performance
```

Private local account credentials are in `.local-data/local-accounts.json`; captured email messages are in `.local-data/mail`. The website presents the real journal workflow and the research concept. Test fixtures remain in their isolated test profile.

The institutional deployment profile uses university SQL Server, private S3 storage and Microsoft 365/university SMTP. [UNIVERSITY_SERVICES.md](UNIVERSITY_SERVICES.md) records the IT-supplied connection, sender, certificate, storage and scheduling settings.

Evidence is saved in `artifacts/readiness/`: `quality.log`, `integration.log`, `http-tests.log`, `python-tests.log`, `coverage.log`, `build.log`, `dependency-audit.json`, `performance.json`, `browser-checks.json`, and the final desktop/mobile JPEG previews.
