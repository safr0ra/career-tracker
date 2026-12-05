import { getMeta, saveMeta } from "../data/storage/migrate.js";
import { preferencesFromMeta, normalizePreferences } from "../domain/preferences.js";
import { emit } from "./events.js";

let adapter = null;
let cached = preferencesFromMeta({});

export async function initPreferences(storageAdapter, initialMeta) {
  adapter = storageAdapter;
  cached = preferencesFromMeta(initialMeta || {});
  return cached;
}

export function getPreferences() {
  return cached;
}

export async function setPreferences(patch) {
  const next = normalizePreferences({ ...cached, ...patch });
  cached = next;
  if (adapter) {
    await saveMeta(adapter, { preferences: next });
  }
  emit("preferences:changed", next);
  return next;
}

export async function refreshPreferencesFromStorage() {
  if (!adapter) return cached;
  const meta = await getMeta(adapter);
  cached = preferencesFromMeta(meta);
  return cached;
}
