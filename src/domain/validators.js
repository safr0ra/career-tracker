import { STATUS_IDS, TYPE_IDS, PRIORITY_IDS, WORK_MODE_IDS } from "./statuses.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * @typedef {{ path: string, code: string, message: string }} FieldError
 */

export function validateTheme(value) {
  if (!["light", "dark", "system"].includes(value)) {
    return {
      ok: false,
      errors: [{ path: "theme", code: "enum", message: "Theme must be light, dark, or system." }],
    };
  }
  return { ok: true, errors: [] };
}

export function isNonEmptyString(value, max = 500) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max;
}

export function isValidUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function isValidEmail(value) {
  if (!value) return true;
  return EMAIL_RE.test(value.trim()) && value.trim().length <= 254;
}

export function isValidDate(value) {
  if (!value) return true;
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * Validate an application create/update payload (already normalized entity or form values).
 * @param {Record<string, unknown>} data
 * @returns {{ ok: boolean, errors: FieldError[] }}
 */
export function validateApplication(data) {
  /** @type {FieldError[]} */
  const errors = [];

  const title = String(data.title ?? "").trim();
  if (!title) {
    errors.push({ path: "title", code: "required", message: "Position is required." });
  } else if (title.length > 160) {
    errors.push({ path: "title", code: "max", message: "Position must be 160 characters or fewer." });
  }

  const company = String(data.companyNameSnapshot ?? data.companyName ?? "").trim();
  if (!company) {
    errors.push({
      path: "companyNameSnapshot",
      code: "required",
      message: "Company name is required.",
    });
  } else if (company.length > 120) {
    errors.push({
      path: "companyNameSnapshot",
      code: "max",
      message: "Company name must be 120 characters or fewer.",
    });
  }

  if (!STATUS_IDS.has(data.status)) {
    errors.push({ path: "status", code: "enum", message: "Select a valid status." });
  }

  if (!TYPE_IDS.has(data.type)) {
    errors.push({ path: "type", code: "enum", message: "Select a valid employment type." });
  }

  if (!PRIORITY_IDS.has(data.priority)) {
    errors.push({ path: "priority", code: "enum", message: "Select a valid priority." });
  }

  if (data.workMode && !WORK_MODE_IDS.has(data.workMode)) {
    errors.push({ path: "workMode", code: "enum", message: "Select a valid work mode." });
  }

  const country = String(data.country ?? "").trim();
  if (country.length > 80) {
    errors.push({ path: "country", code: "max", message: "Country must be 80 characters or fewer." });
  }

  const location = String(data.location ?? "").trim();
  if (location.length > 120) {
    errors.push({ path: "location", code: "max", message: "Location must be 120 characters or fewer." });
  }

  if (!isValidUrl(String(data.sourceUrl ?? "").trim())) {
    errors.push({
      path: "sourceUrl",
      code: "url",
      message: "Job listing URL must start with http:// or https://.",
    });
  }

  const email = String(data.contactEmail ?? "").trim();
  if (!isValidEmail(email)) {
    errors.push({ path: "contactEmail", code: "email", message: "Enter a valid contact email." });
  }

  for (const [path, label] of [
    ["appliedAt", "Application date"],
    ["deadlineAt", "Deadline"],
    ["followUpAt", "Follow-up date"],
  ]) {
    const value = data[path];
    if (value && !isValidDate(String(value))) {
      errors.push({ path, code: "date", message: `${label} must be a valid date (YYYY-MM-DD).` });
    }
  }

  const salaryMin = data.salaryMin;
  const salaryMax = data.salaryMax;
  if (salaryMin != null && (typeof salaryMin !== "number" || salaryMin < 0)) {
    errors.push({ path: "salaryMin", code: "range", message: "Minimum salary must be 0 or greater." });
  }
  if (salaryMax != null && (typeof salaryMax !== "number" || salaryMax < 0)) {
    errors.push({ path: "salaryMax", code: "range", message: "Maximum salary must be 0 or greater." });
  }
  if (
    typeof salaryMin === "number" &&
    typeof salaryMax === "number" &&
    salaryMax < salaryMin
  ) {
    errors.push({
      path: "salaryMax",
      code: "range",
      message: "Maximum salary must be greater than or equal to minimum salary.",
    });
  }

  const notes = String(data.notes ?? "");
  if (notes.length > 5000) {
    errors.push({ path: "notes", code: "max", message: "Notes must be 5000 characters or fewer." });
  }

  const contactName = String(data.contactNameSnapshot ?? "").trim();
  if (contactName.length > 120) {
    errors.push({
      path: "contactNameSnapshot",
      code: "max",
      message: "Contact person must be 120 characters or fewer.",
    });
  }

  return { ok: errors.length === 0, errors };
}
