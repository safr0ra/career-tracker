# Data Model

**Product:** Career Tracker  
**Persistence:** LocalStorage (JSON arrays)  
**Schema version:** `4` (analytics milestones + status history)

---

## 1. Entity-relationship overview

```
┌────────────┐       ┌─────────────────┐       ┌────────────┐
│  Company   │◀──────│  Application    │──────▶│  Contact   │
│            │ 0..1  │                 │ *..*  │            │
└─────┬──────┘       └────────┬────────┘       └──────┬─────┘
      │                       │                       │
      │ 0..*                  │ 0..*                  │ 0..1
      │                       ▼                       │
      │              ┌─────────────────┐              │
      └─────────────▶│ CalendarEvent   │◀─────────────┘
         optional    │ (interview,     │   optional
                     │  deadline, …)   │
                     └─────────────────┘
```

- An **Application** may reference one **Company** (`companyId`).
- An **Application** may reference many **Contacts** via `contactIds[]`.
- A **Contact** may reference one **Company** (`companyId`).
- A **CalendarEvent** may reference one **Application** and/or one **Contact**.

All primary keys are opaque string IDs (UUID v4 recommended).

---

## 2. Enumerations

### 2.1 ApplicationStatus

| Value | Label |
|-------|-------|
| `wishlist` | Wishlist |
| `applied` | Applied |
| `in_review` | In Review |
| `interview` | Interview |
| `offer` | Offer |
| `rejected` | Rejected |
| `withdrawn` | Withdrawn |

### 2.2 ApplicationType

| Value | Label |
|-------|-------|
| `job` | Job |
| `internship` | Internship |
| `freelance` | Freelance |
| `other` | Other |

### 2.3 Priority

| Value | Label |
|-------|-------|
| `low` | Low |
| `medium` | Medium |
| `high` | High |

### 2.4 EventType

| Value | Label |
|-------|-------|
| `interview` | Interview |
| `follow_up` | Follow-up |
| `deadline` | Deadline |
| `technical_test` | Technical Test |
| `meeting` | Meeting |
| `reminder` | Reminder |
| `other` | Other |

### 2.5 ThemePreference

| Value | Meaning |
|-------|---------|
| `light` | Force light |
| `dark` | Force dark |
| `system` | Follow `prefers-color-scheme` |

---

## 3. Entities

### 3.1 Meta / settings (singleton)

```ts
type Meta = {
  schemaVersion: number;      // currently 4
  theme: ThemePreference;
  demoDataLoaded: boolean;
  preferences: {
    dateFormat: "iso" | "dmy" | "mdy";
    firstDayOfWeek: "monday" | "sunday";
    defaultApplicationStatus: ApplicationStatus;
    defaultSort: string;          // e.g. "updatedAt:desc"
    defaultCalendarView: "month" | "week" | "agenda";
  };
  createdAt: string;          // ISO-8601
  updatedAt: string;          // ISO-8601
};
```

### 3.2 Company

```ts
type Company = {
  id: string;
  name: string;               // required, 1–120 chars; duplicate names blocked (normalized)
  country?: string;           // max 80
  city?: string;              // max 120
  website?: string;           // http/https URL
  industry?: string;          // max 80
  size?: "unknown" | "1-10" | "11-50" | "51-200" | "201-1000" | "1000+";
  linkedin?: string;          // http/https URL
  notes?: string;             // max 5000
  isDemo?: boolean;           // true only for seeded fictional data
  createdAt: string;
  updatedAt: string;
};
```

### 3.3 Contact

```ts
type Contact = {
  id: string;
  firstName: string;          // first or last required
  lastName?: string;
  companyId?: string | null;  // FK → Company
  jobTitle?: string;          // max 120
  email?: string;             // email format if present
  phone?: string;             // max 40; free-form
  linkedin?: string;          // http/https URL
  preferredMethod?: "email" | "phone" | "linkedin" | "other";
  lastContactAt?: string | null;   // YYYY-MM-DD
  nextFollowUpAt?: string | null;  // YYYY-MM-DD
  communicationHistory: Array<{
    id: string;
    date: string;             // YYYY-MM-DD
    method: "email" | "phone" | "linkedin" | "other";
    summary: string;          // 1–1000
    createdAt: string;
  }>;
  notes?: string;             // max 5000
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
};
```

