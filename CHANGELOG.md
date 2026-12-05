# Changelog

All notable changes to Career Tracker are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project uses [Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-12-05

First production-ready portfolio release of the local-first Career Tracker MVP.

### Added

- Full application modules: Dashboard, Applications, Kanban, Companies, Contacts, Calendar, Analytics, Settings
- LocalStorage persistence with schema migrations through v4 (milestones / status history)
- CSV import (template, mapping, preview, duplicate skip) and CSV exports (applications, companies, contacts, events, analytics)
- JSON backup / restore with merge or replace, validation, and automatic pre-replace backup download
- Demonstration mode with fictional `isDemo` data isolated from personal records
- Preferences: theme (light / dark / system), date format, week start, default status / sort / calendar view
- Chart.js analytics with filters, accessible data tables, and print-friendly report
- GitHub Actions CI (lint, unit, Playwright) and Pages deploy workflow (tests gate deploy)
- QA documentation under `docs/qa/`
- App version surface in Settings (`v1.0.0`)

### Security

- Safe external `http(s)` href helper; sanitize unsafe URL schemes on JSON import
- CSV formula-injection neutralization
- User content rendered via `textContent` (no HTML injection helpers)

### Performance

- Applications list pagination (50 rows) and debounced text filters
- Analytics filter debounce
- Large-dataset CPU benchmarks for 100 / 500 / 1,000 fictional applications

### Known limitations

- LocalStorage is browser-specific and not encrypted by the app
- No cross-device sync or accounts
- Chart.js loads from a pinned CDN (charts may be unavailable offline)
- Automated WebKit ≠ physical iPhone testing; full WCAG 2.2 AA not claimed
- GitHub Pages live URL requires repository Pages settings + successful workflow run

[1.0.0]: https://github.com/safr0ra/career-tracker/releases/tag/v1.0.0
