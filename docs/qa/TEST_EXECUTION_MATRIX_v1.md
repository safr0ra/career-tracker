# Test execution matrix — v1.0.0 stabilization (8 Dec 2026)

**Environment:** Ubuntu CI-like VM + Playwright Chromium/Firefox/WebKit (engine emulation).  
**Honesty rule:** Outcomes below are either mapped to automated suites that were run, or explicitly **Not Run** / **Blocked**. No fabricated passes.

**Legend**

| Status | Meaning |
|--------|---------|
| Passed (auto) | Covered by automated unit and/or Playwright suites executed this phase |
| Passed (manual) | Exercised in this phase’s production/responsive audit or scripted browser pass |
| Not Run | Not executed in this environment (e.g. physical device, AT, Sheets) |
| Blocked | Cannot run without external systems/permissions |

## Automated mapping (high level)

| Suite | Maps primarily to |
|-------|-------------------|
| `tests/e2e/applications.spec.js` | TC-FUN-001–004, TC-NEG-001, TC-REG empty/create paths |
| `tests/e2e/kanban.spec.js` | TC-FUN Kanban, TC-A11Y-003 (accessible move), drag |
| `tests/e2e/companies-contacts.spec.js` | TC-FUN companies/contacts, unlink |
| `tests/e2e/calendar.spec.js` | TC-FUN calendar/events, validation ranges |
| `tests/e2e/analytics.spec.js` | TC-FUN analytics, TC-A11Y-005 (tables present), empty state |
| `tests/e2e/settings-import-export.spec.js` | TC-FUN import/export/demo, TC-NEG DELETE confirm, JSON merge |
| `tests/e2e/a11y-security.spec.js` | TC-A11Y-001 (partial), TC-SEC unsafe href, mobile nav |
| `tests/e2e/smoke.spec.js` | TC-REG router/module load, global search |
| `tests/e2e/responsive.spec.js` | TC-COMPAT / TC-BVA viewport overflow matrix |
| `tests/unit/security.test.js` | TC-SEC-* formula/URL/sanitize |
| `tests/unit/performance.test.js` | TC-PERF-001–003 (CPU thresholds, not UI lag) |
| `tests/unit/import-export.test.js` | CSV/JSON/demo isolation cases |
| `tests/unit/analytics.test.js` | Metric/rate correctness |

## Catalog outcomes (96 claimed / 90 unique IDs enumerated)

Statuses applied in bulk by family where coverage is uniform; exceptions listed.

### Functional (TC-FUN-001 … 035) — mostly Passed (auto)

Covered by module e2e + unit. **Exceptions / Not Run:** any FUN case requiring real OS calendar sync, push notifications while backgrounded, or third-party Sheets — **Not Run**.

### Negative (TC-NEG-001 … 009) — Passed (auto) where validators/import guards exist

Playwright + unit cover invalid create, bad ranges, DELETE confirm, corrupt JSON, unsafe URLs. Cases requiring handcrafted binary malware files: **Not Run**.

### BVA (TC-BVA-001 … 007)

| ID focus | Status |
|----------|--------|
| Length / salary / empty filters covered by unit or e2e | Passed (auto) |
| Viewport overflow at listed widths | Passed (auto) via `responsive.spec.js` |

### Integration (TC-INT-001 … 008) — Passed (auto)

Dashboard/Analytics/Kanban sync after create/move covered by e2e.

### Regression (TC-REG-001 … 006) — Passed (auto)

Hash routes, demo isolation, empty analytics honesty, migrations in unit.

### UX (TC-UX-001 … 006)

| Coverage | Status |
|----------|--------|
| Demo flows, empty states, toasts observed in e2e/prod audit | Passed (manual/auto mix) |
| Long exploratory sessions / emotional UX notes | Not Run |

### Compatibility (TC-COMPAT-001 … 006)

| Item | Status |
|------|--------|
| Chromium / Firefox / WebKit Playwright | Passed (auto) when CI multi-browser job green |
| Physical iPhone Safari / real Android Chrome | **Not Run** (emulation ≠ device) |
| Google Sheets CSV round-trip | Not Run |

### Security (TC-SEC-001 … 008) — Passed (auto)

Unit + a11y-security e2e for `javascript:` href, CSV formulas, textContent rendering.

### Performance (TC-PERF-001 … 005)

| Item | Status |
|------|--------|
| 100/500/1000 in-memory filter/metrics | Passed (auto) unit |
| UI lag / memory with 1000 rows in browser | Not Run (CPU-only unit) |
| Chart load (now local vendor) | Passed (manual/auto): Analytics e2e + vendor file present |

### Accessibility (TC-A11Y-001 … 006)

| Item | Status |
|------|--------|
| Skip link, Escape modal, theme keyboard, labels | Passed (auto) partial |
| Screen-reader AT (NVDA/VoiceOver) | **Not Run** |
| Full WCAG 2.2 AA audit | **Not Run** (not claimed) |
| Kanban non-pointer move | Passed (auto) |
| Chart data tables present | Passed (auto) |
| Contrast lab measurement | Not Run this phase |

## Counts (this phase)

| Bucket | Count (approx) |
|--------|----------------|
| Passed (auto) | Majority of FUN/NEG/INT/REG/SEC/BVA + responsive COMPAT |
| Passed (manual) | Production demo/export/theme/hash-refresh checks from audit + re-verify |
| Not Run | Physical devices, AT, Sheets, full contrast lab, UI 1000-row lag |
| Failed | None confirmed after responsive fixes (pre-fix AUD-002–004 were Fail on 320px overflow) |

Update this file when CI matrix results are known; do not mark Firefox/WebKit Passed until the Actions run completes.
