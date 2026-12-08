# Changelog

All notable changes to Career Tracker are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project uses [Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-12-08

First official portfolio release of the local-first Career Tracker MVP, including post-audit stabilization.

### Added

- Full application modules: Dashboard, Applications, Kanban, Companies, Contacts, Calendar, Analytics, Settings
- LocalStorage persistence with schema migrations through v4
- CSV import/export and JSON backup/restore (merge/replace + auto-backup)
- Demonstration mode with fictional `isDemo` isolation
- Preferences: theme, date format, week start, defaults
- Chart.js analytics via **vendored** ESM bundle (`src/vendor/chart.auto.js`) — no CDN at runtime
- GitHub Actions CI (lint, unit, Playwright on Chromium / Firefox / WebKit) and Pages deploy gated by the same checks
- Responsive overflow regression suite (`tests/e2e/responsive.spec.js`)
- QA execution matrix for the v1 catalog (`docs/qa/TEST_EXECUTION_MATRIX_v1.md`)

### Fixed

- AUD-002 / AUD-003 / AUD-004: page-level horizontal overflow at 320px on Analytics, Calendar, and Contacts (contained tables/cards; calendar toolbar wrap; no global `overflow-x: hidden` mask)
- AUD-005: Kanban card titles/companies wrap on multiple lines; actions moved below heading for readability
- Toast overlay blocking Settings delete clicks (pointer-events + dismiss timer pause/resume) — prior #11

### Security

- Safe external `http(s)` href helper; sanitize unsafe URL schemes on JSON import
- CSV formula-injection neutralization
- User content via `textContent`

### Changed

- ESLint upgraded to v10.x
- Chart.js declared as a runtime dependency and bundled with esbuild into `src/vendor/`
- Removed body-level `overflow-x: hidden` so layout defects cannot be hidden

### Known limitations

- LocalStorage is browser-specific and not encrypted by the app
- No cross-device sync or accounts
- Playwright engines ≠ physical iPhone Safari; WCAG 2.2 AA not claimed
- Full 96-case manual/AT catalog still partially Not Run (see QA matrix)

[1.0.0]: https://github.com/safr0ra/career-tracker/releases/tag/v1.0.0
