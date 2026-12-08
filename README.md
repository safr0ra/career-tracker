# Career Tracker

A responsive, privacy-first web application that helps students and job seekers manage job and internship applications, track recruitment progress, organize company contacts, schedule interviews, and analyze job search statistics — entirely in the browser.

**Live Demo:** https://safr0ra.github.io/career-tracker/  

Verified on GitHub Pages (Actions deploy) after the v1.0.0 stabilization pass (December 2026). Data stays in your browser’s LocalStorage for that origin only.

**Version:** 1.0.0  
**Author:** Arina Safronova  
**License:** [MIT](LICENSE)  
**Language:** English  

---

## Screenshots

Captured from the running local build with demonstration data (December 2026).

![Dashboard — desktop](docs/screenshots/dashboard-desktop.png)

![Kanban board — desktop](docs/screenshots/kanban-desktop.png)

![Analytics — desktop](docs/screenshots/analytics-desktop.png)

![Analytics — dark theme](docs/screenshots/analytics-desktop-dark.png)

![Mobile navigation](docs/screenshots/mobile-nav.png)

---

## Main features

| Module | Capabilities |
|--------|----------------|
| **Dashboard** | Snapshot of totals, response rate, today’s events, overdue follow-ups, and quick actions |
| **Applications** | Full CRUD, search, filter, sort, pagination (50 rows), milestones / status history |
| **Kanban Board** | Drag-and-drop status workflow across seven recruitment stages |
| **Companies** | Company profiles linked to applications and contacts |
| **Contacts** | Recruiters and hiring managers with notes and relationship tracking |
| **Calendar** | Interview and deadline scheduling; month / week views; `.ics` export |
| **Analytics** | Chart.js charts, conversion metrics, filters, accessible data tables, print report |
| **Settings** | Theme & preferences, CSV import/export, JSON backup/restore, demo mode, privacy & reset |

### Application statuses

Wishlist → Applied → In Review → Interview → Offer · Rejected · Withdrawn

---

## Technology stack

| Layer | Choice |
|-------|--------|
| Markup / style | HTML5, CSS3 (custom properties, light & dark themes) |
| Logic | Vanilla JavaScript (ES6+ modules) |
| Persistence | Browser LocalStorage (schema migrations) |
| Charts | Chart.js 4.4.7 (vendored ESM bundle under `src/vendor/`, no CDN) |
| Icons | Inline SVG (Lucide-style) |
| Hosting target | GitHub Pages (static) |
| Quality | ESLint 10, Node test runner, Playwright (Chromium, Firefox, WebKit in CI) |

No backend, accounts, or API keys are required.

---

## Application architecture

```
index.html          → shell markup, metadata, CSS entry
src/main.js         → boot
src/app/            → router, shell, version, notify
src/views/          → feature modules (dashboard, applications, …)
src/data/           → repositories, storage, migrations, demo data
src/domain/         → statuses, validation helpers
src/services/       → analytics, import/export, ics, reminders
src/styles/         → design tokens and components
public/             → favicon, icons, web manifest
```

- **Hash routing** (`#/dashboard`, `#/applications`, …) so refresh and deep links work on GitHub Pages without a server rewrite.
- **Repository interfaces** stay async-friendly for a possible future remote adapter (see roadmap).
- Full design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Repository structure

```
.
├── index.html                 # App shell
├── 404.html                   # Pages SPA fallback → index.html
├── .nojekyll                  # Disable Jekyll on Pages
├── package.json               # Scripts & version 1.0.0
├── CHANGELOG.md
├── LICENSE                    # MIT
├── public/                    # Static assets (favicon, manifest)
├── src/                       # Application source
├── tests/                     # Unit + Playwright
├── docs/                      # Specs, QA, screenshots, deployment
└── .github/workflows/         # ci.yml + pages.yml
```

---

## Installation

```bash
git clone https://github.com/safr0ra/career-tracker.git
cd career-tracker
npm install

# Serve locally (required for ES modules)
npm start
# → open http://127.0.0.1:4173/ (or the port printed by the static server)
```

Any static file server that serves the repository root works. Relative asset paths (`./src/…`, `./public/…`) support both localhost and `/career-tracker/` on Pages.

---

## User guide

1. **Add applications** from Dashboard or Applications (`Add application`). Fill company, position, status, dates, and optional notes / URL.
2. **Move status** on the Kanban board (drag cards) or edit the application form.
3. **Companies & contacts** under Network — link them to applications as you go.
4. **Calendar** for interviews and deadlines; export `.ics` for Apple / Google / Outlook.
5. **Analytics** for conversion rates and charts; use filters; print a report if needed.
6. **Backup** regularly from Settings → Export JSON. Prefer export before clearing site data.

