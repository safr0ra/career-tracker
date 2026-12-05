import { STATUS_IDS, TYPE_IDS, PRIORITY_IDS, WORK_MODE_IDS } from "./statuses.js";
import { COMPANY_SIZE_IDS, COMMUNICATION_METHOD_IDS, EVENT_TYPE_IDS } from "./enums.js";
import { parseLocalDateTime } from "../lib/dates.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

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
  if (!company && !data.companyId) {
    errors.push({
      path: "companyNameSnapshot",
      code: "required",
      message: "Company is required.",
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

export function validateCompany(data) {
  /** @type {FieldError[]} */
  const errors = [];
  const name = String(data.name ?? "").trim();
  if (!name) {
    errors.push({ path: "name", code: "required", message: "Company name is required." });
  } else if (name.length > 120) {
    errors.push({ path: "name", code: "max", message: "Company name must be 120 characters or fewer." });
  }

  if (String(data.country ?? "").trim().length > 80) {
    errors.push({ path: "country", code: "max", message: "Country must be 80 characters or fewer." });
  }
  if (String(data.city ?? "").trim().length > 120) {
    errors.push({ path: "city", code: "max", message: "City must be 120 characters or fewer." });
  }
  if (String(data.industry ?? "").trim().length > 80) {
    errors.push({ path: "industry", code: "max", message: "Industry must be 80 characters or fewer." });
  }
  if (data.size && !COMPANY_SIZE_IDS.has(data.size)) {
    errors.push({ path: "size", code: "enum", message: "Select a valid company size." });
  }
  if (!isValidUrl(String(data.website ?? "").trim())) {
    errors.push({ path: "website", code: "url", message: "Website must start with http:// or https://." });
  }
  if (!isValidUrl(String(data.linkedin ?? "").trim())) {
    errors.push({ path: "linkedin", code: "url", message: "LinkedIn URL must start with http:// or https://." });
  }
  if (String(data.notes ?? "").length > 5000) {
    errors.push({ path: "notes", code: "max", message: "Notes must be 5000 characters or fewer." });
  }
  return { ok: errors.length === 0, errors };
}

export function validateContact(data) {
  /** @type {FieldError[]} */
  const errors = [];
  const firstName = String(data.firstName ?? "").trim();
  const lastName = String(data.lastName ?? "").trim();
  if (!firstName && !lastName) {
    errors.push({ path: "firstName", code: "required", message: "First or last name is required." });
  }
  if (firstName.length > 80) {
    errors.push({ path: "firstName", code: "max", message: "First name must be 80 characters or fewer." });
  }
  if (lastName.length > 80) {
    errors.push({ path: "lastName", code: "max", message: "Last name must be 80 characters or fewer." });
  }
  if (String(data.jobTitle ?? "").trim().length > 120) {
    errors.push({ path: "jobTitle", code: "max", message: "Job title must be 120 characters or fewer." });
  }
  if (!isValidEmail(String(data.email ?? "").trim())) {
    errors.push({ path: "email", code: "email", message: "Enter a valid email address." });
  }
  if (String(data.phone ?? "").trim().length > 40) {
    errors.push({ path: "phone", code: "max", message: "Phone must be 40 characters or fewer." });
  }
  if (!isValidUrl(String(data.linkedin ?? "").trim())) {
    errors.push({ path: "linkedin", code: "url", message: "LinkedIn URL must start with http:// or https://." });
  }
  if (data.preferredMethod && !COMMUNICATION_METHOD_IDS.has(data.preferredMethod)) {
    errors.push({ path: "preferredMethod", code: "enum", message: "Select a valid communication method." });
  }
  for (const [path, label] of [
    ["lastContactAt", "Last contact date"],
    ["nextFollowUpAt", "Next follow-up date"],
  ]) {
    if (data[path] && !isValidDate(String(data[path]))) {
      errors.push({ path, code: "date", message: `${label} must be a valid date (YYYY-MM-DD).` });
    }
  }
  if (String(data.notes ?? "").length > 5000) {
    errors.push({ path: "notes", code: "max", message: "Notes must be 5000 characters or fewer." });
  }
  if (Array.isArray(data.communicationHistory)) {
    data.communicationHistory.forEach((entry, index) => {
      if (entry?.summary && String(entry.summary).length > 1000) {
        errors.push({
          path: `communicationHistory.${index}.summary`,
          code: "max",
          message: "History summary must be 1000 characters or fewer.",
        });
      }
      if (entry?.method && !COMMUNICATION_METHOD_IDS.has(entry.method)) {
        errors.push({
          path: `communicationHistory.${index}.method`,
          code: "enum",
          message: "Invalid communication method in history.",
        });
      }
    });
  }
  return { ok: errors.length === 0, errors };
}

export function validateCommunicationEntry(data) {
  /** @type {FieldError[]} */
  const errors = [];
  const summary = String(data.summary ?? "").trim();
  if (!summary) {
    errors.push({ path: "summary", code: "required", message: "Summary is required." });
  } else if (summary.length > 1000) {
    errors.push({ path: "summary", code: "max", message: "Summary must be 1000 characters or fewer." });
  }
  if (!COMMUNICATION_METHOD_IDS.has(data.method)) {
    errors.push({ path: "method", code: "enum", message: "Select a communication method." });
  }
  if (!isValidDate(String(data.date ?? ""))) {
    errors.push({ path: "date", code: "date", message: "Date must be YYYY-MM-DD." });
  }
  return { ok: errors.length === 0, errors };
}

export function isValidDateTime(value) {
  if (!value) return true;
  const str = String(value).trim();
  if (DATE_RE.test(str)) return isValidDate(str);
  if (!DATETIME_RE.test(str) && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(str)) return false;
  return Boolean(parseLocalDateTime(str));
}

export function validateCalendarEvent(data) {
  /** @type {FieldError[]} */
  const errors = [];
  const title = String(data.title ?? "").trim();
  if (!title) {
    errors.push({ path: "title", code: "required", message: "Event title is required." });
  } else if (title.length > 160) {
    errors.push({ path: "title", code: "max", message: "Title must be 160 characters or fewer." });
  }

  if (!EVENT_TYPE_IDS.has(data.type)) {
    errors.push({ path: "type", code: "enum", message: "Select a valid event type." });
  }

  const startsAt = String(data.startsAt ?? "").trim();
  if (!startsAt) {
    errors.push({ path: "startsAt", code: "required", message: "Start date is required." });
  } else if (!isValidDateTime(startsAt)) {
    errors.push({ path: "startsAt", code: "date", message: "Start must be a valid date or date-time." });
  }

  const endsAt = String(data.endsAt ?? "").trim();
  if (endsAt && !isValidDateTime(endsAt)) {
    errors.push({ path: "endsAt", code: "date", message: "End must be a valid date or date-time." });
  }

  if (startsAt && endsAt && isValidDateTime(startsAt) && isValidDateTime(endsAt)) {
    const start = parseLocalDateTime(startsAt);
    const end = parseLocalDateTime(endsAt);
    if (start && end && end < start) {
      errors.push({ path: "endsAt", code: "range", message: "End must be on or after the start." });
    }
  }

  const location = String(data.location ?? "").trim();
  if (location.length > 500) {
    errors.push({ path: "location", code: "max", message: "Location must be 500 characters or fewer." });
  }
  // Any URL-like scheme must be http(s) — block javascript:, data:, etc.
  if (location && /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(location) && !isValidUrl(location)) {
    errors.push({
      path: "location",
      code: "url",
      message: "Meeting URL must start with http:// or https://.",
    });
  }

  if (String(data.notes ?? "").length > 5000) {
    errors.push({ path: "notes", code: "max", message: "Notes must be 5000 characters or fewer." });
  }

  return { ok: errors.length === 0, errors };
}
