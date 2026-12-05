import { StorageError } from "./adapter.js";

export function createLocalStorageAdapter(prefix = "career-tracker:") {
  function fullKey(key) {
    return `${prefix}${key}`;
  }

  return {
    async get(key) {
      try {
        const raw = localStorage.getItem(fullKey(key));
        if (raw == null) return null;
        return JSON.parse(raw);
      } catch (_err) {
        throw new StorageError("Could not read stored data.", "corrupt");
      }
    },

    async set(key, value) {
      try {
        localStorage.setItem(fullKey(key), JSON.stringify(value));
      } catch (err) {
        if (err?.name === "QuotaExceededError" || err?.code === 22) {
          throw new StorageError("Storage quota exceeded. Export or delete data, then try again.", "quota");
        }
        throw new StorageError("Could not save data.", "unavailable");
      }
    },

    async remove(key) {
      localStorage.removeItem(fullKey(key));
    },

    async clear() {
      const keys = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k?.startsWith(prefix)) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    },
  };
}
