# Career Tracker

A responsive web application that helps students and job seekers manage job and internship applications, track recruitment progress, organize company contacts, schedule interviews, and analyze job search statistics.

**Author:** Arina Safronova  
**License:** [MIT](LICENSE)  
**Language:** English  
**Stack:** HTML5 · CSS3 · Vanilla JavaScript (ES6+ modules) · LocalStorage · Chart.js · Lucide Icons · GitHub Pages · Playwright

---

## Product vision

Career Tracker is a privacy-first, client-side productivity dashboard. All application data stays in the browser via LocalStorage. There is no backend, no accounts, and no API keys—making it safe to host on GitHub Pages and easy to use offline after the first load.

## Features (planned)

| Module | Capabilities |
|--------|----------------|
| **Dashboard** | Snapshot of active applications, upcoming interviews, deadlines, and quick actions |
| **Applications** | Full CRUD, search, filter, and sort by status, company, date, or priority |
| **Kanban Board** | Drag-and-drop status workflow across seven recruitment stages |
| **Companies** | Company profiles linked to applications and contacts |
| **Contacts** | Recruiters and hiring managers with notes and relationship tracking |
| **Calendar** | Interview and deadline scheduling with month/week views |
| **Analytics** | Charts and metrics for conversion rates, activity over time, and status distribution |
| **Settings** | Theme & preferences, CSV import/export, JSON backup/restore, demo mode, privacy & reset |

### Application statuses

Wishlist → Applied → In Review → Interview → Offer · Rejected · Withdrawn

## Privacy & security

- User data is stored **only in LocalStorage** on the device.
- The public repository never contains real employer contacts or personal application data.
- Optional demo data is **fictional** and clearly labeled.
- Imported JSON/CSV files are validated before merge.
- User-generated content is rendered safely (no raw HTML injection).
- No accounts, API keys, or external backend services are required.

> **LocalStorage limits:** Capacity is typically ~5–10 MB per origin and data is tied to the browser profile. Clearing site data, switching browsers, or using private mode will lose stored records. Use export regularly as a backup. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details.

## Documentation

| Document | Description |
|----------|-------------|
| [Requirements](docs/REQUIREMENTS.md) | Functional and non-functional requirements |
| [Architecture](docs/ARCHITECTURE.md) | Application structure, modules, and future backend path |
| [Data model](docs/DATA_MODEL.md) | Entities, relationships, and validation rules |
| [Design system](docs/DESIGN_SYSTEM.md) | Tokens, themes, components, and accessibility |
| [User stories](docs/USER_STORIES.md) | Personas, stories, and acceptance criteria |
| [Test plan](docs/TEST_PLAN.md) | Manual and Playwright automated testing strategy |
| [Roadmap](docs/ROADMAP.md) | Development phases and milestones |
| [QA strategy](docs/qa/TEST_STRATEGY.md) | Phase 9 test strategy |
| [Test execution report](docs/qa/TEST_EXECUTION_REPORT.md) | Measured automated / Lighthouse results |

## Project status

**Phase 9 — QA, security hardening & performance** (current)

Phases 1–8 remain fully functional. Phase 9 adds GitHub Actions CI (lint + unit + Playwright), URL/import security hardening, applications pagination and filter debouncing, expanded automated tests, and QA docs under [`docs/qa/`](docs/qa/TEST_STRATEGY.md). Measured results: [TEST_EXECUTION_REPORT.md](docs/qa/TEST_EXECUTION_REPORT.md).

## Getting started

```bash
# Clone
git clone https://github.com/safr0ra/career-tracker.git
cd career-tracker

# Serve locally (any static server; required for ES modules)
npm start

# Lint + unit tests
npm run lint && npm test

# Playwright e2e (Chromium; install first: npx playwright install chromium)
npm run test:e2e

# Optional: Firefox + WebKit matrix
# PW_BROWSERS=all npx playwright install && PW_BROWSERS=all npm run test:e2e
```

GitHub Pages: serve the repository root with relative asset paths (`./src/…`, `./public/…`) so the app works under `/career-tracker/`.

## Contributing

This is an independent portfolio project. Issues and pull requests are welcome for documentation fixes and, in later phases, feature work aligned with the roadmap.

## License

MIT © 2026 Arina Safronova. See [LICENSE](LICENSE).
