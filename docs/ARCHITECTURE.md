# Architecture

**Product:** Career Tracker  
**Style:** Modular monolith (client-side)  
**Runtime:** Static SPA-like multi-view app on GitHub Pages

---

## 1. Design principles

1. **Local-first** — persistence through a storage adapter; UI never talks to LocalStorage directly.
2. **Modular views** — each product module owns its UI and wires into shared services.
3. **Thin domain layer** — entities, validation, and queries live outside the DOM.
4. **Backend-ready** — repositories implement an interface so LocalStorage can later be swapped for HTTP/API.
5. **Safe by default** — text content via DOM APIs / escaping; no unsanitized HTML from user input.
6. **Progressive enhancement within SPA constraints** — works with JS enabled (required for CRUD); semantic HTML and ARIA throughout.

---

## 2. High-level diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        index.html                            │
│  shell: sidebar · topbar · main outlet · toast · modals      │
└────────────────────────────┬────────────────────────────────┘
                             │
         ┌───────────────────┼───────────────────┐
         ▼                   ▼                   ▼
   ┌───────────┐      ┌────────────┐      ┌─────────────┐
   │  Router   │─────▶│   Views    │─────▶│ Components  │
   │ (hash/    │      │ Dashboard, │      │ forms,      │
   │  path)    │      │ Apps, …    │      │ tables, …   │
   └───────────┘      └─────┬──────┘      └─────────────┘
                            │
                            ▼
                   ┌────────────────┐
                   │  App services  │
                   │ events, theme, │
                   │ toast, i18n    │
                   └────────┬───────┘
                            │
                            ▼
                   ┌────────────────┐
                   │  Domain / API  │
                   │ repositories,  │
                   │ validators,    │
                   │ selectors      │
                   └────────┬───────┘
                            │
                            ▼
                   ┌────────────────┐
                   │ StorageAdapter │
                   │ LocalStorage   │
                   │ (future: HTTP) │
                   └────────────────┘
```

---

## 3. Proposed folder structure

```
career-tracker/
├── index.html
├── LICENSE
├── README.md
├── package.json                 # Playwright, lint, scripts (Phase 2+)
├── playwright.config.js
├── docs/
│   ├── REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── DATA_MODEL.md
│   ├── DESIGN_SYSTEM.md
│   ├── USER_STORIES.md
│   ├── TEST_PLAN.md
│   └── ROADMAP.md
├── public/                      # static assets if needed
│   └── favicon.svg
├── src/
│   ├── main.js                  # boot: theme, router, storage migrate
│   ├── styles/
│   │   ├── tokens.css           # design tokens (light/dark)
│   │   ├── base.css
│   │   ├── layout.css
│   │   ├── components.css
│   │   └── utilities.css
│   ├── app/
│   │   ├── router.js
│   │   ├── shell.js             # sidebar, outlet, mobile nav
│   │   └── events.js            # pub/sub for cross-module refresh
│   ├── components/              # reusable UI (modal, table, empty-state…)
│   ├── views/
│   │   ├── dashboard/
│   │   ├── applications/
│   │   ├── kanban/
│   │   ├── companies/
│   │   ├── contacts/
│   │   ├── calendar/
│   │   ├── analytics/
│   │   └── settings/
│   ├── domain/
│   │   ├── entities.js          # typedefs / factories
│   │   ├── statuses.js
│   │   ├── enums.js             # company sizes, communication methods
│   │   ├── validators.js
│   │   ├── selectors.js         # list filters / sorts
│   │   ├── milestones.js        # status history + milestone stamps
│   │   ├── analytics.js         # shared KPI + chart series
│   │   ├── preferences.js       # date/week/sort/calendar defaults
│   │   └── eventSelectors.js
│   ├── data/
│   │   ├── repositories/
│   │   │   ├── applicationsRepo.js
│   │   │   ├── companiesRepo.js
│   │   │   ├── contactsRepo.js
│   │   │   └── eventsRepo.js
│   │   ├── storage/
│   │   │   ├── adapter.js       # interface
│   │   │   ├── localStorageAdapter.js
│   │   │   └── migrate.js       # schemaVersion upgrades (v4 analytics)
│   │   ├── importExport.js      # JSON backup + CSV import/export
│   │   ├── demoData.js          # fictional seed only (isDemo)
│   │   └── sync/
│   ├── lib/
│   │   ├── dom.js               # safe helpers
│   │   ├── dates.js
│   │   ├── csv.js               # RFC4180 + formula injection guard
│   │   ├── id.js
│   │   └── chartLoader.js       # lazy Chart.js ESM CDN pin
│   └── vendor/                  # optional vendored Chart.js / Lucide
│       └── README.md
└── tests/
    ├── e2e/                     # Playwright specs
    ├── unit/
    └── fixtures/
        └── sample-export.json   # fictional data only
