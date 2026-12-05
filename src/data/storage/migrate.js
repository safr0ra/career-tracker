import { createLocalStorageAdapter } from "./localStorageAdapter.js";

export const CURRENT_SCHEMA_VERSION = 1;

const META_KEY = "meta";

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
 * @param {ReturnType<typeof createLocalStorageAdapter>} [adapter]
 */
export async function bootstrapStorage(adapter = createLocalStorageAdapter()) {
  let meta = await adapter.get(META_KEY);

  if (!meta || typeof meta !== "object") {
    meta = defaultMeta();
    await adapter.set(META_KEY, meta);
    return { adapter, meta, migrated: true };
  }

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
