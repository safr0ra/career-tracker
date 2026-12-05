# Data Model

**Product:** Career Tracker  
**Persistence:** LocalStorage (JSON arrays)  
**Schema version:** `1` (initial)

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
| `deadline` | Deadline |
| `follow_up` | Follow-up |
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
  schemaVersion: number;      // currently 1
  theme: ThemePreference;
  demoDataLoaded: boolean;
  createdAt: string;          // ISO-8601
  updatedAt: string;          // ISO-8601
};
```

### 3.2 Company

```ts
type Company = {
  id: string;
  name: string;               // required, 1–120 chars
  website?: string;           // URL
  industry?: string;          // max 80
  location?: string;          // max 120
  notes?: string;             // max 5000
  rating?: number;            // 1–5 integer, optional
  tags?: string[];            // normalized lowercase, max 20 tags, each ≤ 40
  isDemo?: boolean;           // true only for seeded fictional data
  createdAt: string;
  updatedAt: string;
};
```

### 3.3 Contact

```ts
type Contact = {
  id: string;
  name: string;               // required, 1–120
  role?: string;              // max 120
  email?: string;             // email format if present
  phone?: string;             // max 40; free-form
  linkedin?: string;          // URL
  companyId?: string | null;  // FK → Company
  notes?: string;             // max 5000
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
};
```

### 3.4 Application

```ts
type Application = {
  id: string;
  title: string;              // role / position, required 1–160
  companyId?: string | null;  // FK → Company (Phase 4+)
  companyNameSnapshot?: string; // required in Phase 3 forms; denormalized display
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
  contactIds: string[];       // FK → Contact[] (Phase 4+)
  contactNameSnapshot?: string; // free-text contact until Contacts module
  contactEmail?: string;      // validated when present
  tags?: string[];
  notes?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
};
```

Phase 3 stores applications with `companyNameSnapshot` (and optional contact snapshots) so the pipeline works before Companies/Contacts CRUD. `companyId` / `contactIds` remain available for Phase 4 linking.

### 3.5 CalendarEvent

```ts
type CalendarEvent = {
  id: string;
  title: string;              // required 1–160
  type: EventType;
  startsAt: string;           // ISO-8601 required
  endsAt?: string | null;     // ≥ startsAt if set
  allDay?: boolean;
  applicationId?: string | null;
  contactId?: string | null;
  location?: string;
  notes?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
};
```

---

## 4. Relationships & integrity rules

| Rule | Behavior |
|------|----------|
| Delete company with linked applications/contacts | Prompt: unlink (set FKs null) or cancel; never silent orphan |
| Delete contact | Remove id from all `application.contactIds`; null `event.contactId` |
| Delete application | Delete or unlink related events (MVP: delete linked events after confirm) |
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

## 7. CSV export (applications)

Suggested columns:

`id, title, company, status, type, priority, location, workMode, salaryMin, salaryMax, currency, sourceUrl, appliedAt, deadlineAt, tags, notes, createdAt, updatedAt`

- Escape per RFC 4180.
- Contacts/companies may have separate CSV exports in a later iteration.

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

Selectors for analytics:

- Count by status  
- Time series of `createdAt` / `appliedAt`  
- Conversion = interviews / applied, offers / interviews (define denominators in UI copy)

---

## 10. Migration policy

1. Read `meta.schemaVersion`.
2. Run ordered migrators `1 → 2 → … → current`.
3. Persist upgraded collections + new version atomically when possible (single write batch).
4. On failure, keep prior data and surface recovery options.

Initial version **1** ships with Phase 2 implementation; this document is the contract.
