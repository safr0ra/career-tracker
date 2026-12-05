/**
 * JSON backup / restore and CSV import / export.
 * Never silently overwrite; reject corrupt files without mutating storage.
 */

import { CURRENT_SCHEMA_VERSION, getMeta, saveMeta } from "./storage/migrate.js";
import {
  createApplication,
  createCompany,
  createContact,
  createCalendarEvent,
  companyDisplayName,
  contactDisplayName,
} from "../domain/entities.js";
import {
  validateApplication,
  validateCompany,
  validateContact,
  validateCalendarEvent,
} from "../domain/validators.js";
import { migrateApplicationAnalyticsFields } from "../domain/milestones.js";
import { preferencesFromMeta, normalizePreferences } from "../domain/preferences.js";
import { computeAnalyticsMetrics, formatMetricValue } from "../domain/analytics.js";
import { parseCsv, serializeCsv, escapeCsvValue } from "../lib/csv.js";
import { sanitizeUrlFields, isSafeHttpUrl } from "../lib/safeUrl.js";
import { emit } from "../app/events.js";

export const APP_ID = "career-tracker";
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMPORT_RECORDS = 5000;

export const APPLICATION_CSV_HEADERS = [
  "id",
  "title",
  "company",
  "status",
  "type",
  "priority",
  "country",
  "location",
  "workMode",
  "salaryMin",
  "salaryMax",
  "currency",
  "sourceUrl",
  "appliedAt",
  "deadlineAt",
  "followUpAt",
  "contactEmail",
  "tags",
  "notes",
  "createdAt",
  "updatedAt",
];

export const APPLICATION_CSV_ALIASES = {
  id: ["id", "application_id", "applicationid"],
  title: ["title", "position", "role", "job_title", "jobtitle"],
  company: ["company", "company_name", "companyname", "employer"],
  status: ["status", "stage"],
  type: ["type", "employment_type", "employmenttype"],
  priority: ["priority"],
  country: ["country"],
  location: ["location", "city"],
  workMode: ["workmode", "work_mode", "work mode"],
  salaryMin: ["salarymin", "salary_min", "minsalary"],
  salaryMax: ["salarymax", "salary_max", "maxsalary"],
  currency: ["currency"],
  sourceUrl: ["sourceurl", "source_url", "url", "job_url"],
  appliedAt: ["appliedat", "applied_at", "application_date", "applied"],
  deadlineAt: ["deadlineat", "deadline_at", "deadline"],
  followUpAt: ["followupat", "follow_up_at", "followup"],
  contactEmail: ["contactemail", "contact_email", "email"],
  tags: ["tags"],
  notes: ["notes", "note"],
  createdAt: ["createdat", "created_at"],
  updatedAt: ["updatedat", "updated_at"],
};