Keyboard: focus search with the header shortcut; Escape closes dialogs; Skip link jumps to main content.

---

## Demonstration mode

Settings → **Demonstration mode** loads fictional applications, companies, contacts, and events (`isDemo` flag).

- Personal LocalStorage records are preserved while demo is active.
- Exiting demo removes demo rows only and restores your personal workspace.
- Demo content is clearly labeled and never belongs in the public repository as “real” data.

---

## Testing

```bash
npm run lint          # ESLint
npm test              # Unit tests (node:test)
npm run test:e2e      # Playwright (Chromium locally; all browsers when CI=1)
npm run vendor:chart  # Rebuild Chart.js ESM bundle into src/vendor/
```

Full browser matrix locally:

```bash
PW_BROWSERS=all npx playwright install
PW_BROWSERS=all npm run test:e2e
```

CI (`.github/workflows/ci.yml`) runs lint, unit, and Playwright on **Chromium, Firefox, and WebKit**.  
Pages deploy (`.github/workflows/pages.yml`) **gates** publish on lint, unit, and the same multi-browser e2e suite.

Automated browsers are emulators/engines — **not** a substitute for physical iPhone Safari.

Manual / QA docs: [docs/TEST_PLAN.md](docs/TEST_PLAN.md), [docs/qa/](docs/qa/TEST_STRATEGY.md).

---

## Data privacy and storage limitations

- Data lives **only** in LocalStorage for the current origin (e.g. `localhost` vs GitHub Pages are separate stores).
- Typical capacity ~5–10 MB; not encrypted by the app.
- Clearing site data, another browser, or private mode loses records unless you exported JSON/CSV.
- No accounts, tracking pixels, or server-side storage.
- External job links are restricted to safe `http(s)` URLs; CSV exports neutralize formula injection.
- See Settings → Privacy for app version, schema version, and storage prefix.

---

## Known limitations

- No cross-device sync or multi-user accounts.
- Chart.js from CDN — charts need network on first load of that view.
- Automated WebKit ≠ physical iPhone Safari certification.
- Full WCAG 2.2 AA conformance is **not** claimed; automated a11y checks cover smoke paths.
- Live demo depends on repository Pages settings and a successful deploy workflow (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

---

## Future development roadmap

Phases 1–9 (docs through QA/CI) and Phase 10 (v1.0.0 release packaging & Pages) are implemented for the portfolio MVP.

Optional post-MVP:

1. Keep async repository interfaces.
2. Auth + remote API adapter.
3. Conflict resolution for multi-device sync.
4. Keep export/import as the portability escape hatch.

Details: [docs/ROADMAP.md](docs/ROADMAP.md).

---

## Deployment (GitHub Pages)

Intended URL: **https://safr0ra.github.io/career-tracker/**

1. Enable **Settings → Pages → Source: GitHub Actions**.
2. Merge to `main` (or run **Deploy GitHub Pages** via `workflow_dispatch`).
3. Wait for `.github/workflows/pages.yml` (tests must pass before assemble/deploy).
4. Verify the checklist in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Publishing static files does **not** wipe visitors’ LocalStorage on that origin.

**Release tag (manual after verification):**

```bash
git tag -a v1.0.0 -m "Career Tracker v1.0.0"
git push origin v1.0.0
```

Use [CHANGELOG.md](CHANGELOG.md) for GitHub Release notes.

---

## Documentation index

| Document | Description |
|----------|-------------|
| [CHANGELOG](CHANGELOG.md) | Release history |
| [Deployment](docs/DEPLOYMENT.md) | Pages setup & verification |
| [Requirements](docs/REQUIREMENTS.md) | Functional / non-functional requirements |
| [Architecture](docs/ARCHITECTURE.md) | Modules and future backend path |
| [Data model](docs/DATA_MODEL.md) | Entities and validation |
| [Design system](docs/DESIGN_SYSTEM.md) | Tokens, themes, a11y |
| [User stories](docs/USER_STORIES.md) | Personas and acceptance criteria |
| [Test plan](docs/TEST_PLAN.md) | Manual + Playwright strategy |
| [Roadmap](docs/ROADMAP.md) | Phases and milestones |
| [QA reports](docs/qa/TEST_EXECUTION_REPORT.md) | Measured automated results |

---

## Author

**Arina Safronova** — portfolio project.

Issues and pull requests are welcome for documentation fixes and features aligned with the roadmap.

---

## License

MIT © 2026 Arina Safronova. See [LICENSE](LICENSE).
