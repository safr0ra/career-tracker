# Roadmap

**Product:** Career Tracker  
**Author:** Arina Safronova  
**Approach:** Documentation-first, then modular vertical slices toward a GitHub Pages MVP

---

## Guiding principles

1. Ship a usable local-first MVP before exploring backends.
2. Keep architecture modular so storage can be swapped later.
3. Never commit real personal or employer data.
4. Prefer thin, testable domain logic alongside UI.

Difficulty notes below describe technical scope—not calendar estimates.

---

## Phase 1 — Product planning & documentation ✅

**Deliverables**

- [x] `README.md` — vision, stack, privacy, doc index
- [x] `docs/REQUIREMENTS.md`
- [x] `docs/ARCHITECTURE.md`
- [x] `docs/DATA_MODEL.md`
- [x] `docs/DESIGN_SYSTEM.md`
- [x] `docs/USER_STORIES.md`
- [x] `docs/TEST_PLAN.md`
- [x] `docs/ROADMAP.md`
- [x] Preserve MIT `LICENSE`

**Exit criteria:** Stakeholders can implement Phase 2 without reinventing entities, routes, or tokens.

---

## Phase 2 — Application shell & foundation ✅

**Scope:** Static app skeleton with routing, design tokens, storage adapter, and empty module views.

**Milestones**

| ID | Milestone | Notes |
|----|-----------|-------|
| M2.1 | `index.html` + CSS tokens (light/dark) + shell layout | Sidebar, outlet, responsive drawer |
| M2.2 | Hash router + eight empty views | Titles, empty states, Lucide-style icons |
| M2.3 | `LocalStorageAdapter` + `Meta` + schema bootstrap | Migration stub for v1 |
| M2.4 | Shared components: Button, Modal, Toast, EmptyState, fields | Accessibility baseline |
| M2.5 | Domain validators + ID helper + event bus | No feature CRUD yet beyond Meta/theme |
| M2.6 | Theme persistence (US-12 partial) | Settings appearance wired |

**Decision:** Native ES modules with relative paths (no bundler). Lucide icons inlined via `src/lib/icons.js` for offline-friendly Pages deploys; Google Fonts loaded for Source Sans 3 / Source Serif 4.

**Exit criteria:** Navigable themed shell on GitHub Pages preview; storage round-trip for theme.

---

## Phase 3 — Core application lifecycle ✅

**Scope:** Applications CRUD, list UX, search/filter/sort, Dashboard summaries from LocalStorage. Full Kanban drag-and-drop deferred to Phase 4.

| ID | Milestone | Stories |
|----|-----------|---------|
| M3.1 | Applications repository + forms + list + detail | US-01, US-02, US-04 |
| M3.2 | Search, filter, sort, result counts | US-03 |
| M3.3 | Kanban board + status moves | Deferred to Phase 4 |
| M3.4 | Dashboard counts & upcoming follow-ups | US-06 (calendar events still later) |
| M3.5 | Unit + Playwright application flows | validators, selectors, CRUD e2e |

**Exit criteria:** Full application lifecycle with free-text company snapshot; data persists across reload.

---

## Phase 4 — Interactive Kanban board ✅

**Scope:** Fully functional Kanban using the same applications repository (single source of truth).

| ID | Milestone | Notes |
|----|-----------|-------|
| M4.1 | Seven status columns with live counts | Wishlist → Withdrawn |
| M4.2 | Cards with company, role, dates, priority, work mode, follow-up | Overdue indicators |
| M4.3 | Pointer drag-and-drop (mouse + touch) | Persists status + `updatedAt` |
| M4.4 | Accessible Move to status | Keyboard / non-drag path |
| M4.5 | Board search & filters | Priority, company, work mode |
| M4.6 | Add to column + empty states + toasts | Syncs Applications & Dashboard |
| M4.7 | Unit + Playwright Kanban coverage | Move, persist, filter, drag |

**Exit criteria:** Status moves on the board update LocalStorage and are reflected in Applications/Dashboard after navigation/reload.

---

## Phase 5 — Companies & contacts ✅

**Scope:** Company and Contact CRUD with application linking and schema v2 snapshot migration.

| ID | Milestone | Stories |
|----|-----------|---------|
| M5.1 | Companies CRUD + directory/detail + status stats | US-07 |
| M5.2 | Contacts CRUD + history + follow-up indicators | US-08 |
| M5.3 | Application form company/contact selectors + create-from-form | Relationships |
| M5.4 | Schema v2 migration of snapshots; unlink-on-delete | Data model §4 |
| M5.5 | Unit + Playwright companies/contacts coverage | |

**Exit criteria:** Consistent company ↔ contact ↔ application graph; existing application data migrates without loss; deleting companies/contacts never deletes applications.

---

## Phase 6 — Calendar, events & follow-ups ✅ (current)

**Scope:** Calendar views, event CRUD, follow-up synchronization, dashboard schedule widgets, manual `.ics` export. Schema v3.

| ID | Milestone | Stories |
|----|-----------|---------|
| M6.1 | Month / week / agenda views + navigation + type filters | US-10 |
| M6.2 | Event CRUD, completion, colors, related entity links | US-09 |
| M6.3 | Sync application/contact follow-ups & deadlines; preserve completed history | Follow-ups |
| M6.4 | Dashboard today / interviews / deadlines / overdue / completed | US-06 |
| M6.5 | Per-event `.ics` export (manual import only) | |
| M6.6 | Unit + Playwright calendar coverage | |

**Exit criteria:** Calendar reflects stored events and synced follow-ups; overdue and completed states are correct; `.ics` download works without claiming live sync.

