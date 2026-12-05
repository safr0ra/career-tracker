import { createId } from "../lib/id.js";

/**
 * @typedef {import('./statuses.js').APPLICATION_STATUSES[number]['id']} StatusId
 */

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

export function companyDisplayName(app) {
  return app?.companyNameSnapshot?.trim() || "Unknown company";
}
