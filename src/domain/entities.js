import { createId } from "../lib/id.js";

/**
 * Normalize and create an Application entity.
 * Compatible with DATA_MODEL.md plus Phase 3 fields: country, followUpAt,
 * contactNameSnapshot, contactEmail.
 */
export function createApplication(input = {}, { existing } = {}) {
  const now = new Date().toISOString();
  const base = existing || {};

  return {
    id: base.id || input.id || createId(),
    title: String(input.title ?? base.title ?? "").trim(),
    companyId: input.companyId !== undefined ? input.companyId || null : base.companyId ?? null,
    companyNameSnapshot: String(
      input.companyNameSnapshot ?? input.companyName ?? base.companyNameSnapshot ?? "",
    ).trim(),
    status: input.status ?? base.status ?? "wishlist",
    type: input.type ?? base.type ?? "job",
    priority: input.priority ?? base.priority ?? "medium",
    country: String(input.country ?? base.country ?? "").trim(),
    location: String(input.location ?? base.location ?? "").trim(),
    workMode: input.workMode ?? base.workMode ?? "unknown",
    salaryMin: normalizeNumber(input.salaryMin ?? base.salaryMin),
    salaryMax: normalizeNumber(input.salaryMax ?? base.salaryMax),
    currency: String(input.currency ?? base.currency ?? "EUR").trim() || "EUR",
    sourceUrl: String(input.sourceUrl ?? base.sourceUrl ?? "").trim(),
    appliedAt: normalizeDate(input.appliedAt ?? base.appliedAt),
    deadlineAt: normalizeDate(input.deadlineAt ?? base.deadlineAt),
    followUpAt: normalizeDate(input.followUpAt ?? base.followUpAt),
    contactIds: Array.isArray(input.contactIds)
      ? [...new Set(input.contactIds.filter(Boolean))]
      : Array.isArray(base.contactIds)
        ? [...base.contactIds]
        : [],
    contactNameSnapshot: String(
      input.contactNameSnapshot ?? input.contactPerson ?? base.contactNameSnapshot ?? "",
    ).trim(),
    contactEmail: String(input.contactEmail ?? base.contactEmail ?? "").trim(),
    tags: normalizeTags(input.tags ?? base.tags),
    notes: String(input.notes ?? base.notes ?? ""),
    isDemo: Boolean(input.isDemo ?? base.isDemo ?? false),
    createdAt: base.createdAt || now,
    updatedAt: now,
  };
}

export function createCompany(input = {}, { existing } = {}) {
  const now = new Date().toISOString();
  const base = existing || {};
  const name = String(input.name ?? base.name ?? "").trim();
  return {
    id: base.id || input.id || createId(),
    name,
    country: String(input.country ?? base.country ?? "").trim(),
    city: String(input.city ?? base.city ?? input.location ?? base.location ?? "").trim(),
    website: String(input.website ?? base.website ?? "").trim(),
    industry: String(input.industry ?? base.industry ?? "").trim(),
    size: input.size ?? base.size ?? "unknown",
    linkedin: String(input.linkedin ?? base.linkedin ?? "").trim(),
    notes: String(input.notes ?? base.notes ?? ""),
    isDemo: Boolean(input.isDemo ?? base.isDemo ?? false),
    createdAt: base.createdAt || now,
    updatedAt: now,
  };
}

export function createContact(input = {}, { existing } = {}) {
  const now = new Date().toISOString();
  const base = existing || {};
  const firstName = String(input.firstName ?? base.firstName ?? "").trim();
  const lastName = String(input.lastName ?? base.lastName ?? "").trim();
  // Backward-compatible single name field support
  let resolvedFirst = firstName;
  let resolvedLast = lastName;
  if (!resolvedFirst && !resolvedLast && (input.name || base.name)) {
    const parts = String(input.name ?? base.name)
      .trim()
      .split(/\s+/);
    resolvedFirst = parts[0] || "";
    resolvedLast = parts.slice(1).join(" ");
  }

  const history = normalizeHistory(input.communicationHistory ?? base.communicationHistory);

  return {
    id: base.id || input.id || createId(),
    firstName: resolvedFirst,
    lastName: resolvedLast,
    companyId: input.companyId !== undefined ? input.companyId || null : base.companyId ?? null,
    jobTitle: String(input.jobTitle ?? input.role ?? base.jobTitle ?? base.role ?? "").trim(),
    email: String(input.email ?? base.email ?? "").trim(),
    phone: String(input.phone ?? base.phone ?? "").trim(),
    linkedin: String(input.linkedin ?? base.linkedin ?? "").trim(),
    preferredMethod: input.preferredMethod ?? base.preferredMethod ?? "email",
    lastContactAt: normalizeDate(input.lastContactAt ?? base.lastContactAt),
    nextFollowUpAt: normalizeDate(input.nextFollowUpAt ?? base.nextFollowUpAt),
    communicationHistory: history,
    notes: String(input.notes ?? base.notes ?? ""),
    isDemo: Boolean(input.isDemo ?? base.isDemo ?? false),
    createdAt: base.createdAt || now,
    updatedAt: now,
  };
}

export function createCommunicationEntry(input = {}) {
  return {
    id: input.id || createId(),
    date: normalizeDate(input.date) || new Date().toISOString().slice(0, 10),
    method: input.method || "other",
    summary: String(input.summary || "").trim(),
    createdAt: input.createdAt || new Date().toISOString(),
  };
}

export function contactDisplayName(contact) {
  if (!contact) return "Unknown contact";
  const full = `${contact.firstName || ""} ${contact.lastName || ""}`.trim();
  if (full) return full;
  if (contact.name) return String(contact.name).trim();
  return contact.email || "Unknown contact";
}

export function duplicateApplication(source) {
  return createApplication(
    {
      ...source,
      title: `${source.title} (Copy)`,
      id: undefined,
      createdAt: undefined,
      updatedAt: undefined,
      isDemo: false,
    },
    {},
  );
}

export function companyDisplayName(app, companiesById) {
  if (app?.companyId && companiesById?.[app.companyId]?.name) {
    return companiesById[app.companyId].name;
  }
  return app?.companyNameSnapshot?.trim() || "Unknown company";
}

function normalizeNumber(value) {
  if (value === "" || value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeDate(value) {
  if (value == null || value === "") return null;
  const str = String(value).trim();
  return str || null;
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) {
    if (typeof tags === "string") {
      return tags
        .split(",")
        .map((t) => t.trim().replace(/^#/, "").toLowerCase())
        .filter(Boolean)
        .slice(0, 20);
    }
    return [];
  }
  return [...new Set(tags.map((t) => String(t).trim().replace(/^#/, "").toLowerCase()).filter(Boolean))].slice(
    0,
    20,
  );
}

function normalizeHistory(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(Boolean)
    .map((entry) => createCommunicationEntry(entry))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
