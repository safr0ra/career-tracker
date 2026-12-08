# Release notes — Career Tracker v1.0.0

**Date:** 2026-12-08 (Europe/Tallinn)  
**Tag:** `v1.0.0` (create after Pages verification on the release commit)

## Highlights

Local-first job & internship tracker for students and job seekers. Runs entirely in the browser; hosts on GitHub Pages.

**Live demo:** https://safr0ra.github.io/career-tracker/

### Included

- Dashboard, Applications, Kanban, Companies, Contacts, Calendar, Analytics, Settings
- Demo mode, CSV/JSON import-export, themes, hash routing
- Vendored Chart.js (offline-friendly once the app shell and vendor bundle are cached)
- CI: lint, unit, Playwright Chromium + Firefox + WebKit
- Responsive overflow fixes for 320px (Contacts, Calendar, Analytics)
- Kanban multiline titles for readability

### Verification expectations

| Check | Expected |
|-------|----------|
| `npm run lint` | Pass |
| `npm test` | Pass |
| `CI=true npm run test:e2e` | Pass on Chromium, Firefox, WebKit |
| Production Pages | HTTP 200 after green `pages.yml` |

### Not claimed

- Physical iPhone Safari certification
- Full WCAG 2.2 AA conformance
- Cloud sync

## Maintainer release steps

1. Merge the stabilization PR after CI green.
2. Confirm Pages deploy succeeds for the merge commit.
3. `git tag -a v1.0.0 -m "Career Tracker v1.0.0" && git push origin v1.0.0`
4. Publish GitHub Release from the tag using this file + CHANGELOG.