function normalizeHeader(h) {
  return String(h || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

export function suggestColumnMapping(headers) {
  const mapping = {};
  const used = new Set();
  Object.entries(APPLICATION_CSV_ALIASES).forEach(([field, aliases]) => {
    const normalizedAliases = aliases.map(normalizeHeader);
    const match = headers.find((h) => {
      const n = normalizeHeader(h);
      return normalizedAliases.includes(n) && !used.has(h);
    });
    if (match) {
      mapping[field] = match;
      used.add(match);
    } else {
      mapping[field] = "";
    }
  });
  return mapping;
}

export function applicationCsvTemplate() {
  const sample = {
    id: "",
    title: "Platform Engineer",
    company: "Northwind Labs",
    status: "applied",
    type: "job",
    priority: "medium",
    country: "Estonia",
    location: "Tallinn",
    workMode: "remote",
    salaryMin: "40000",
    salaryMax: "55000",
    currency: "EUR",
    sourceUrl: "https://example.com/jobs/platform",
    appliedAt: "2026-03-01",
    deadlineAt: "",
    followUpAt: "2026-03-15",
    contactEmail: "hiring@example.com",
    tags: "typescript;remote",
    notes: "Fictional sample row — replace with your data",
    createdAt: "",
    updatedAt: "",
  };
  return serializeCsv(APPLICATION_CSV_HEADERS, [sample]);
}

export function applicationsToCsvRows(applications, companiesById = {}) {
  return applications.map((app) => ({
    id: app.id || "",
    title: app.title || "",
    company: companyDisplayName(app, companiesById),
    status: app.status || "",
    type: app.type || "",
    priority: app.priority || "",
    country: app.country || "",
    location: app.location || "",
    workMode: app.workMode || "",
    salaryMin: app.salaryMin ?? "",
    salaryMax: app.salaryMax ?? "",
    currency: app.currency || "",
    sourceUrl: app.sourceUrl || "",
    appliedAt: app.appliedAt || "",
    deadlineAt: app.deadlineAt || "",
    followUpAt: app.followUpAt || "",
    contactEmail: app.contactEmail || "",
    tags: Array.isArray(app.tags) ? app.tags.join(";") : "",
    notes: app.notes || "",
    createdAt: app.createdAt || "",
    updatedAt: app.updatedAt || "",
  }));
}

export function companiesToCsvRows(companies) {
  return companies.map((c) => ({
    id: c.id || "",
    name: c.name || "",
    country: c.country || "",
    city: c.city || "",
    website: c.website || "",
    industry: c.industry || "",
    size: c.size || "",
    linkedin: c.linkedin || "",
    notes: c.notes || "",
    isDemo: c.isDemo ? "true" : "false",
    createdAt: c.createdAt || "",
    updatedAt: c.updatedAt || "",
  }));
}

export function contactsToCsvRows(contacts, companiesById = {}) {
  return contacts.map((c) => ({
    id: c.id || "",
    name: contactDisplayName(c),
    firstName: c.firstName || "",
    lastName: c.lastName || "",
    company: c.companyId && companiesById[c.companyId] ? companiesById[c.companyId].name : "",
    companyId: c.companyId || "",
    jobTitle: c.jobTitle || "",
    email: c.email || "",
    phone: c.phone || "",
    linkedin: c.linkedin || "",
    notes: c.notes || "",
    isDemo: c.isDemo ? "true" : "false",
    createdAt: c.createdAt || "",
    updatedAt: c.updatedAt || "",
  }));
}

export function eventsToCsvRows(events) {
  return events.map((e) => ({
    id: e.id || "",
    title: e.title || "",
    type: e.type || "",
    startsAt: e.startsAt || "",
    endsAt: e.endsAt || "",
    allDay: e.allDay ? "true" : "false",
    applicationId: e.applicationId || "",
    companyId: e.companyId || "",
    contactId: e.contactId || "",
    location: e.location || "",
    notes: e.notes || "",
    completed: e.completed ? "true" : "false",
    isDemo: e.isDemo ? "true" : "false",
    createdAt: e.createdAt || "",
    updatedAt: e.updatedAt || "",
  }));
}

export function analyticsSummaryToCsvRows(metrics) {
  const keys = [
    "total",
    "submitted",
    "responses",
    "responseRate",
    "interviewRate",
    "offerRate",
    "rejectionRate",
    "pending",
    "averageResponseDays",
    "completedFollowUps",
    "overdueFollowUps",
  ];
  return keys.map((key) => ({
    metric: key,
    value: formatMetricValue(key, metrics),
  }));
}

export function exportApplicationsCsv(applications, companiesById = {}) {
  return serializeCsv(APPLICATION_CSV_HEADERS, applicationsToCsvRows(applications, companiesById));
}

export function exportCompaniesCsv(companies) {
  const headers = [
    "id",
    "name",
    "country",
    "city",
    "website",
    "industry",
    "size",
    "linkedin",
    "notes",
    "isDemo",
    "createdAt",
    "updatedAt",
  ];
  return serializeCsv(headers, companiesToCsvRows(companies));
}

export function exportContactsCsv(contacts, companiesById = {}) {
  const headers = [
    "id",
    "name",
    "firstName",
    "lastName",
    "company",
    "companyId",
    "jobTitle",
    "email",
    "phone",
    "linkedin",
    "notes",
    "isDemo",
    "createdAt",
    "updatedAt",
  ];
  return serializeCsv(headers, contactsToCsvRows(contacts, companiesById));
}

export function exportEventsCsv(events) {
  const headers = [
    "id",
    "title",
    "type",
    "startsAt",
    "endsAt",
    "allDay",
    "applicationId",
    "companyId",
    "contactId",
    "location",
    "notes",
    "completed",
    "isDemo",
    "createdAt",
    "updatedAt",
  ];
  return serializeCsv(headers, eventsToCsvRows(events));
}

export function exportAnalyticsCsv(applications, events = []) {
  const metrics = computeAnalyticsMetrics(applications, { events });
  return serializeCsv(["metric", "value"], analyticsSummaryToCsvRows(metrics));
}

export async function buildExportDocument(adapter) {
  const [meta, applications, companies, contacts, events] = await Promise.all([
    getMeta(adapter),
    adapter.get("applications"),
    adapter.get("companies"),
    adapter.get("contacts"),
    adapter.get("events"),
  ]);
  return {
    app: APP_ID,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    meta: {
      ...meta,
      preferences: preferencesFromMeta(meta),
    },
    applications: Array.isArray(applications) ? applications : [],
    companies: Array.isArray(companies) ? companies : [],
    contacts: Array.isArray(contacts) ? contacts : [],
    events: Array.isArray(events) ? events : [],
  };
}

/**
 * Validate a parsed backup object without writing.
 */
export function validateExportDocument(doc) {
  const errors = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
    return { ok: false, errors: ["File is not a Career Tracker JSON object."] };
  }
  if (doc.app !== APP_ID) {
    errors.push(`Expected app "${APP_ID}", got "${doc.app ?? "missing"}".`);
  }
  if (typeof doc.schemaVersion !== "number" || doc.schemaVersion < 1) {
    errors.push("Missing or invalid schemaVersion.");
  }
  if (doc.schemaVersion > CURRENT_SCHEMA_VERSION) {
    errors.push(
      `Backup schema v${doc.schemaVersion} is newer than this app (v${CURRENT_SCHEMA_VERSION}). Update Career Tracker before importing.`,
    );
  }
  for (const key of ["applications", "companies", "contacts", "events"]) {
    if (doc[key] != null && !Array.isArray(doc[key])) {
      errors.push(`"${key}" must be an array.`);
    }
  }
  const total =
    (doc.applications?.length || 0) +
    (doc.companies?.length || 0) +
    (doc.contacts?.length || 0) +
    (doc.events?.length || 0);
  if (total > MAX_IMPORT_RECORDS) {
    errors.push(`Backup has too many records (${total}; max ${MAX_IMPORT_RECORDS}).`);
  }
  return { ok: errors.length === 0, errors, total };
}

function migrateImportedApplication(app) {
  const sanitized = sanitizeUrlFields(app, ["sourceUrl"]);
  const { milestones, statusHistory } = migrateApplicationAnalyticsFields(sanitized);
  const entity = createApplication(
    { ...sanitized, milestones, statusHistory },
    { existing: sanitized.id ? sanitized : undefined },
  );
  const validation = validateApplication(entity);
  if (!validation.ok) {
    // Drop unsafe/invalid URL-like fields already sanitized; keep entity if only soft issues
    const hard = validation.errors.filter((e) => e.code !== "url");
    if (hard.length) {
      throw new Error(`Invalid application "${entity.title || entity.id}": ${hard[0].message}`);
    }
  }
  return entity;
}

function normalizeImportedCollections(doc) {
  const companies = (doc.companies || []).map((raw) => {
    const c = createCompany(sanitizeUrlFields(raw, ["website", "linkedin"]), {
      existing: raw.id ? raw : undefined,
    });
    const result = validateCompany(c);
    if (!result.ok) {
      const hard = result.errors.filter((e) => e.code !== "url");
      if (hard.length) throw new Error(`Invalid company "${c.name || c.id}": ${hard[0].message}`);
    }
    return c;
  });
  const contacts = (doc.contacts || []).map((raw) => {
    const c = createContact(sanitizeUrlFields(raw, ["linkedin"]), {
      existing: raw.id ? raw : undefined,
    });
    const result = validateContact(c);
    if (!result.ok) {
      const hard = result.errors.filter((e) => e.code !== "url" && e.code !== "email");
      if (hard.length) throw new Error(`Invalid contact "${c.id}": ${hard[0].message}`);
    }
    return c;
  });
  const applications = (doc.applications || []).map(migrateImportedApplication);
  const events = (doc.events || []).map((raw) => {
    let location = raw.location || "";
    if (location && /:/.test(location) && !isSafeHttpUrl(location) && /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(location)) {
      location = "";
    }
    const e = createCalendarEvent({ ...raw, location }, { existing: raw.id ? raw : undefined });
    const result = validateCalendarEvent(e);
    if (!result.ok) {
      const hard = result.errors.filter((e) => e.path !== "location");
      if (hard.length) throw new Error(`Invalid event "${e.title || e.id}": ${hard[0].message}`);
    }
    return e;
  });
  return { companies, contacts, applications, events };
}

export function previewImportDocument(doc, existing) {
  const validation = validateExportDocument(doc);
  if (!validation.ok) return { ok: false, errors: validation.errors };

  let incoming;
  try {
    incoming = normalizeImportedCollections(doc);
  } catch (err) {
    return { ok: false, errors: [err.message || "Backup contains invalid records."] };
  }
  const existingIds = {
    applications: new Set((existing.applications || []).map((a) => a.id)),
    companies: new Set((existing.companies || []).map((c) => c.id)),
    contacts: new Set((existing.contacts || []).map((c) => c.id)),
    events: new Set((existing.events || []).map((e) => e.id)),
  };

  const summary = {};
  for (const key of ["applications", "companies", "contacts", "events"]) {
    const list = incoming[key];
    let newCount = 0;
    let duplicateCount = 0;
    list.forEach((item) => {
      if (item.id && existingIds[key].has(item.id)) duplicateCount += 1;
      else newCount += 1;
    });
    summary[key] = {
      incoming: list.length,
      new: newCount,
      duplicates: duplicateCount,
      existing: existing[key]?.length || 0,
    };
  }

  return {
    ok: true,
    errors: [],
    schemaVersion: doc.schemaVersion,
    exportedAt: doc.exportedAt || null,
    summary,
    incoming,
    meta: doc.meta || null,
  };
}

async function writeCollections(adapter, collections, metaPatch) {
  await adapter.set("companies", collections.companies);
  await adapter.set("contacts", collections.contacts);
  await adapter.set("applications", collections.applications);
  await adapter.set("events", collections.events);
  if (metaPatch) await saveMeta(adapter, metaPatch);
  emit("app:data-changed", { entity: "applications", action: "import" });
  emit("app:data-changed", { entity: "companies", action: "import" });
  emit("app:data-changed", { entity: "contacts", action: "import" });
  emit("app:data-changed", { entity: "events", action: "import" });
}

/**
 * Apply a validated backup. On replace, caller should already have downloaded auto-backup.
 */
export async function applyImportDocument(adapter, doc, { mode = "merge" } = {}) {
  const existing = {
    applications: (await adapter.get("applications")) || [],
    companies: (await adapter.get("companies")) || [],
    contacts: (await adapter.get("contacts")) || [],
    events: (await adapter.get("events")) || [],
  };
  const preview = previewImportDocument(doc, existing);
  if (!preview.ok) {
    return { ok: false, errors: preview.errors };
  }

  const currentMeta = await getMeta(adapter);
  const importedPrefs = doc.meta
    ? normalizePreferences(doc.meta.preferences || doc.meta)
    : preferencesFromMeta(currentMeta);

  if (mode === "replace") {
    await writeCollections(adapter, preview.incoming, {
      theme: doc.meta?.theme || currentMeta.theme,
      demoDataLoaded: Boolean(doc.meta?.demoDataLoaded),
      preferences: importedPrefs,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    });
    return { ok: true, mode, summary: preview.summary };
  }

  // Merge: upsert by id; newer updatedAt wins on collision
  function mergeList(existingList, incomingList) {
    const map = new Map(existingList.map((item) => [item.id, item]));
    incomingList.forEach((item) => {
      const prev = map.get(item.id);
      if (!prev) {
        map.set(item.id, item);
        return;
      }
      const prevTime = Date.parse(prev.updatedAt || 0) || 0;
      const nextTime = Date.parse(item.updatedAt || 0) || 0;
      if (nextTime >= prevTime) map.set(item.id, item);
    });
    return [...map.values()];
  }

  const merged = {
    companies: mergeList(existing.companies, preview.incoming.companies),
    contacts: mergeList(existing.contacts, preview.incoming.contacts),
    applications: mergeList(existing.applications, preview.incoming.applications),
    events: mergeList(existing.events, preview.incoming.events),
  };

  await writeCollections(adapter, merged, {
    preferences: importedPrefs,
    demoDataLoaded: currentMeta.demoDataLoaded || Boolean(doc.meta?.demoDataLoaded),
  });

  return { ok: true, mode: "merge", summary: preview.summary };
}

/**
 * Preview CSV application rows with mapping. Does not write.
 * Duplicate policy: skip rows that match existing id OR same title+company+appliedAt.
 */
export function previewApplicationCsvImport({
  csvText,
  mapping,
  existingApplications = [],
  companies = [],
}) {
  const parsed = parseCsv(csvText);
  if (parsed.errors.length && !parsed.rows.length) {
    return {
      ok: false,
      errors: parsed.errors,
      rows: [],
      summary: { successful: 0, skipped: 0, invalid: 0 },
    };
  }

  if (!mapping?.title) {
    return {
      ok: false,
      errors: [{ row: 0, message: "Map a column to Title (required)." }],
      rows: [],
      summary: { successful: 0, skipped: 0, invalid: 0 },
    };
  }

  const byId = new Map(existingApplications.map((a) => [a.id, a]));
  const fingerprint = new Set(
    existingApplications.map(
      (a) =>
        `${String(a.title || "")
          .trim()
          .toLowerCase()}|${companyDisplayName(a)
          .trim()
          .toLowerCase()}|${a.appliedAt || ""}`,
    ),
  );
  const companyByName = new Map(
    companies.map((c) => [String(c.name || "").trim().toLowerCase(), c]),
  );

  const results = [];
  let successful = 0;
  let skipped = 0;
  let invalid = 0;

  parsed.rows.forEach(({ rowNumber, values }) => {
    const get = (field) => {
      const header = mapping[field];
      if (!header) return "";
      return String(values[header] ?? "").trim();
    };

    const title = get("title");
    const companyName = get("company");
    const status = get("status") || "wishlist";
    const id = get("id");
    const appliedAt = get("appliedAt") || null;

    const rowErrors = [];
    if (!title) rowErrors.push("Title is required.");

    const payload = {
      id: id || undefined,
      title,
      companyNameSnapshot: companyName,
      companyId: companyByName.get(companyName.toLowerCase())?.id || null,
      status,
      type: get("type") || "job",
      priority: get("priority") || "medium",
      country: get("country"),
      location: get("location"),
      workMode: get("workMode") || "unknown",
      salaryMin: get("salaryMin") === "" ? null : Number(get("salaryMin")),
      salaryMax: get("salaryMax") === "" ? null : Number(get("salaryMax")),
      currency: get("currency") || "EUR",
      sourceUrl: get("sourceUrl"),
      appliedAt,
      deadlineAt: get("deadlineAt") || null,
      followUpAt: get("followUpAt") || null,
      contactEmail: get("contactEmail"),
      tags: get("tags")
        ? get("tags")
            .split(/[;,]/)
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
      notes: get("notes"),
      createdAt: get("createdAt") || undefined,
      updatedAt: get("updatedAt") || undefined,
    };

    if (Number.isNaN(payload.salaryMin)) rowErrors.push("salaryMin must be a number.");
    if (Number.isNaN(payload.salaryMax)) rowErrors.push("salaryMax must be a number.");

    let entity = null;
    if (!rowErrors.length) {
      entity = createApplication(payload);
      const validation = validateApplication(entity);
      if (!validation.ok) {
        validation.errors.forEach((e) => rowErrors.push(e.message));
      }
    }

    const fp = `${title.toLowerCase()}|${companyName.toLowerCase()}|${appliedAt || ""}`;
    let action = "import";
    if (rowErrors.length) {
      action = "invalid";
      invalid += 1;
    } else if ((id && byId.has(id)) || fingerprint.has(fp)) {
      action = "skip";
      skipped += 1;
    } else {
      successful += 1;
      fingerprint.add(fp);
      if (entity?.id) byId.set(entity.id, entity);
    }

    results.push({
      rowNumber,
      action,
      errors: rowErrors,
      entity: action === "import" ? entity : null,
      preview: {
        title,
        company: companyName,
        status,
        appliedAt: appliedAt || "",
      },
    });
  });

  return {
    ok: true,
    errors: parsed.errors,
    headers: parsed.headers,
    rows: results,
    summary: { successful, skipped, invalid },
  };
}

export async function applyApplicationCsvImport(adapter, previewRows) {
  const toImport = previewRows.filter((r) => r.action === "import" && r.entity);
  if (!toImport.length) {
    return { ok: true, imported: 0 };
  }
  const apps = (await adapter.get("applications")) || [];
  const next = [...apps, ...toImport.map((r) => r.entity)];
  await adapter.set("applications", next);
  emit("app:data-changed", { entity: "applications", action: "csv-import" });
  return { ok: true, imported: toImport.length };
}

export async function estimateStorageUsage(adapter, prefix = "career-tracker:") {
  let bytes = 0;
  let keys = 0;
  if (typeof localStorage === "undefined") {
    // Memory adapters used in unit tests
    for (const key of ["meta", "applications", "companies", "contacts", "events"]) {
      const value = await adapter.get(key);
      if (value != null) {
        bytes += JSON.stringify(value).length * 2;
        keys += 1;
      }
    }
    return { bytes, keys, human: formatBytes(bytes) };
  }
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (!k?.startsWith(prefix)) continue;
    keys += 1;
    const v = localStorage.getItem(k) || "";
    bytes += k.length * 2 + v.length * 2;
  }
  return { bytes, keys, human: formatBytes(bytes) };
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function countCollections(adapter) {
  const [applications, companies, contacts, events] = await Promise.all([
    adapter.get("applications"),
    adapter.get("companies"),
    adapter.get("contacts"),
    adapter.get("events"),
  ]);
  const apps = Array.isArray(applications) ? applications : [];
  const cos = Array.isArray(companies) ? companies : [];
  const cts = Array.isArray(contacts) ? contacts : [];
  const evs = Array.isArray(events) ? events : [];
  return {
    applications: apps.length,
    companies: cos.length,
    contacts: cts.length,
    events: evs.length,
    demoApplications: apps.filter((a) => a.isDemo).length,
    personalApplications: apps.filter((a) => !a.isDemo).length,
    demoCompanies: cos.filter((c) => c.isDemo).length,
    demoContacts: cts.filter((c) => c.isDemo).length,
    demoEvents: evs.filter((e) => e.isDemo).length,
  };
}

export async function resetPreferences(adapter) {
  const { defaultPreferences } = await import("../domain/preferences.js");
  await saveMeta(adapter, { preferences: defaultPreferences() });
  emit("app:data-changed", { entity: "meta", action: "preferences-reset" });
}

export async function deleteAllPersonalData(adapter) {
  const meta = await getMeta(adapter);
  await adapter.set("applications", []);
  await adapter.set("companies", []);
  await adapter.set("contacts", []);
  await adapter.set("events", []);
  await saveMeta(adapter, {
    demoDataLoaded: false,
    theme: meta.theme || "system",
    preferences: preferencesFromMeta(meta),
  });
  emit("app:data-changed", { entity: "applications", action: "reset" });
  emit("app:data-changed", { entity: "companies", action: "reset" });
  emit("app:data-changed", { entity: "contacts", action: "reset" });
  emit("app:data-changed", { entity: "events", action: "reset" });
}

// Re-export escape for tests
export { escapeCsvValue, parseCsv, serializeCsv };