```

Names may be adjusted during implementation; boundaries should remain.

---

## 4. Module responsibilities

| Module | Responsibility |
|--------|----------------|
| **Router** | Map hash/path to view; update document title; manage active nav |
| **Shell** | Persistent sidebar, mobile drawer, theme toggle entry, outlet |
| **Views** | Compose components; call repositories; subscribe to app events |
| **Components** | Presentational + lightly interactive building blocks |
| **Repositories** | CRUD + queries; enforce referential integrity at write time |
| **Validators** | Field and import schema validation; return structured errors |
| **Selectors / analytics** | Pure filters/sorts; shared KPI + chart builders in `domain/analytics.js` |
| **StorageAdapter** | `get/set/remove/clear` + quota error mapping |
| **Import/Export** | Serialize/deserialize; version check; merge or replace strategies |
| **Demo data** | Idempotent load of fictional records; clear demo-tagged records |

---

## 5. Routing

MVP recommendation: **hash routing** (`#/applications`, `#/kanban`, …) for zero-config GitHub Pages.

Optional later: History API + `404.html` redirect trick for clean URLs.

Route table (initial):

| Route | View |
|-------|------|
| `#/` or `#/dashboard` | Dashboard |
| `#/applications` | Applications list |
| `#/applications/:id` | Application detail / edit |
| `#/kanban` | Kanban board |
| `#/companies` | Companies |
| `#/companies/:id` | Company detail |
| `#/contacts` | Contacts |
| `#/calendar` | Calendar |
| `#/analytics` | Analytics |
| `#/settings` | Settings |

---

## 6. State & reactivity

- **Source of truth:** LocalStorage via repositories.
- **In-memory:** optional session cache invalidated on write.
- **Cross-view updates:** lightweight pub/sub (`app:data-changed` with entity type).
- No heavy framework store; keep mental model simple for portfolio clarity.

---

## 7. Persistence & LocalStorage limitations

| Topic | Detail |
|-------|--------|
| Scope | Per origin + browser profile |
| Typical quota | ~5–10 MB; varies by browser |
| Durability | Cleared with site data / some private modes |
| Sync | None across devices |
| Concurrency | Last write wins; single-tab assumed for MVP; multi-tab may overwrite |
| Backup | User-driven JSON/CSV export |

**Mitigations:** export CTA in Settings; warn on quota errors; `schemaVersion` migrations; optional “download backup before reset”.

Storage key layout (illustrative):

```
career-tracker:meta          → { schemaVersion, theme, … }
career-tracker:applications  → Application[]
career-tracker:companies     → Company[]
career-tracker:contacts      → Contact[]
career-tracker:events        → CalendarEvent[]
```

---

## 8. Third-party libraries

| Library | Use | Load strategy |
|---------|-----|---------------|
| **Chart.js** | Analytics charts | CDN with SRI or pinned npm + build step (Phase 2 decision) |
| **Lucide** | Icons | SVG sprite or `lucide` ESM icons; prefer tree-shakeable imports if bundling |
| **Playwright** | E2E tests | Dev dependency only |

No backend SDKs. Prefer zero build step for MVP if feasible (native ES modules); introduce a bundler only if dependency size or path mapping demands it.

---

## 9. Security model

1. Treat all stored strings as untrusted when rendering.
2. Use `textContent` / attribute setters; never `innerHTML` with user data.
3. Validate import JSON against a documented schema (see [DATA_MODEL.md](DATA_MODEL.md)).
4. Cap import size (e.g. reject files over a defined byte or record limit).
5. Confirm destructive actions (delete, reset, replace-on-import).

---

## 10. Future backend integration

Keep repositories behind an async interface from day one:

```js
// Conceptual contract
interface Repository {
  list(query?: Query): Promise<Entity[]>;
  getById(id: string): Promise<Entity | null>;
  create(input: CreateInput): Promise<Entity>;
  update(id: string, patch: UpdateInput): Promise<Entity>;
  remove(id: string, options?: RemoveOptions): Promise<void>;
}
```

LocalStorage adapter implements the same contract with immediate `Promise.resolve`. A future `HttpAdapter` can target REST/GraphQL without rewriting views—only bootstrapping and auth would be added.

Suggested evolution:

1. LocalStorage MVP  
2. Optional export sync / file handle API  
3. Authenticated API + conflict strategy  
4. Multi-device sync

---

## 11. Error handling strategy

| Error | UX |
|-------|-----|
| Validation | Inline field errors; focus first invalid control |
| QuotaExceeded | Toast + suggest export/delete |
| Corrupt storage | Offer reset or restore from import |
| Import schema fail | Show path/field errors; do not partial-write unless “merge valid” mode is explicit |
| Missing route | Friendly not-found within shell |

---

## 12. Accessibility architecture

- Landmark regions: `nav`, `main`, complementary drawers
- Focus trap in modals; restore focus on close
- `aria-live` for toasts and Kanban move announcements
- Respect `prefers-reduced-motion` and `prefers-color-scheme` (when theme = system)

---

## 13. Deployment

- GitHub Pages serving repository root or `/dist`
- Relative asset paths
- CSP headers via `meta` where possible (note: GH Pages header limits); document recommended CSP for forks with custom hosts

---

## 14. Open implementation decisions (Phase 2)

- Bundler vs native modules + CDN  
- Drag-and-drop library vs custom pointer events  
- Exact ID generation strategy  
- Merge vs replace import UX defaults  

Document decisions in ADR-style notes under `docs/adr/` when chosen.
