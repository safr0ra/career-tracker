import { createLocalStorageAdapter } from "./localStorageAdapter.js";

export const CURRENT_SCHEMA_VERSION = 1;

const META_KEY = "meta";
const COLLECTION_KEYS = ["applications", "companies", "contacts", "events"];

function defaultMeta() {
  const now = new Date().toISOString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    theme: "system",
    demoDataLoaded: false,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Ensures Meta exists and schemaVersion is current.
 * Never overwrites existing collection data on init — only creates missing keys.
 * @param {ReturnType<typeof createLocalStorageAdapter>} [adapter]
 */
export async function bootstrapStorage(adapter = createLocalStorageAdapter()) {
  let meta = await adapter.get(META_KEY);

  if (!meta || typeof meta !== "object") {
    meta = defaultMeta();
    await adapter.set(META_KEY, meta);
  } else {
    let migrated = false;
    if (typeof meta.schemaVersion !== "number" || meta.schemaVersion < 1) {
      meta = {
        ...defaultMeta(),
        ...meta,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
      };
      migrated = true;
    }

    if (!["light", "dark", "system"].includes(meta.theme)) {
      meta.theme = "system";
      migrated = true;
    }

    if (migrated) {
      await adapter.set(META_KEY, meta);
    }
  }

  for (const key of COLLECTION_KEYS) {
    const existing = await adapter.get(key);
    if (existing == null) {
      await adapter.set(key, []);
    } else if (!Array.isArray(existing)) {
      // Leave corrupt data in place for recovery UX; callers can surface errors.
      console.warn(`[storage] Expected array for ${key}; left unchanged.`);
    }
  }

  return { adapter, meta, migrated: false };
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
