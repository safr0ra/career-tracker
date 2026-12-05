/** Local-timezone date helpers. Avoid UTC day shifts for calendar UI. */

export function pad2(n) {
  return String(n).padStart(2, "0");
}

export function toDateKey(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date, days) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * @param {Date} date
 * @param {0|1} [weekStartsOn=1] 0 = Sunday, 1 = Monday
 */
export function startOfWeek(date, weekStartsOn = 1) {
  const d = startOfDay(date);
  const start = weekStartsOn === 0 ? 0 : 1;
  const day = (d.getDay() - start + 7) % 7;
  return addDays(d, -day);
}

export function endOfWeek(date) {
  return addDays(startOfWeek(date), 6);
}

export function sameDay(a, b) {
  return (
    a instanceof Date &&
    b instanceof Date &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatMonthYear(date) {
  return date.toLocaleString("en-US", { month: "long", year: "numeric" });
}

export function formatWeekRange(start) {
  const end = addDays(start, 6);
  const opts = { month: "short", day: "numeric" };
  if (start.getFullYear() !== end.getFullYear()) {
    return `${start.toLocaleDateString("en-US", { ...opts, year: "numeric" })} – ${end.toLocaleDateString("en-US", { ...opts, year: "numeric" })}`;
  }
  if (start.getMonth() !== end.getMonth()) {
    return `${start.toLocaleDateString("en-US", opts)} – ${end.toLocaleDateString("en-US", { ...opts, year: "numeric" })}`;
  }
  return `${start.toLocaleDateString("en-US", { month: "long", day: "numeric" })} – ${end.getDate()}, ${end.getFullYear()}`;
}

export function formatDisplayDate(value) {
  const date = parseDateKey(value) || (value ? new Date(value) : null);
  if (!date || Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function formatDisplayTime(value) {
  if (!value || /^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = parseLocalDateTime(value);
  if (!date) return "";
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/**
 * Parse stored local datetime (`YYYY-MM-DDTHH:mm` or ISO) as local Date.
 */
export function parseLocalDateTime(value) {
  if (!value) return null;
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return parseDateKey(str);
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (match) {
    const [, y, m, d, hh, mm] = match.map(Number);
    const date = new Date(y, m - 1, d, hh, mm, 0, 0);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const fallback = new Date(str);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function toLocalDateTimeInput(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  return `${toDateKey(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function combineDateAndTime(dateKey, timeHHmm) {
  const date = parseDateKey(dateKey);
  if (!date) return null;
  if (!timeHHmm) return toDateKey(date);
  const [hh, mm] = String(timeHHmm).split(":").map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  return `${dateKey}T${pad2(hh)}:${pad2(mm)}`;
}

export function isBeforeDay(a, b = new Date()) {
  return startOfDay(a) < startOfDay(b);
}

export function isWithinDays(date, withinDays, now = new Date()) {
  const start = startOfDay(now);
  const end = addDays(start, withinDays);
  const d = startOfDay(date);
  return d >= start && d <= end;
}
