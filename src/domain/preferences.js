/**
 * User preferences stored on Meta (LocalStorage).
 * Defaults apply when fields are missing — no schema fabrication.
 */

import { STATUS_IDS } from "./statuses.js";

export const DATE_FORMATS = [
  { id: "iso", label: "YYYY-MM-DD" },
  { id: "dmy", label: "DD/MM/YYYY" },
  { id: "mdy", label: "MM/DD/YYYY" },
];

export const WEEK_STARTS = [
  { id: "monday", label: "Monday", value: 1 },
  { id: "sunday", label: "Sunday", value: 0 },
];

export const SORT_PRESETS = [
  { id: "updatedAt:desc", label: "Recently updated" },
  { id: "updatedAt:asc", label: "Oldest updated" },
  { id: "appliedAt:desc", label: "Applied date (newest)" },
  { id: "appliedAt:asc", label: "Applied date (oldest)" },
  { id: "title:asc", label: "Title A–Z" },
  { id: "company:asc", label: "Company A–Z" },
  { id: "priority:desc", label: "Priority (high first)" },
];

export const CALENDAR_VIEWS = [
  { id: "month", label: "Month" },
  { id: "week", label: "Week" },
  { id: "agenda", label: "Agenda" },
];

export function defaultPreferences() {
  return {
    dateFormat: "iso",
    firstDayOfWeek: "monday",
    defaultApplicationStatus: "wishlist",
    defaultSort: "updatedAt:desc",
    defaultCalendarView: "month",
  };
}

export function normalizePreferences(raw = {}) {
  const base = defaultPreferences();
  const dateFormat = DATE_FORMATS.some((d) => d.id === raw.dateFormat)
    ? raw.dateFormat
    : base.dateFormat;
  const firstDayOfWeek = WEEK_STARTS.some((d) => d.id === raw.firstDayOfWeek)
    ? raw.firstDayOfWeek
    : base.firstDayOfWeek;
  const defaultApplicationStatus = STATUS_IDS.has(raw.defaultApplicationStatus)
    ? raw.defaultApplicationStatus
    : base.defaultApplicationStatus;
  const defaultSort = SORT_PRESETS.some((d) => d.id === raw.defaultSort)
    ? raw.defaultSort
    : base.defaultSort;
  const defaultCalendarView = CALENDAR_VIEWS.some((d) => d.id === raw.defaultCalendarView)
    ? raw.defaultCalendarView
    : base.defaultCalendarView;

  return {
    dateFormat,
    firstDayOfWeek,
    defaultApplicationStatus,
    defaultSort,
    defaultCalendarView,
  };
}

export function preferencesFromMeta(meta = {}) {
  return normalizePreferences(meta.preferences || meta);
}

export function weekStartNumber(prefId) {
  return WEEK_STARTS.find((w) => w.id === prefId)?.value ?? 1;
}

export function formatDateWithPreference(value, dateFormat = "iso") {
  if (!value) return "—";
  const key = String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return formatDateWithPreference(iso, dateFormat);
  }
  const [y, m, d] = key.split("-");
  if (dateFormat === "dmy") return `${d}/${m}/${y}`;
  if (dateFormat === "mdy") return `${m}/${d}/${y}`;
  return key;
}

export function parseSortPreset(preset) {
  const [sort, direction] = String(preset || "updatedAt:desc").split(":");
  return { sort: sort || "updatedAt", direction: direction === "asc" ? "asc" : "desc" };
}
