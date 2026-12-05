# User Stories

**Product:** Career Tracker  
**Primary users:** Students and early-career / career-switching job seekers

---

## 1. Personas

### Maya — Student (internship search)

- Applies to many internships with overlapping deadlines.
- Needs calendar reminders and a simple status board.
- Uses a laptop and occasionally a phone.

### Jordan — Job seeker

- Tracks full-time roles across several companies.
- Wants conversion analytics and contact notes before interviews.
- Exports data for personal backup and spreadsheet analysis.

### Sam — Career switcher

- Maintains a wishlist of target companies before applying.
- Values clean UI, dark mode, and keyboard use.

---

## 2. Epic map

| Epic | Modules |
|------|---------|
| E1 Application lifecycle | Applications, Kanban, Dashboard |
| E2 Relationship management | Companies, Contacts |
| E3 Scheduling | Calendar, Dashboard |
| E4 Insights | Analytics |
| E5 Data control & preferences | Settings |

---

## 3. User stories & acceptance criteria

### E1 — Application lifecycle

#### US-01 Create application

**As** Maya, **I want** to add a new job/internship application **so that** I can track it from day one.

**Acceptance criteria**

- Given I open Applications or use a quick action, when I submit a valid form (title + status required), then the application appears in the list and Kanban column.
- Invalid fields show inline errors and are announced to assistive tech.
- Optional company can be selected or created inline (Phase 2+: select existing; create may be follow-up).

#### US-02 Edit and update status

**As** Jordan, **I want** to change an application’s status **so that** my pipeline stays accurate.

**Acceptance criteria**

- Status can be changed from detail view, list action, and Kanban move.
- `updatedAt` changes; Dashboard and Analytics reflect the new status after navigation or live refresh.

#### US-03 Search, filter, sort

**As** Jordan, **I want** to filter applications by status and company and sort by date **so that** I can find items quickly.

**Acceptance criteria**

- Text search matches title, company name, tags, and notes (case-insensitive).
- Filters can be combined; clearing filters restores the full list.
- Sort order persists for the session (optional: persist in Meta later).

#### US-04 Delete application

**As** Sam, **I want** to delete obsolete applications **so that** my board stays focused.

**Acceptance criteria**

- Delete requires confirmation naming the application title.
- Related calendar events are removed or unlinked per data-model rule, disclosed in the dialog.

#### US-05 Kanban management

**As** Maya, **I want** a Kanban board of all statuses **so that** I can drag applications through my funnel.

**Acceptance criteria**

- All seven statuses appear as columns (horizontal scroll on small screens).
- Drag-and-drop and a non-pointer alternative (e.g. “Move to…”) both work.
- Empty columns show a compact empty hint.

#### US-06 Dashboard overview

**As** Sam, **I want** a dashboard snapshot **so that** I know what needs attention today.

**Acceptance criteria**

- Shows active counts and upcoming interviews/deadlines within a configurable window (default 7 days).
- Empty dashboard explains how to add the first application or load demo data.

---

### E2 — Companies & contacts

#### US-07 Manage companies

**As** Jordan, **I want** to store company profiles **so that** I can reuse them across applications.

**Acceptance criteria**

- CRUD with validation for name; website validated as URL when present.
- Company detail lists linked applications and contacts.
- Delete with links prompts unlink vs cancel.

#### US-08 Manage contacts

**As** Jordan, **I want** to save recruiter contacts **so that** I can prepare for interviews.

**Acceptance criteria**

- CRUD with optional email/phone/LinkedIn.
- Contact can link to a company and appear on related applications.
- No demo/fixture data uses real personal information.

---

### E3 — Scheduling

#### US-09 Schedule interview or deadline

**As** Maya, **I want** to add interviews and deadlines **so that** I do not miss dates.

**Acceptance criteria**

- Event form requires title, type, and start; end optional but validated.
- Event can link to an application; it appears on Calendar and Dashboard.
- Overdue deadlines are visually distinct and not color-only.

#### US-10 Calendar navigation

**As** Sam, **I want** to browse months **so that** I can plan ahead.

**Acceptance criteria**

- Month view with prev/next/today controls.
- Selecting a day lists that day’s events.
- Keyboard users can move between controls logically.

---

### E4 — Insights

#### US-11 View analytics

**As** Jordan, **I want** charts of my pipeline **so that** I can see conversion and activity.

**Acceptance criteria**

- KPIs (totals, submitted, response/interview/offer/rejection rates, pending, average response time, follow-ups) use real LocalStorage data; Wishlist is excluded from submitted.
- Status distribution, activity over time, conversion funnel, and breakdown charts render via Chart.js when data exists; each chart has a data-table alternative.
- Filters (date range, country, company, industry, work mode, type) update KPIs and charts; Reset restores defaults.
- Empty analytics state shown when there are zero applications; no invented statistics unless demo mode is explicitly enabled later.
- Dashboard summary cards share the same calculation helpers and refresh after CRUD.
- Print report uses the current filter range and omits contact emails/phones.

---

### E5 — Data control & preferences

#### US-12 Theme switching

**As** Sam, **I want** light and dark themes **so that** the app is comfortable to use.

**Acceptance criteria**

- Light, dark, and system options in Settings (and optionally shell toggle).
- Preference persists across reloads via LocalStorage.

#### US-13 Export and import JSON

**As** Jordan, **I want** to export and import my data **so that** I can back up and restore.

**Acceptance criteria**

- Export downloads a JSON document with `app`, `schemaVersion`, `exportedAt`, meta/preferences, and all collections.
- Import validates structure; corrupt or incompatible files are rejected without writing.
- Merge upserts by id (newer `updatedAt` wins); Replace clears collections after downloading an automatic backup.
- Preview summarizes incoming counts and id collisions before confirm.

#### US-14 CSV import & export

**As** Jordan, **I want** CSV import and export **so that** I can move data through spreadsheets.

**Acceptance criteria**

- Export applications (all or filtered), companies, contacts, events, and analytics summaries with RFC 4180 escaping and formula-injection protection.
- Import applications via template, column mapping, preview, row errors, and duplicate skip (no silent overwrite).
- UTF-8 with BOM for Excel / Google Sheets compatibility.

#### US-15 Demo data

**As** Maya, **I want** optional demo data **so that** I can explore the product before entering my own.

**Acceptance criteria**

- Demo data is fictional and labeled.
- Load and clear actions are available in Settings.
- Clearing demo does not remove non-demo user records.

#### US-16 Reset data

**As** Sam, **I want** to wipe local data **so that** I can start fresh.

**Acceptance criteria**

- Double confirmation (e.g. type RESET or two-step dialog).
- After reset, empty states appear and schema Meta is reinitialized.

---

## 4. Non-story quality criteria

These apply across stories:

- Responsive layouts from ~320px width.
- No uncaught exceptions on happy paths covered by Playwright.
- Safe rendering of notes and titles containing HTML-like characters (displayed as text).
- Privacy copy visible in Settings and README.

---

## 5. Story prioritization (MVP)

**P0:** US-01, US-02, US-03, US-04, US-05, US-06, US-09, US-12, US-13, US-16  
**P1:** US-07, US-08, US-10, US-11, US-14, US-15  

P0 defines the first playable vertical slice; P1 completes the eight-module MVP.
