# Bug Reports — Phase 9 QA

Defects discovered during Phase 9 inspection. **Do not invent defects.** Severity: Blocker / Major / Minor / Info.

---

## BUG-901 — Unsafe `javascript:` URLs could become `href` after JSON import

| Field | Value |
|-------|-------|
| **ID** | BUG-901 |
| **Severity** | Major (security) |
| **Module** | Import / Applications / Companies / Contacts |
| **Found** | 2026-12-05 code review + unit reproduction |
| **Steps** | 1. Craft backup JSON with `sourceUrl` / `website` / `linkedin` = `javascript:alert(1)`. 2. Merge import. 3. Open detail view. |
| **Expected** | Unsafe schemes rejected or stripped; never used as `href`. |
| **Actual** | Entities stored raw URLs; detail views set `href` directly (forms/validators blocked UI path only). |
| **Status** | **Fixed** — `sanitizeUrlFields` on JSON import; `safeExternalHref` at render; calendar location scheme validation tightened. |
| **Tests** | `tests/unit/security.test.js`, `tests/e2e/a11y-security.spec.js` |

---

## BUG-902 — Global search still showed Phase 3 stub toast

| Field | Value |
|-------|-------|
| **ID** | BUG-902 |
| **Severity** | Minor (product debt) |
| **Module** | Shell |
| **Found** | 2026-12-05 |
| **Steps** | Enter text in top search; press Enter. |
| **Expected** | Navigate to Applications with query applied. |
| **Actual** | Toast: “Global search will filter applications in Phase 3.” |
| **Status** | **Fixed** — hash `#/applications?q=…`; router parses query; Applications seeds search box. |
| **Tests** | `tests/e2e/smoke.spec.js` |

---

## BUG-903 — Analytics rebuilt all Chart.js instances on every filter keystroke

| Field | Value |
|-------|-------|
| **ID** | BUG-903 |
| **Severity** | Major (performance) |
| **Module** | Analytics |
| **Found** | 2026-12-05 |
| **Steps** | Open Analytics with data; type in country/company/industry filters quickly. |
| **Expected** | Debounced or incremental updates. |
| **Actual** | Destroy + recreate all charts per `input` event. |
| **Status** | **Fixed** — 220ms debounce on text filters. |

---

## BUG-904 — Applications table rendered unbounded DOM for large lists

| Field | Value |
|-------|-------|
| **ID** | BUG-904 |
| **Severity** | Major (performance) |
| **Module** | Applications |
| **Found** | 2026-12-05 |
| **Steps** | Load hundreds of applications; open list. |
| **Expected** | Pagination or virtualization. |
| **Actual** | Full `forEach` row render; search rebuilt entire table each keystroke. |
| **Status** | **Fixed** — page size 50 + pager; 200ms debounce on text filters. |

---

## BUG-905 — Event location with non-http URL schemes not fully validated

| Field | Value |
|-------|-------|
| **ID** | BUG-905 |
| **Severity** | Minor (security defense-in-depth) |
| **Module** | Calendar validators |
| **Found** | 2026-12-05 |
| **Steps** | Set location to `javascript:alert(1)` via crafted payload. |
| **Expected** | Validator rejects URL-like schemes that are not http(s). |
| **Actual** | Only locations already matching `^https?:` were URL-validated. |
| **Status** | **Fixed** — any `scheme:` location must pass `isValidUrl` (http/https). |

---

## Remaining known limitations (not defects)

1. LocalStorage is unencrypted and browser-profile specific.
2. Chart.js loaded from jsDelivr CDN (pinned); offline chart failure falls back to tables/toasts.
3. Automated WebKit ≠ physical iPhone Safari testing.
4. Full WCAG 2.2 AA audit with assistive technology not completed this phase — do not claim compliance.
5. Firefox/WebKit e2e not run in default CI (Chromium only); optional via `PW_BROWSERS=all`.