---

## Phase 7 — Analytics and statistics ✅

| ID | Milestone | Stories |
|----|-----------|---------|
| M7.1 | Shared metric engine + milestone/status-history model (schema v4) | US-11 |
| M7.2 | Analytics KPIs from real LocalStorage data (no invented stats) | US-11 |
| M7.3 | Chart.js charts + data-table alternatives + print report | US-11 |
| M7.4 | Date/attribute filters with reset and live refresh | US-11 |
| M7.5 | Dashboard sync via shared calculation helpers | US-11 |
| M7.6 | Unit + Playwright analytics coverage | |

**Exit criteria:** Analytics reflect stored applications only; wishlist excluded from submitted rates; missing history never fabricated; Dashboard and Analytics stay consistent.

Remaining import/export, demo data, and Pages polish move to Phase 8.

---

## Phase 8 — Import, export, backup, settings & demonstration mode ✅

| ID | Milestone | Stories |
|----|-----------|---------|
| M8.1 | JSON backup/restore (merge & replace + auto-backup) | US-13 |
| M8.2 | CSV export (apps/companies/contacts/events/analytics) + formula-safe escaping | US-14 |
| M8.3 | CSV application import (template, mapping, preview, duplicates) | US-14 |
| M8.4 | Demonstration mode (`isDemo` isolation, clear without touching personal data) | US-15 |
| M8.5 | Preferences (theme, date format, week start, defaults) + privacy/storage UI | US-12, US-16 |
| M8.6 | Unit + Playwright coverage for import/export/demo | |

**Exit criteria:** Backups round-trip safely; corrupt files rejected; demo data never mixes into personal deletes incorrectly; Settings explains LocalStorage limits.

---

## Phase 9 — QA, security, performance & CI ✅

| ID | Milestone |
|----|-----------|
| M9.1 | Functional verification + defect fixes (URL XSS defense, search, pagination, debounce) |
| M9.2 | QA documentation under `docs/qa/` (≥60 catalog cases; honest Not Run vs executed) |
| M9.3 | Expanded unit + Playwright (smoke, a11y/security) |
| M9.4 | GitHub Actions CI (lint, unit, Chromium e2e, failure artifacts) |
| M9.5 | Security review + documented browser-only limitations |
| M9.6 | Performance seeds (100/500/1000) + Lighthouse lab snapshot |

**Exit criteria:** CI fails on red tests; security defects found this phase fixed or listed; execution report contains only measured numbers.

Optional follow-ups (portfolio polish): Firefox/WebKit matrix in CI, physical iOS Safari pass, ADR folder, Pages workflow refinements.

---

## Phase 10 — Production readiness & v1.0.0 release ✅

| ID | Milestone |
|----|-----------|
| M10.1 | Production cleanup, version `1.0.0`, Settings version surface |
| M10.2 | Metadata (title, description, OG/Twitter without fake images), favicon, apple-touch, web manifest |
| M10.3 | GitHub Pages workflow (`pages.yml`): test gate → assemble `_site` → deploy-pages |
| M10.4 | Relative assets, `.nojekyll`, `404.html` hash SPA fallback |
| M10.5 | README (demo link, screenshots from real build, guides), CHANGELOG, DEPLOYMENT.md |
| M10.6 | Final automated verification (lint, unit, Playwright) before release tag |
| M10.7 | Post-audit stabilization (AUD-001–009): 320px overflow, Kanban titles, Chart.js vendor, ESLint 10, multi-browser CI, QA matrix |

**Exit criteria:** App marked v1.0.0; Pages workflow present and gated by tests; README/CHANGELOG complete with real screenshots; live demo verified; annotated tag + GitHub Release published by maintainer when permissions allow.

---

## Phase 11 — Future backend readiness (post-MVP)

Not required for portfolio MVP. Technical direction:

1. Keep async repository interfaces.
2. Introduce auth and remote API adapter.
3. Conflict resolution for multi-device sync.
4. Still support export/import as portability escape hatch.

No API keys in the static client for secret material; use proper auth flows if this phase is ever built.

---

## Dependency graph (simplified)

```
Phase 1 Docs
    → Phase 2 Shell + Storage
        → Phase 3 Applications + Dashboard
            → Phase 4 Interactive Kanban
                → Phase 5 Companies + Contacts
                    → Phase 6 Calendar + Events + Follow-ups
                        → Phase 7 Analytics + Statistics
                            → Phase 8 Import/Export + Demo + Settings
                                → Phase 9 QA + Security + Performance + CI
                                    → Phase 10 v1.0.0 + GitHub Pages
                                        → Phase 11 Backend (optional)
```

---

## Tracking

- Use GitHub Issues labeled `phase-2` … `phase-5` mapped to milestones above.
- Each PR should reference user story IDs (`US-xx`) when implementing behavior.
- Update this roadmap checkboxes as phases complete.

---

## Explicit non-goals until post-MVP

- Real employer data samples in-repo  
- Cloud sync  
- Mobile app stores  
- AI writing assistants  
- Paid tiers / tracking pixels  

---

## Phase 1 completion checklist

| File | Status |
|------|--------|
| README.md | Done |
| docs/REQUIREMENTS.md | Done |
| docs/ARCHITECTURE.md | Done |
| docs/DATA_MODEL.md | Done |
| docs/DESIGN_SYSTEM.md | Done |
| docs/USER_STORIES.md | Done |
| docs/TEST_PLAN.md | Done |
| docs/ROADMAP.md | Done |
| LICENSE (MIT preserved) | Done |
