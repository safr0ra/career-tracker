# Test Execution Report — Phase 9 (+ Phase 10 re-verification)

**Product:** Career Tracker  
**Branch (Phase 9):** `cursor/phase-9-qa-security-performance-6693`  
**Branch (Phase 10 re-run):** `cursor/phase-10-v1-release-pages-6693`  
**Executed:** 2026-12-05 (Europe/Tallinn)  
**Environment:** Ubuntu CI-like VM, Node 22, Playwright Chromium, static `serve` on `:4173` (Pages path sim on `:4180`)

**Honesty rule:** Only measured results are listed. Catalog cases without a matching automated or manual run remain **Not Run**.

---

## 1. Summary totals

| Bucket | Count | Notes |
|--------|------:|-------|
| Catalog test cases (`TEST_CASES.md`) | 96 | Baseline inventory |
| Catalog executed (manual fill) | 0 | No full manual pass this run |
| Catalog **Not Run** | 96 | Intentional until mapped/executed |
| Automated unit assertions (Node suites) | 57 | All **Passed** (`npm test`) |
| Automated Playwright tests (Chromium) | 36 | All **Passed** (`npm run test:e2e`) |
| ESLint | 1 job | **Passed** (`npm run lint`) |
| Failed automated | 0 | — |
| Defects found this phase | 5 | See `BUG_REPORTS.md` (all fixed) |
| Remaining known limitations | 5 | Documented in `BUG_REPORTS.md` |

---

## 2. Automated unit results

Command: `npm test`

| Suite | Result |
|-------|--------|
| `tests/unit/domain.test.js` | Passed |
| `tests/unit/companies-contacts.test.js` | Passed |
| `tests/unit/calendar-events.test.js` | Passed |
| `tests/unit/analytics.test.js` | Passed |
| `tests/unit/import-export.test.js` | Passed |
| `tests/unit/security.test.js` | Passed |
| `tests/unit/performance.test.js` | Passed |

### Performance micro-benchmarks (`npm run perf:seed`)

Fictional in-memory datasets (CPU only; not browser paint):

| N apps | filter/sort | metrics | status+funnel |
|-------:|-----------:|--------:|--------------:|
| 100 | 0.42 ms | 0.58 ms | 0.15 ms |
| 500 | 0.33 ms | 0.68 ms | 0.11 ms |
| 1000 | 0.64 ms | 1.95 ms | 0.20 ms |

Unit suite thresholds also passed (1000-row filter &lt; 250 ms; 500-row metrics &lt; 200 ms).

---

## 3. Automated Playwright results

Command: `npm run test:e2e` (project: chromium)

| Spec | Tests | Result |
|------|------:|--------|
| `smoke.spec.js` | 9 | Passed |
| `a11y-security.spec.js` | 6 | Passed |
| `applications.spec.js` | 2 | Passed |
| `kanban.spec.js` | 4 | Passed |
| `companies-contacts.spec.js` | 3 | Passed |
| `calendar.spec.js` | 3 | Passed |
| `analytics.spec.js` | 4 | Passed |
| `settings-import-export.spec.js` | 5 | Passed |
| **Total** | **36** | **Passed** |

Firefox / WebKit: **Not Run** in this execution (optional `PW_BROWSERS=all`). Automated WebKit is **not** a physical iPhone test.

---

## 4. Lighthouse (actual)

Tool: `lighthouse@12.2.0` headless Chrome against `http://127.0.0.1:4173/#/dashboard` (empty LocalStorage).

| Category / metric | Score / value |
|-------------------|---------------|
| Performance category | **0.89** |
| Accessibility category | **0.95** |
| LCP | **3.3 s** (`numericValue` ≈ 3338 ms) |
| FCP | **2.4 s** |
| CLS | **≈ 0.00012** (display ~0) |
| TBT | **0 ms** |

These scores are lab results on this VM; they are **not** field data and do **not** claim WCAG 2.2 AA compliance.

---

## 5. Defects

| ID | Severity | Status |
|----|----------|--------|
| BUG-901 unsafe `javascript:` href via JSON import | Major | Fixed |
| BUG-902 global search Phase 3 stub | Minor | Fixed |
| BUG-903 analytics chart thrash on keystroke | Major | Fixed |
| BUG-904 unbounded applications table | Major | Fixed |
| BUG-905 calendar location scheme validation | Minor | Fixed |

---

## 6. CI

GitHub Actions workflow: `.github/workflows/ci.yml`  
Runs on PRs and pushes to `main`: `npm ci` → `lint` → `unit` → Playwright Chromium → uploads report artifacts on failure. Job fails if any step fails (no `continue-on-error` on tests).

---

## 7. Coverage gaps (explicit)

- Full manual traversal of all 96 catalog cases: **Not Run**
- Screen-reader AT verification (NVDA/VoiceOver): **Not Run**
- Physical iPhone Safari: **Not Run**
- Firefox/WebKit Playwright matrix: **Not Run** (this report)
- Lighthouse on Analytics with 1000 LocalStorage rows: **Not Run**
- **Live** GitHub Pages origin (`https://safr0ra.github.io/career-tracker/`): **Not verified** until Pages is enabled and `pages.yml` succeeds on `main`

---

## 8. Phase 10 re-verification (v1.0.0 packaging)

Re-run on `cursor/phase-10-v1-release-pages-6693` after version/metadata/Pages workflow changes:

| Command / check | Result |
|-----------------|--------|
| `npm run lint` | Passed (0 errors, 0 warnings) |
| `npm test` | Passed (all unit suites) |
| `npm run test:e2e` | **36 passed** (Chromium, ~25 s) |
| Local Pages sim (`python3 -m http.server` root with `/career-tracker/` tree) | Trailing-slash and `index.html` URLs: assets resolve under `/career-tracker/src/…`; no asset 404s |
| Hash navigation + reload on `#/analytics` under `/career-tracker/` | Passed |
| Local root `http://127.0.0.1:4173/` after `<base>` bootstrap | Passed (`/src/main.js`, no asset 404s) |
| Production deploy to github.io | Later verified live (HTTP 200); see §9 |

---

## 9. v1.0.0 stabilization (8 Dec 2026, Europe/Tallinn)

Branch: `cursor/stabilization-release-v1-6693`

| Command / check | Result |
|-----------------|--------|
| `npm run lint` (ESLint 10) | Passed |
| `npm test` | Passed |
| `CI=true npm run test:e2e` | **134 passed** across Chromium + Firefox + WebKit (includes new `responsive.spec.js`); 1 WebKit settings test flaked once then passed on retry |
| `npm audit` / `npm audit --omit=dev` | **0 vulnerabilities** |
| Page overflow after AUD-002–004 fixes (demo data, widths 320–1440) | **No page-level overflow** (`scrollWidth ≤ clientWidth + 1`) |
| Chart.js | Vendored `src/vendor/chart.auto.js` (no CDN) |
| Catalog matrix | See `TEST_EXECUTION_MATRIX_v1.md` — physical iOS / full AT still **Not Run** |
