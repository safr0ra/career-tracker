import { validateTheme } from "../domain/validators.js";
import { getMeta, saveMeta } from "../data/storage/migrate.js";
import { emit } from "./events.js";

/** @type {ReturnType<import('../data/storage/localStorageAdapter.js').createLocalStorageAdapter> | null} */
let adapter = null;
/** @type {'light'|'dark'|'system'} */
let preference = "system";
let mediaQuery = null;

function resolvedTheme(pref) {
  if (pref === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return pref;
}

function applyDom(pref) {
  const resolved = resolvedTheme(pref);
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.setAttribute("data-theme-preference", pref);
  emit("theme:changed", { preference: pref, resolved });
}

function onSystemChange() {
  if (preference === "system") applyDom("system");
}

export async function initTheme(storageAdapter, initialMeta) {
  adapter = storageAdapter;
  preference = initialMeta?.theme || "system";
  applyDom(preference);

  mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  mediaQuery.addEventListener("change", onSystemChange);
}

export function getThemePreference() {
  return preference;
}

export function getResolvedTheme() {
  return resolvedTheme(preference);
}

export async function setThemePreference(next) {
  const result = validateTheme(next);
  if (!result.ok) throw new Error(result.errors[0]?.message || "Invalid theme");

  preference = next;
  applyDom(preference);

  if (adapter) {
    await saveMeta(adapter, { theme: preference });
  }

  return preference;
}

export async function refreshThemeFromStorage() {
  if (!adapter) return preference;
  const meta = await getMeta(adapter);
  preference = meta.theme || "system";
  applyDom(preference);
  return preference;
}
