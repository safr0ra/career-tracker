# Deployment — GitHub Pages

**Intended public URL:** https://safr0ra.github.io/career-tracker/

Career Tracker is a static ES-module app. Hash routing (`#/applications`, …) means a full page refresh on a hash URL reloads `index.html` and restores the route in JavaScript.

## Prerequisites

1. Repository: `safr0ra/career-tracker`
2. GitHub Actions enabled
3. Pages source set to **GitHub Actions** (Settings → Pages → Build and deployment → Source)

## Workflow

`.github/workflows/pages.yml` runs on pushes to `main` (and `workflow_dispatch`):

1. **Gate:** `npm ci` → lint → unit tests → Playwright Chromium  
2. **Build:** copy `index.html`, `404.html`, `.nojekyll`, `public/`, `src/` into `_site/` (tests and `node_modules` are **not** published)  
3. **Deploy:** `actions/deploy-pages`

CI on pull requests remains in `.github/workflows/ci.yml` and does not deploy.

## LocalStorage and deploys

- Publishing new static files does **not** clear visitors’ LocalStorage for `https://safr0ra.github.io`.
- Switching origins (e.g. `localhost` ↔ GitHub Pages) uses **separate** storage buckets.
- Users should export JSON backups before clearing site data.

## Asset paths

All app assets use relative URLs (`./src/…`, `./public/…`). `index.html` writes a dynamic `<base href>` via `document.write` (project root `/` locally; `/career-tracker/` on `*.github.io` or when the path starts with `/career-tracker/`). Prefer the canonical URL with a trailing slash: `https://safr0ra.github.io/career-tracker/`. `serve.json` sets `cleanUrls: false` for local `npm start`.

## Verification checklist (after first green deploy)

- [ ] Open https://safr0ra.github.io/career-tracker/
- [ ] Navigate modules via sidebar; refresh on `#/analytics` still works
- [ ] Light / dark theme toggle persists
- [ ] Create an application; reload; record remains
- [ ] Load demo mode; exit demo; personal empty state restored
- [ ] Browser console shows no unexpected errors on empty store

**Do not claim production success until this checklist is completed on the live origin.**

## Creating the GitHub Release (manual)

After `v1.0.0` is on `main` and Pages is verified:

```bash
git tag -a v1.0.0 -m "Career Tracker v1.0.0"
git push origin v1.0.0
```

Then create a GitHub Release from the tag using notes from `CHANGELOG.md`.
