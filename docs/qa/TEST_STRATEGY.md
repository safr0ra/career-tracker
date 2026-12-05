# Test Strategy — Career Tracker Phase 9

**Product:** Career Tracker (local-first, GitHub Pages)  
**Author:** Arina Safronova  
**Scope:** Quality assurance for Modules Dashboard → Settings after Phase 8  
**Date:** 2026-12-05

---

## 1. Objectives

1. Verify functional correctness of all shipped modules against `docs/REQUIREMENTS.md` and user stories.
2. Prevent regressions with automated unit + Playwright suites on every PR (`main`).
3. Assess security of a browser-only LocalStorage app (XSS, unsafe URLs, CSV injection, malicious imports).
4. Measure client-side performance on large fictional datasets (100 / 500 / 1,000 applications).
5. Document accessibility and responsive checks without over-claiming WCAG compliance.

## 2. Test levels

| Level | Tooling | Ownership |
|-------|---------|-----------|
| Unit / domain | Node ESM scripts under `tests/unit/` | CI + local `npm test` |
| Static quality | ESLint 9 flat config | CI `npm run lint` |
| End-to-end | Playwright (Chromium default; Firefox/WebKit via `PW_BROWSERS=all`) | CI + local |
| Manual / exploratory | Checklists in `TEST_CASES.md` | Human QA |
| Performance | `npm run perf:seed` + optional Lighthouse | Agent / human |
| Security review | Unit security suite + code review | Agent / human |

## 3. Environments

- **Browsers (automated):** Chromium (required CI). Firefox and WebKit when `PW_BROWSERS=all` — **not** equivalent to a physical iPhone.
- **Viewports:** 320, 375, 390, 430, 768, 1024, 1440, 1920 (manual + selected Playwright viewport tests).
- **Data:** Empty LocalStorage, fictional demo mode, synthetic perf seeds. Never production user dumps.

## 4. Entry / exit criteria

**Entry:** Phases 1–8 merged; app boots from repository root via static server.

**Exit (Phase 9 PR):**

- `npm run lint` and `npm test` pass.
- `npm run test:e2e` (Chromium) passes.
- GitHub Actions workflow present and fails the job when tests fail.
- QA docs published under `docs/qa/` with ≥60 test cases; results not invented.
- Known security issues found in this phase fixed or documented as limitations.

## 5. Risk-based priorities

| Priority | Areas |
|----------|--------|
| P0 | Data loss on import/replace, XSS via `href`, corrupt backup handling |
| P1 | CRUD persistence, Kanban sync, analytics accuracy, demo isolation |
| P2 | Preferences, print, a11y polish, multi-browser |
| P3 | Optional Pages deploy polish |

## 6. Traceability

Requirements ↔ cases live in `REQUIREMENTS_TRACEABILITY_MATRIX.md`. Automated coverage is necessary but not sufficient; many usability/compatibility cases remain manual (`Not Run` until executed).

## 7. Browser-only security limitations (accepted)

- LocalStorage is **not encrypted** and is origin-scoped.
- No server-side auth; anyone with device access can read site data.
- CDN Chart.js is a supply-chain dependency (pinned version).
- Clearing site data / private mode erases records — backups are user responsibility.

## 8. Related documents

- `TEST_CASES.md` — catalog (≥60 cases)
- `REQUIREMENTS_TRACEABILITY_MATRIX.md`
- `BUG_REPORTS.md` — defects found this phase
- `TEST_EXECUTION_REPORT.md` — measured run results
