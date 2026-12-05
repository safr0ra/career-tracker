import { eventTypeLabel } from "../domain/enums.js";
import { parseLocalDateTime, addDays, toDateKey, pad2 } from "./dates.js";

function escapeIcs(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldLine(line) {
  const max = 75;
  if (line.length <= max) return line;
  let out = "";
  let rest = line;
  while (rest.length > max) {
    out += `${rest.slice(0, max)}\r\n `;
    rest = rest.slice(max);
  }
  return out + rest;
}

function formatUtcStamp(date = new Date()) {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

function formatLocalDate(date) {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
}

function formatLocalDateTime(date) {
  return (
    `${formatLocalDate(date)}T${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
  );
}

/**
 * Build a single-event .ics document (RFC 5545 subset).
 * Manual import only — no live sync claim.
 */
export function buildEventIcs(event) {
  const start = parseLocalDateTime(event.startsAt);
  if (!start) throw new Error("Event has an invalid start date.");

  const endRaw = event.endsAt ? parseLocalDateTime(event.endsAt) : null;
  const uid = `${event.id}@career-tracker.local`;
  const summary = event.title || "Career Tracker event";
  const description = [
    event.notes,
    event.type ? `Type: ${eventTypeLabel(event.type)}` : "",
    event.completed ? "Status: Completed" : "Status: Open",
  ]
    .filter(Boolean)
    .join("\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Career Tracker//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${formatUtcStamp()}`,
  ];

  if (event.allDay || /^\d{4}-\d{2}-\d{2}$/.test(String(event.startsAt))) {
    const endExclusive = addDays(endRaw || start, 1);
    lines.push(`DTSTART;VALUE=DATE:${formatLocalDate(start)}`);
    lines.push(`DTEND;VALUE=DATE:${formatLocalDate(endExclusive)}`);
  } else {
    lines.push(`DTSTART:${formatLocalDateTime(start)}`);
    const end = endRaw || new Date(start.getTime() + 60 * 60 * 1000);
    lines.push(`DTEND:${formatLocalDateTime(end)}`);
  }

  lines.push(`SUMMARY:${escapeIcs(summary)}`);
  if (description) lines.push(`DESCRIPTION:${escapeIcs(description)}`);
  if (event.location) lines.push(`LOCATION:${escapeIcs(event.location)}`);
  if (event.completed) lines.push("STATUS:COMPLETED");
  lines.push("END:VEVENT", "END:VCALENDAR");

  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

export function downloadEventIcs(event) {
  const ics = buildEventIcs(event);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safe = String(event.title || "event")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  a.href = url;
  a.download = `${safe || "event"}-${toDateKey(parseLocalDateTime(event.startsAt) || new Date())}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
