import { createLocalStorageAdapter } from "./localStorageAdapter.js";
import { createCompany, createContact, createApplication } from "../../domain/entities.js";
import { normalizeCompanyName } from "../../domain/enums.js";
import { syncFollowUpEvents } from "../sync/followUpSync.js";
import { migrateApplicationAnalyticsFields } from "../../domain/milestones.js";
import { defaultPreferences, normalizePreferences } from "../../domain/preferences.js";

export const CURRENT_SCHEMA_VERSION = 4;

const META_KEY = "meta";
const COLLECTION_KEYS = ["applications", "companies", "contacts", "events"];

function defaultMeta() {
  const now = new Date().toISOString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    theme: "system",
    demoDataLoaded: false,
    preferences: defaultPreferences(),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Link legacy application company/contact snapshots into Company/Contact entities.
 * Idempotent: skips apps that already have companyId / contactIds.
 */
export async function migrateSnapshotsToEntities(adapter) {
  let companies = (await adapter.get("companies")) || [];
  let contacts = (await adapter.get("contacts")) || [];
  let applications = (await adapter.get("applications")) || [];
  if (!Array.isArray(companies) || !Array.isArray(contacts) || !Array.isArray(applications)) {
    return { companiesCreated: 0, contactsCreated: 0, applicationsUpdated: 0 };
  }

  const byName = new Map(
    companies.map((c) => [normalizeCompanyName(c.name), c]),
  );

  let companiesCreated = 0;
  let contactsCreated = 0;
  let applicationsUpdated = 0;
  let dirtyCompanies = false;
  let dirtyContacts = false;
  let dirtyApps = false;

  const nextApps = applications.map((app) => {
    let changed = false;
    let companyId = app.companyId || null;
    const snapshot = String(app.companyNameSnapshot || "").trim();

    if (!companyId && snapshot) {
      const key = normalizeCompanyName(snapshot);
      let company = byName.get(key);
      if (!company) {
        company = createCompany({
          name: snapshot,
          country: app.country || "",
          city: app.location || "",
        });
        companies = [...companies, company];
        byName.set(key, company);
        companiesCreated += 1;
        dirtyCompanies = true;
      }
      companyId = company.id;
      changed = true;
    }

    let contactIds = Array.isArray(app.contactIds) ? [...app.contactIds] : [];
    const contactName = String(app.contactNameSnapshot || "").trim();
    const contactEmail = String(app.contactEmail || "").trim();
    if (!contactIds.length && (contactName || contactEmail)) {
      const existing = contacts.find((c) => {
        const sameEmail = contactEmail && c.email && c.email.toLowerCase() === contactEmail.toLowerCase();
        const sameName =
          contactName &&
          `${c.firstName || ""} ${c.lastName || ""}`.trim().toLowerCase() === contactName.toLowerCase();
        const sameCompany = !companyId || c.companyId === companyId;
        return sameCompany && (sameEmail || sameName);
      });

      let contact = existing;
      if (!contact) {
        contact = createContact({
          name: contactName || contactEmail,
          email: contactEmail,
          companyId,
        });
        contacts = [...contacts, contact];
        contactsCreated += 1;
        dirtyContacts = true;
      }
      contactIds = [contact.id];
      changed = true;
    }

    if (!changed) return app;
    applicationsUpdated += 1;
    dirtyApps = true;
    return createApplication(
      {
        ...app,
        companyId,
        contactIds,
        companyNameSnapshot: snapshot || app.companyNameSnapshot,
      },
      { existing: app },
    );
  });

  if (dirtyCompanies) await adapter.set("companies", companies);
  if (dirtyContacts) await adapter.set("contacts", contacts);
  if (dirtyApps) await adapter.set("applications", nextApps);

  return { companiesCreated, contactsCreated, applicationsUpdated };
}

/**
 * Ensures Meta exists and schemaVersion is current.
 * Never overwrites existing collection data on init — only creates missing keys.
 */
export async function bootstrapStorage(adapter = createLocalStorageAdapter()) {
  let meta = await adapter.get(META_KEY);
  let migrated = false;

  if (!meta || typeof meta !== "object") {
    meta = defaultMeta();
    await adapter.set(META_KEY, meta);
    migrated = true;
  }

  for (const key of COLLECTION_KEYS) {
    const existing = await adapter.get(key);
    if (existing == null) {
      await adapter.set(key, []);
    } else if (!Array.isArray(existing)) {
      console.warn(`[storage] Expected array for ${key}; left unchanged.`);
    }
  }

  let version = typeof meta.schemaVersion === "number" ? meta.schemaVersion : 0;

  if (version < 1) {
    version = 1;
    migrated = true;
  }

  if (version < 2) {
    await migrateSnapshotsToEntities(adapter);
    version = 2;
    migrated = true;
  }

  if (version < 3) {
    await syncFollowUpEvents(adapter);
    version = 3;
    migrated = true;
  }

  if (version < 4) {
    await migrateAnalyticsFields(adapter);
    version = 4;
    migrated = true;
  }

  if (!["light", "dark", "system"].includes(meta.theme)) {
    meta.theme = "system";
    migrated = true;
  }

  const normalizedPrefs = normalizePreferences(meta.preferences || {});
  if (JSON.stringify(meta.preferences || {}) !== JSON.stringify(normalizedPrefs)) {
    meta.preferences = normalizedPrefs;
    migrated = true;
  }

  if (migrated || meta.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    meta = {
      ...defaultMeta(),
      ...meta,
      preferences: normalizePreferences(meta.preferences || {}),
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    await adapter.set(META_KEY, meta);
  }

  return { adapter, meta, migrated };
}

export async function saveMeta(adapter, patch) {
  const current = (await adapter.get(META_KEY)) || defaultMeta();
  const next = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await adapter.set(META_KEY, next);
  return next;
}

export async function getMeta(adapter) {
  return (await adapter.get(META_KEY)) || defaultMeta();
}

/**
 * Add milestones + statusHistory using only existing timestamps (no invented dates).
 */
export async function migrateAnalyticsFields(adapter) {
  const applications = (await adapter.get("applications")) || [];
  if (!Array.isArray(applications) || !applications.length) {
    return { updated: 0 };
  }

  let updated = 0;
  const next = applications.map((app) => {
    const { milestones, statusHistory } = migrateApplicationAnalyticsFields(app);
    const sameMilestones =
      JSON.stringify(app.milestones || {}) === JSON.stringify(milestones);
    const sameHistory =
      JSON.stringify(app.statusHistory || []) === JSON.stringify(statusHistory);
    if (sameMilestones && sameHistory) return app;
    updated += 1;
    return {
      ...app,
      milestones,
      statusHistory,
    };
  });

  if (updated) await adapter.set("applications", next);
  return { updated };
}
