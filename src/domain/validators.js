/** Lightweight validators for Phase 2; expanded in later phases. */

const THEMES = new Set(["light", "dark", "system"]);

export function validateTheme(value) {
  if (!THEMES.has(value)) {
    return { ok: false, errors: [{ path: "theme", code: "enum", message: "Theme must be light, dark, or system." }] };
  }
  return { ok: true, errors: [] };
}

export function isNonEmptyString(value, max = 500) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max;
}
