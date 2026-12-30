# Engineering notes

## Requirements and acceptance criteria

1. Import trusted, user-provided Instagram JSON or ZIP without authentication.
2. Reject invalid input and missing list groups; normalize accounts and deduplicate.
3. Distinguish followers, following, mutual, not following back and followers only.
4. Search, sort, paginate and export exactly the filtered accounts as CSV.
5. Compare two complete personal snapshots (same account, oldest first).
6. Support mobile and desktop, keyboard focus, contrast, reduced motion and error states.
7. No user data transmission, persisted credentials, or third party scripts. Vercel-ready build.

## Design decisions

Use Next.js with static prerendering of the main page, client hydration and no data endpoints. Worker keeps parsing off the UI thread. A hash-set based analysis is linear in account count; display is bounded to 12 rows, search/sort memoized. Privacy wins over background refresh and persisted history.

## Threat model and tradeoffs

Malformed JSON, hostile links, excessive file sizes, oversized decompressed archive, duplicate exports and CSV formula injection are addressed by strict format checks and bounded worker operation. Input archive files are never written to disk, and unrelated export entries are skipped. CSP allows inline scripts required for Next hydration; this is defense in depth, not a full security audit. External links use a fixed Instagram hostname and safe link attributes. Export coverage, timestamp provenance and account continuity cannot be verified. Complete same-account all-time exports are required for reliable conclusions; comparison is session-only. No live monitoring or auto-unfollow. A reload discards the snapshots.

## Release checklist

- Unit tests, lint, TypeScript, production build, dependency audit and responsive interaction smoke test.
- Deploy from a Git repository through Vercel, verify response headers and worker loads after deployment.
- Future iterations: test more real-world export fixtures supplied by consenting users, accessibility audit and browser performance measurements on large imports.

## Validation report (2026-12-30)
- Nine unit tests passed, including a 60,000-account fixture.
- Production Chromium smoke test passed: demo, JSON/ZIP imports, search, CSV, pagination, snapshot comparison, invalid import, clear, responsive overflow check and security headers.
- Desktop and 390px mobile renders reviewed.
- Production dependency audit reported zero known vulnerabilities at review time.
- Type checking, lint and Next.js production build passed.
- Remaining scope: no actual personal Instagram export was supplied; tests use synthetic fixtures. No independent penetration test or cross-browser compatibility audit has been performed.
