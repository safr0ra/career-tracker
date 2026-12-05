# Requirements

**Product:** Career Tracker  
**Author:** Arina Safronova  
**Phase:** 1 — Planning  
**Audience:** Students and job seekers managing job/internship applications

---

## 1. Goals

1. Provide a single place to track applications from interest through offer or rejection.
2. Support company and contact organization alongside applications.
3. Surface deadlines and interviews so nothing is missed.
4. Offer analytics that help users improve their job search.
5. Keep all personal data on-device with clear privacy guarantees.
6. Ship as a static site suitable for GitHub Pages with no backend.

## 2. Out of scope (Phase 1–3)

- User accounts, authentication, or cloud sync
- Email/calendar provider integrations
- AI resume or cover-letter generation
- Real-time collaboration
- Native mobile apps
- Paid features or telemetry that sends PII

These may be reconsidered after a stable local-first MVP (see [ROADMAP.md](ROADMAP.md)).

---

## 3. Functional requirements

### 3.1 Cross-cutting

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-01 | Full create, read, update, delete (CRUD) for applications, companies, contacts, and events | Must |
| FR-02 | Search by free text across relevant fields | Must |
| FR-03 | Filter by status, company, date range, priority, and tags | Must |
| FR-04 | Sort by date, company name, status, and priority | Must |
| FR-05 | Persist all user data in LocalStorage | Must |
| FR-06 | Export all data as JSON; import JSON with schema validation | Must |
| FR-07 | Export applications (and optionally contacts) as CSV | Must |
| FR-08 | Form validation with inline, accessible error messages | Must |
| FR-09 | Empty states for every list/board/calendar with a clear CTA | Must |
| FR-10 | Error handling for storage quota, corrupt data, and failed imports | Must |
| FR-11 | Optional fictional demonstration dataset that can be loaded or cleared | Should |
| FR-12 | Light and dark themes with preference persisted | Must |
| FR-13 | Responsive layout: usable from ~320px width to wide desktop | Must |
| FR-14 | Keyboard-accessible navigation and dialogs | Must |

### 3.2 Dashboard

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-D1 | Show counts by status and total active applications | Must |
| FR-D2 | List upcoming interviews and approaching deadlines | Must |
| FR-D3 | Provide quick links/actions to create application or open Kanban | Should |

### 3.3 Applications

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-A1 | Create/edit applications with role, company, status, dates, URL, notes, salary range, location, type (job/internship), priority, tags | Must |
| FR-A2 | Soft-delete or hard-delete with confirmation | Must |
| FR-A3 | Link each application to zero or one company and zero or more contacts | Must |
| FR-A4 | Attach interview/deadline events to an application | Must |
| FR-A5 | Change status from detail view or list actions | Must |

### 3.4 Kanban Board

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-K1 | Columns for all seven statuses: Wishlist, Applied, In Review, Interview, Offer, Rejected, Withdrawn | Must |
| FR-K2 | Move cards between columns updating status and `updatedAt` | Must |
| FR-K3 | Support pointer drag-and-drop and keyboard-friendly move actions | Must |
| FR-K4 | Show card summary: role, company, priority, next event date | Should |

### 3.5 Companies

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-C1 | CRUD for company name, website, industry, location, notes, and rating | Must |
| FR-C2 | View related applications and contacts from company detail | Must |
| FR-C3 | Prevent hard-delete when linked records exist unless user confirms cascade/unlink | Must |

### 3.6 Contacts

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-T1 | CRUD for name, role, email, phone, LinkedIn, company link, notes | Must |
| FR-T2 | Associate contacts with companies and applications | Must |
| FR-T3 | Never ship real contact data in the repository or demo fixtures | Must |

### 3.7 Calendar

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-V1 | CRUD for events: interview, deadline, follow-up, other | Must |
| FR-V2 | Month view (required) and optional week/day views | Must / Should |
| FR-V3 | Link events to applications (and optionally contacts) | Must |
| FR-V4 | Surface overdue deadlines distinctly | Should |

### 3.8 Analytics

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-N1 | Status distribution chart | Must |
| FR-N2 | Applications over time (created/applied) chart | Must |
| FR-N3 | Conversion metrics (response / interview / offer / rejection rates) | Must |
| FR-N4 | Use Chart.js for visualizations | Must |
| FR-N5 | Filters: date range, country, company, industry, work mode, type | Must |
| FR-N6 | Shared metric helpers with Dashboard; wishlist excluded from submitted | Must |
| FR-N7 | Milestone timestamps + status history; never invent missing dates | Must |
| FR-N8 | Accessible data-table alternatives, print report without contact PII | Should |

### 3.9 Settings

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-S1 | Toggle theme (light / dark / system) | Must |
| FR-S2 | Load / clear demo data | Should |
| FR-S3 | JSON export and import | Must |
| FR-S4 | CSV export | Must |
| FR-S5 | Reset all local data with double confirmation | Must |
| FR-S6 | Display LocalStorage usage estimate and privacy notes | Should |

---

## 4. Non-functional requirements

| ID | Category | Requirement |
|----|----------|-------------|
| NFR-01 | Privacy | No real PII or employer data in git; demo data is fictional only |
| NFR-02 | Security | Escape/sanitize on render; validate imports; no `eval` of user files |
| NFR-03 | Performance | Initial interactive paint under 3s on mid-range laptop over broadband; Chart.js and Lucide loaded efficiently |
| NFR-04 | Compatibility | Latest two major versions of Chrome, Firefox, Safari, Edge |
| NFR-05 | Accessibility | WCAG 2.2 AA target for color contrast, focus, labels, and live regions |
| NFR-06 | Maintainability | ES modules, clear folder boundaries, storage abstraction for future API swap |
| NFR-07 | Deployability | Static assets only; works on GitHub Pages with relative paths |
| NFR-08 | Testability | Critical flows covered by Playwright; pure logic unit-testable without DOM where practical |
| NFR-09 | i18n | UI strings in English for MVP; structure copy for future localization |
| NFR-10 | Documentation | Architecture, data model, and LocalStorage limitations documented |

---

## 5. Application status model

| Status | Meaning |
|--------|---------|
| `wishlist` | Interested; not yet applied |
| `applied` | Application submitted |
| `in_review` | Awaiting or under employer review |
| `interview` | Interview scheduled or in progress |
| `offer` | Offer received |
| `rejected` | Rejected by employer |
| `withdrawn` | Candidate withdrew |

Terminal statuses for analytics: `offer`, `rejected`, `withdrawn`. Active pipeline: `wishlist`, `applied`, `in_review`, `interview`.

---

## 6. Data & privacy constraints

1. Storage key namespace reserved for the app (e.g. `career-tracker:*`).
2. Import rejects payloads that fail schema version or type checks.
3. Export includes a `schemaVersion` and `exportedAt` metadata.
4. README and Settings explain LocalStorage volatility and backup via export.
5. No third-party analytics SDKs that receive user content.

---

## 7. Success criteria (MVP)

- User can manage a full application lifecycle on Kanban and list views.
- Companies, contacts, and calendar events stay consistent with referential rules.
- Analytics reflect current LocalStorage state after CRUD operations.
- Import/export round-trips without data loss for valid files.
- Light/dark themes and mobile layout meet design-system rules.
- Playwright smoke suite passes on CI or locally before release.
