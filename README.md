# Carbon

A privacy-first Instagram connection analyzer in Next.js. Import your own Instagram JSON export and find accounts that do not follow you back. No backend, login, scraping, analytics, or account credentials.

## Getting started

Requirements: Node.js 22.18+ (24 recommended), npm.

```sh
npm ci
npm run dev
```

Visit http://localhost:3000. Demo data is fictional and optional.

## Import

In Instagram's Accounts Center, use **Your information and permissions** → **Export your information**. Choose your Instagram profile, followers and following, export to device, all time and JSON. Import a ZIP of up to 64 MB or select all followers_*.json and following.json files from the same export. Export names/labels can vary; unsupported formats are rejected.

Carbon shows the snapshot from your export, not live Instagram data. Import oldest then latest snapshots from the same account in one session to see new and missing followers. Missing followers may reflect renamed, disabled or deleted accounts, not necessarily unfollows. No automatic account actions. Carbon cannot identify a missing final numbered file or whether an export was complete, so ensure all parts are included.

## Deployment to Vercel

Import this repository from the Vercel dashboard. Framework preset: Next.js. Root: repository root. Build: npm run build (default), install: npm ci. No environment variables, services, API keys or migrations. Deploy. Use Node 24 if available.

## Validation

```sh
npm test
npm run lint
npm run check
npm run build
```

Node's built-in test runner verifies account differences, split files, format validation, snapshot comparisons, CSV and a large data regression.

## Architecture and privacy

- Next.js App Router, React, TypeScript, CSS and Lucide icons.
- Relationship files parsed in a dedicated Web Worker; ZIP filtering extracts only named relationship JSON files. 64 MB input/uncompressed limit, 300,000 accounts per category and 60-second timeout.
- Hash sets compute relationship differences in O(n+m), then searchable, sortable, paginated display.
- In-memory snapshots only, cleared on reload or explicit Clear data. CSV downloads only when requested by the user. Links open Instagram only when clicked.
- Strict username validation, no rendering of arbitrary HTML, no remote resources or tracking, restrictive response headers.
- No official interface provides this tool with full personal-account follower/following lists for real-time use; avoid scraping and password collection.

See [engineering notes](docs/engineering.md) for assumptions and limitations.

Browser regression suite (after a production build):

```sh
npx playwright install chromium
npm run test:e2e
```

The suite exercises real JSON and ZIP imports using the app's Web Worker, demo, search, CSV download, pagination, comparison, errors, clearing, mobile layout and response headers.
