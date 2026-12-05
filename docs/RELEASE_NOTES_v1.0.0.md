# Release notes — Career Tracker v1.0.0

**Date:** 2026-12-05  
**Tag (to create after Pages verification):** `v1.0.0`

## Highlights

Career Tracker v1.0.0 is the first portfolio MVP release: a local-first job and internship application tracker that runs entirely in the browser and is prepared for GitHub Pages at `https://safr0ra.github.io/career-tracker/`.

### Implemented

- Dashboard, Applications (CRUD + pagination), Kanban (drag-and-drop), Companies, Contacts, Calendar (+ ICS), Analytics (Chart.js), Settings
- LocalStorage persistence with schema migrations through v4
- JSON backup (merge/replace), CSV import/export, demonstration mode isolation
- Preferences: theme, date format, week start, defaults
- Security hardening for URLs and CSV formula injection
- CI (lint, unit, Playwright) and Pages deploy workflow gated by tests
- App version `v1.0.0` shown in Settings

### Verification (local, this release branch)

| Check | Result |
|-------|--------|
| `npm run lint` | Passed |
| `npm test` (unit) | Passed |
| `npm run test:e2e` (36 Chromium) | Passed |
| Relative assets under `/career-tracker/` | Assets HTTP 200; hash route + refresh OK in local Pages simulation |
| Live GitHub Pages deploy | **Not verified** until repository Pages source is GitHub Actions and `pages.yml` succeeds on `main` |

### Known limitations

- LocalStorage only — no sync, no encryption by the app
- Chart.js CDN required for charts
- Automated WebKit ≠ physical iPhone; WCAG 2.2 AA not claimed
- See [CHANGELOG.md](../CHANGELOG.md) and [docs/DEPLOYMENT.md](DEPLOYMENT.md)

## How to publish the GitHub Release

1. Merge this PR to `main`.
2. Enable Pages (Actions source) and confirm a green **Deploy GitHub Pages** run.
3. Manually verify the live checklist in `docs/DEPLOYMENT.md`.
4. Tag and create the Release:

```bash
git tag -a v1.0.0 -m "Career Tracker v1.0.0"
git push origin v1.0.0
```

Paste highlights from this file / CHANGELOG into the GitHub Release body.
