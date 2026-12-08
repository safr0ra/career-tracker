# Deployment — GitHub Pages

**Public URL:** https://safr0ra.github.io/career-tracker/

Career Tracker is a static ES-module app. Hash routing (`#/applications`, …) means a full page refresh on a hash URL reloads `index.html` and restores the route in JavaScript.

## Prerequisites

1. Repository: `safr0ra/career-tracker`
2. GitHub Actions enabled
3. Pages source set to **GitHub Actions** (Settings → Pages → Build and deployment → Source)

## Workflow

`.github/workflows/pages.yml` runs on pushes to `main` (and `workflow_dispatch`):

1. **Gate:** `npm ci` → lint → unit tests → Playwright on Chromium, Firefox, and WebKit  
2. **Build:** copy `index.html`, `404.html`, `.nojekyll`, `public/`, `src/` (including `src/vendor/chart.auto.js`) into `_site/`  
3. **Deploy:** `actions/deploy-pages`

CI on pull requests is `.github/workflows/ci.yml` (lint/unit + per-browser e2e matrix) and does not deploy.

## LocalStorage and deploys

- Publishing new static files does **not** clear visitors’ LocalStorage for `https://safr0ra.github.io`.
- Switching origins (e.g. `localhost` ↔ GitHub Pages) uses **separate** storage buckets.
- Users should export JSON backups before clearing site data.

## Asset paths

All app assets use relative URLs (`./src/…`, `./public/…`). `index.html` writes a dynamic `<base href>` via `document.write` (project root `/` locally; `/career-tracker/` on `*.github.io`). Prefer the canonical URL with a trailing slash: `https://safr0ra.github.io/career-tracker/`.

Chart.js is **not** loaded from a CDN; the Pages artifact includes the vendored ESM bundle at `src/vendor/chart.auto.js`.

## Verification checklist (verified December 2026)

- [x] Open https://safr0ra.github.io/career-tracker/ (HTTP 200)
- [x] Navigate modules via sidebar; refresh on `#/analytics` still works
- [x] Light / dark theme toggle persists
- [x] Demonstration mode loads and exits without wiping unrelated personal data model guarantees
- [x] Create/export flows work on the live origin (isolated test profiles)
- [x] Browser console showed no unexpected errors on measured production runs (Chromium)
- [x] Deploy workflow succeeded after toast overlay fix (#11) and remains the publish path for `main`

## Creating the GitHub Release (manual)

After the release commit is on `main` and Pages is verified:

```bash
git tag -a v1.0.0 -m "Career Tracker v1.0.0"
git push origin v1.0.0
```

Then create a GitHub Release from the tag using notes from `CHANGELOG.md` / `docs/RELEASE_NOTES_v1.0.0.md`.

Cloud Agents with a read-only `gh` CLI cannot publish the Release themselves — an authorized maintainer must create it in the GitHub UI or with a token that allows `releases: write`.