Legacy imports may still contain `name` / `role`; factories split `name` into first/last and map `role` → `jobTitle`.

### 3.4 Application

```ts
type Application = {
  id: string;
  title: string;              // role / position, required 1–160
  companyId?: string | null;  // FK → Company
  companyNameSnapshot?: string; // denormalized display; required if companyId missing
  status: ApplicationStatus;  // required
  type: ApplicationType;      // employment type; default "job"
  priority: Priority;         // default "medium"
  country?: string;           // max 80
  location?: string;          // city / region, max 120
  workMode?: "onsite" | "hybrid" | "remote" | "unknown";
  salaryMin?: number | null;  // ≥ 0
  salaryMax?: number | null;  // ≥ salaryMin if both set
  currency?: string;          // ISO 4217-like, default "EUR" or user setting
  sourceUrl?: string;         // posting URL (http/https)
  appliedAt?: string | null;  // ISO date (YYYY-MM-DD)
  deadlineAt?: string | null;
  followUpAt?: string | null; // ISO date for reminder / follow-up
  contactIds: string[];       // FK → Contact[]
  contactNameSnapshot?: string; // denormalized contact label
  contactEmail?: string;      // validated when present
  tags?: string[];
  notes?: string;
  milestones: {
    submittedAt?: string | null;  // YYYY-MM-DD when first submitted
    responseAt?: string | null;   // first employer response
    interviewAt?: string | null;  // first interview stage
    offerAt?: string | null;
    rejectedAt?: string | null;
  };
  statusHistory: Array<{
    status: ApplicationStatus;
    at: string;                   // ISO or YYYY-MM-DD; never invented
    note?: string;
  }>;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
};
```

Schema **v2** migrates unique `companyNameSnapshot` / contact snapshot values into Company and Contact records and sets `companyId` / `contactIds` without deleting applications. Snapshots remain as display fallbacks when links are removed.

Schema **v4** adds `milestones` and `statusHistory`. Migration copies `appliedAt` → `milestones.submittedAt` only when `appliedAt` already exists and status is not Wishlist. Other milestone dates stay `null` — historical response/interview/offer timestamps are **never fabricated**. Status transitions after v4 stamp milestones at transition time.

### 3.5 CalendarEvent

```ts
type CalendarEvent = {
  id: string;
  title: string;              // required 1–160
  type: EventType;
  startsAt: string;           // local YYYY-MM-DD or YYYY-MM-DDTHH:mm
  endsAt?: string | null;     // ≥ startsAt if set
  allDay?: boolean;
  applicationId?: string | null;
  companyId?: string | null;
  contactId?: string | null;
  location?: string;          // place or http(s) meeting URL
  notes?: string;             // description
  completed?: boolean;
  completedAt?: string | null;
  sourceKey?: string | null;  // e.g. application:<id>:follow_up for auto sync
  isAuto?: boolean;           // true when generated from follow-up/deadline fields
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
};
```

Schema **v3** syncs open auto events from `application.followUpAt` / `deadlineAt` and `contact.nextFollowUpAt`. Completing an auto event preserves it; a new open event is created if the source date changes later.

---

## 4. Relationships & integrity rules

| Rule | Behavior |
|------|----------|
| Delete company with linked applications/contacts | Confirm dialog; unlink FKs (keep snapshots); never delete applications |
| Delete contact | Remove id from all `application.contactIds`; keep name/email snapshots; never delete applications |
| Delete application | Delete or unlink related events (MVP: delete linked events after confirm) |
| Duplicate company name | Block create/update when normalized name already exists |
| Invalid FK on write | Reject create/update with validation error |
| Import with missing FKs | Remap or drop dangling FKs; report in import summary |
| `companyNameSnapshot` | Set from company name on link; keep last known if unlinked |

---

## 5. Validation rules (summary)

| Field | Rules |
|-------|-------|
| IDs | Non-empty string; UUID format preferred |
| Required strings | Trimmed; reject empty after trim |
| URLs | Absolute `http:` / `https:` only |
| Emails | Basic RFC-like pattern; no disposable-check required |
| Dates | Valid ISO; `endsAt` ≥ `startsAt`; `salaryMax` ≥ `salaryMin` |
| Enums | Must be member of defined set |
| Arrays | Deduplicate IDs; enforce max lengths |
| Notes | Max 5000 characters |
| Tags | Max 20; each 1–40 chars; strip leading `#` |

