import {
  parseLocalDateTime,
  toDateKey,
  startOfDay,
  addDays,
  sameDay,
  isBeforeDay,
} from "../lib/dates.js";

export function eventStartDate(event) {
  return parseLocalDateTime(event?.startsAt);
}

export function eventEndDate(event) {
  return parseLocalDateTime(event?.endsAt || event?.startsAt);
}

export function eventOccursOnDay(event, day) {
  const start = eventStartDate(event);
  if (!start) return false;
  const end = eventEndDate(event) || start;
  const dayStart = startOfDay(day);
  return startOfDay(start) <= dayStart && startOfDay(end) >= dayStart;
}

export function filterEvents(events, { type = "", includeCompleted = true, search = "" } = {}) {
  const needle = String(search || "").trim().toLowerCase();
  return events.filter((event) => {
    if (!includeCompleted && event.completed) return false;
    if (type && event.type !== type) return false;
    if (needle) {
      const hay = `${event.title} ${event.location} ${event.notes}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
}

export function eventsForDay(events, day, query = {}) {
  return filterEvents(events, query)
    .filter((event) => eventOccursOnDay(event, day))
    .sort(compareEvents);
}

export function eventsInRange(events, rangeStart, rangeEnd, query = {}) {
  const start = startOfDay(rangeStart);
  const end = startOfDay(rangeEnd);
  return filterEvents(events, query)
    .filter((event) => {
      const s = eventStartDate(event);
      const e = eventEndDate(event) || s;
      if (!s) return false;
      return startOfDay(s) <= end && startOfDay(e) >= start;
    })
    .sort(compareEvents);
}

export function compareEvents(a, b) {
  if (Boolean(a.completed) !== Boolean(b.completed)) return a.completed ? 1 : -1;
  const as = String(a.startsAt || "");
  const bs = String(b.startsAt || "");
  if (as < bs) return -1;
  if (as > bs) return 1;
  return String(a.title || "").localeCompare(String(b.title || ""));
}

export function isEventOverdue(event, now = new Date()) {
  if (!event || event.completed) return false;
  const end = eventEndDate(event);
  if (!end) return false;
  return isBeforeDay(end, now);
}

export function getTodaysEvents(events, now = new Date()) {
  return eventsForDay(events, now, { includeCompleted: true });
}

export function getUpcomingByType(events, type, withinDays = 14, now = new Date()) {
  const start = startOfDay(now);
  const end = addDays(start, withinDays);
  return eventsInRange(events, start, end, { type, includeCompleted: false });
}

export function getOverdueEvents(events, now = new Date()) {
  return filterEvents(events, { includeCompleted: false })
    .filter((event) => isEventOverdue(event, now))
    .sort(compareEvents);
}

export function getCompletedEvents(events, limit = 10) {
  return filterEvents(events, { includeCompleted: true })
    .filter((e) => e.completed)
    .sort((a, b) => String(b.completedAt || b.updatedAt || "").localeCompare(String(a.completedAt || a.updatedAt || "")))
    .slice(0, limit);
}

export function summarizeEvents(events, now = new Date()) {
  const today = getTodaysEvents(events, now).filter((e) => !e.completed);
  return {
    today: today.length,
    interviews: getUpcomingByType(events, "interview", 14, now).length,
    deadlines: getUpcomingByType(events, "deadline", 14, now).length,
    overdue: getOverdueEvents(events, now).length,
    completed: events.filter((e) => e.completed).length,
  };
}

export function groupEventsByDateKey(events) {
  const map = new Map();
  for (const event of events) {
    const start = eventStartDate(event);
    const end = eventEndDate(event) || start;
    if (!start) continue;
    let cursor = startOfDay(start);
    const last = startOfDay(end);
    while (cursor <= last) {
      const key = toDateKey(cursor);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(event);
      cursor = addDays(cursor, 1);
    }
  }
  for (const list of map.values()) list.sort(compareEvents);
  return map;
}

export { sameDay };
