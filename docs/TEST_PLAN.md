# Test Plan

**Product:** Career Tracker  
**Primary automation:** Playwright  
**Scope:** Manual exploratory testing + automated E2E; unit tests for pure domain logic as implementation lands

---

## 1. Objectives

1. Verify CRUD, navigation, and persistence for all modules.
2. Guard privacy/safety behaviors (safe render, import validation, no real PII in fixtures).
3. Confirm responsive shell and theme behavior.
4. Provide a repeatable smoke suite suitable for local runs and future CI.

---

## 2. Test environments

| Layer | Environment |
|-------|-------------|
| Browsers | Chromium (required), Firefox & WebKit (should) via Playwright |
| Viewports | 375×667, 768×1024, 1280×800 |
| Themes | Light and dark |
| Data | Empty store; fictional fixtures; large synthetic sets (~200 applications) for perf smoke |

Serve the static app with a local static server (e.g. `npx serve` or Playwright `webServer` config).

---

## 3. Test levels

### 3.1 Unit (Phase 2+)

Pure functions without DOM:

- Validators (enums, dates, salary range, URLs)
- Selectors (filter/sort, analytics aggregates)
- CSV serialization escaping
- Schema migration helpers
- Import normalization (dangling FK cleanup)

Runner: Node test runner or Vitest/Jest—choice deferred to Phase 2; keep tests framework-light.

### 3.2 Component / integration (optional)

If a lightweight harness is added, test modal focus trap and form error wiring. Otherwise cover via Playwright.

### 3.3 End-to-end (Playwright)

Primary safety net for user-visible flows.

### 3.4 Manual / exploratory

Accessibility spot checks, visual polish, drag-and-drop feel, chart readability.

---

## 4. Fixtures policy

- All committed fixtures use **fictional** companies, people, and contact details.
- Never record LocalStorage dumps from real job searches into the repository.
- Prefer generating data in `tests/fixtures/` or via Playwright `addInitScript` / API helpers that call repositories once exposed on `window` for tests only (guard behind `?e2e=1` or import map—document the chosen hook).

---

## 5. Playwright suite outline

Suggested files under `tests/e2e/`:

| Spec | Coverage |
|------|----------|
| `smoke.spec.js` | App loads; nav to each module; no console errors on empty state |
| `applications.spec.js` | Create, persist, search, edit, delete, validation (Phase 3) |
| `kanban.spec.js` | Empty board, accessible move, persist/sync, search/filters, pointer drag (Phase 4) |
| `companies-contacts.spec.js` | Company/contact CRUD, duplicate detection, linking, migration, unlink-on-delete (Phase 5) |
| `calendar.spec.js` | Event CRUD, views, validation, follow-up sync, dashboard overdue (Phase 6) |
| `analytics.spec.js` | Empty state, KPIs/charts from seeded data, filters, dashboard sync, no contact PII (Phase 7) |
| `settings-import-export.spec.js` | Theme persist, demo load/clear, JSON backup merge, CSV export/template, destructive confirm (Phase 8) |
| `smoke.spec.js` | All modules load; global search → applications query (Phase 9) |
| `a11y-security.spec.js` | Landmarks, modal Escape, labels, theme keyboard, no javascript: href, mobile drawer (Phase 9) |
| `a11y-smoke.spec.js` | Critical paths have labels; optional axe injection |

Unit coverage:
- `tests/unit/domain.test.js` — application entities, validators, selectors, Kanban helpers
- `tests/unit/companies-contacts.test.js` — company/contact entities, repos, duplicate detection, referential unlink, schema migration
- `tests/unit/calendar-events.test.js` — event validation, selectors, ICS, follow-up sync, schema v3
- `tests/unit/analytics.test.js` — metric rules, filters, milestones, schema v4 migration, dashboard parity
- `tests/unit/import-export.test.js` — CSV escaping/injection, JSON validate/merge/replace, CSV import duplicates, demo isolation, preferences

### Example acceptance mapping

| Story | Spec |
|-------|------|
| US-01–04 | `applications.spec.js` |
| US-05 | `kanban.spec.js` |
| US-07–08 | `companies-contacts.spec.js` |
| US-09–10 | `calendar.spec.js` |
| US-11 | `analytics.spec.js` |
| US-12–16 | `settings-import-export.spec.js` |

---

## 6. Detailed E2E scenarios

### 6.1 Application CRUD

1. Start with empty storage.
2. Create application “Frontend Intern” with status Wishlist.
3. Assert visible in list and Wishlist Kanban column.
4. Edit status to Applied; assert both views.
5. Filter status=Applied; assert one row.
6. Delete with confirm; assert empty state.

### 6.2 Persistence

1. Create company + application.
2. Reload page.
3. Assert records remain.
4. Clear site storage via Settings reset; assert empty.

### 6.3 Import validation

1. Import malformed file (missing `schemaVersion`); expect error toast/banner; data unchanged.
2. Import valid export; assert counts.
3. Import with HTML in notes (`<img onerror=…>`); assert text shown escaped / as text, no script execution.

### 6.4 Quota / error paths (manual or simulated)

- Simulate `QuotaExceededError` via stubbed adapter if feasible; assert user-visible message.

---

## 7. Accessibility testing

| Method | Frequency |
|--------|-----------|
| Keyboard-only walkthrough of shell, forms, modal, kanban move | Each release candidate |
| Screen reader spot check (VoiceOver/NVDA) on forms and toasts | Milestone reviews |
| Contrast check against design tokens | When tokens change |
| Optional `@axe-core/playwright` on main routes | CI weekly / on PR |

Defects logged with severity: Blocker (cannot complete task) → Critical → Major → Minor.

---

## 8. Performance checks (lightweight)

- Empty load: interactive shell < 3s on reference laptop.
- 200 applications: list filter responds < 100ms perceived; Kanban remains usable.
- Chart render does not freeze UI > 1s for MVP data sizes.

Not a formal benchmark suite in Phase 1–3; record notes in PR when regressions are obvious.

---

## 9. Privacy & security test cases

| ID | Case | Expected |
|----|------|----------|
| SEC-01 | Notes contain `<script>` | Rendered as text |
| SEC-02 | Import `javascript:` URL | Rejected by URL validator |
| SEC-03 | Repo fixtures | No real emails/phones of known employers |
| SEC-04 | Network tab during use | No unexpected third-party beacons with user content |

---

## 10. Exit criteria for MVP release

- All P0 user stories have automated or documented manual pass.
- Playwright smoke + applications + import-export green on Chromium.
- No open Blocker/Critical bugs.
- README privacy and LocalStorage limitations accurate.
- Demo data clearly fictional.

---

## 11. CI recommendation (Phase 3+)

```text
install deps → start static server → playwright test
```

Cache browsers; upload HTML report on failure. GitHub Actions workflow added when `package.json` exists.

---

## 12. Bug triage template

```text
Title:
Module:
Severity:
Steps:
Expected:
Actual:
Viewport/Browser:
Data state (empty/demo/custom):
```