Validation returns structured errors:

```ts
type FieldError = { path: string; code: string; message: string };
```

---

## 6. Export document format

```ts
type ExportDocument = {
  app: "career-tracker";
  schemaVersion: number;
  exportedAt: string;
  meta: Meta;
  companies: Company[];
  contacts: Contact[];
  applications: Application[];
  events: CalendarEvent[];
};
```

### Import strategies

| Mode | Behavior |
|------|----------|
| **Replace** | Clear existing entities; write import (after validation) |
| **Merge** | Upsert by `id`; collide on same id with newer `updatedAt` wins (document precisely in UI) |

Reject if `app !== "career-tracker"` or unsupported `schemaVersion` without migrator.

---

## 7. CSV import / export

Application export columns:

`id, title, company, status, type, priority, country, location, workMode, salaryMin, salaryMax, currency, sourceUrl, appliedAt, deadlineAt, followUpAt, contactEmail, tags, notes, createdAt, updatedAt`

- Escape per RFC 4180; UTF-8 with BOM for Excel.
- Prefix values starting with `=`, `+`, `-`, `@` with `'` to block spreadsheet formula injection.
- CSV **import** supports template download, column mapping, preview, row errors, and duplicate skip (by id or title+company+appliedAt). Existing rows are never silently overwritten.
- Separate CSV exports exist for companies, contacts, calendar events, and analytics KPI summaries.

---

## 8. Demo data rules

- All demo records set `isDemo: true`.
- Use clearly fictional names (e.g. “Northwind Labs”, “Alex Example”).
- Never copy real recruiters, emails, or phone numbers into fixtures committed to git.
- “Clear demo data” removes only `isDemo: true` records and repairs FKs.

---

## 9. Indexes & query patterns (logical)

LocalStorage has no DB indexes; repositories may build in-memory maps:

- `applicationsByStatus`
- `applicationsByCompanyId`
- `eventsByDay` / range queries for calendar
- `contactsByCompanyId`

### Analytics selectors (shared: `src/domain/analytics.js`)

| Metric | Rule |
|--------|------|
| **Total** | All applications in the current filter set |
| **Submitted** | Has `milestones.submittedAt`, or non-wishlist with `appliedAt`, or status in submitted set. **Wishlist excluded.** |
| **Responses** | `milestones.responseAt` **or** status in {in_review, interview, offer, rejected} |
| **Interviews / offers / rejections** | Milestone timestamps when present; otherwise current status. Milestones survive later status changes so conversion is not lost. |
| **Pending** | Current status in {applied, in_review, interview} |
| **Response / interview / offer / rejection rate** | Count ÷ **submitted**. If submitted is 0, rate is `null` (UI shows `—`) — never divide by zero. |
| **Average response time** | Mean days between `submittedAt` (or `appliedAt`) and `responseAt` only when **both** exist and the delta is ≥ 0. Missing history is skipped, never invented. |
| **Follow-ups** | Completed / overdue from calendar `follow_up` events (plus overdue application `followUpAt` as a floor for overdue). |

Filters: all time, last 7/30/90 days, custom range, country, company, industry (via linked company), work mode, employment type. Activity date for range filters is `appliedAt`, else `createdAt` date. Contact emails/phones are **not** included in analytics charts or print reports.

Dashboard summary cards use the same `computeAnalyticsMetrics` / `summarizeForDashboard` helpers so counts stay consistent after create/edit/delete (`app:data-changed`).

---

## 10. Migration policy

1. Read `meta.schemaVersion`.
2. Run ordered migrators `1 → 2 → … → current`.
3. Persist upgraded collections + new version atomically when possible (single write batch).
4. On failure, keep prior data and surface recovery options.

Version **1** shipped with Phase 2–4. Version **2** (Phase 5) runs `migrateSnapshotsToEntities`. Version **3** (Phase 6) runs follow-up/deadline calendar sync. Version **4** (Phase 7) runs `migrateAnalyticsFields` (milestones + statusHistory without inventing missing dates).
