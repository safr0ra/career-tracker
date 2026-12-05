/**
 * Defense-in-depth for external links.
 * Only http(s) absolute URLs become href values — never javascript:, data:, etc.
 */

export function isSafeHttpUrl(value) {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** @returns {string|null} Safe href or null when the value must not be linked. */
export function safeExternalHref(value) {
  return isSafeHttpUrl(value) ? value.trim() : null;
}

/** Strip unsafe URL fields from an entity copy (import sanitization). */
export function sanitizeUrlFields(entity, fields = []) {
  const next = { ...entity };
  fields.forEach((field) => {
    if (next[field] && !isSafeHttpUrl(next[field])) {
      next[field] = "";
    }
  });
  return next;
}
