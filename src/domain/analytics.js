/**
 * Shared analytics calculations for Dashboard + Analytics views.
 *
 * Metric rules (see docs/DATA_MODEL.md § Analytics):
 * - Wishlist is excluded from "submitted".
 * - Response / interview / offer counts use milestones when present, else current status.
 * - Average response time uses only records with both submittedAt and responseAt.
 * - Rates return null (not 0) when the denominator is 0 — UI shows "—".
 * - An application is counted at most once per metric bucket.
 */

import { companyDisplayName } from "./entities.js";
import {
  hasBeenSubmitted,
  hasReceivedResponse,
  hasReachedInterview,
  hasReceivedOffer,
  hasBeenRejected,
  PENDING_STATUSES,
  SUBMITTED_STATUSES,
} from "./milestones.js";
import { parseDateKey, toDateKey, addDays, startOfDay } from "../lib/dates.js";
import { statusLabel } from "./statuses.js";
import { isFollowUpOverdue } from "./selectors.js";
import { isEventOverdue } from "./eventSelectors.js";

export const RANGE_PRESETS = [
  { id: "all", label: "All time" },
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
  { id: "custom", label: "Custom range" },
];

function safeRate(numerator, denominator) {
  if (!denominator) return null;
  return numerator / denominator;
}

function formatPercent(rate) {
  if (rate == null || Number.isNaN(rate)) return "—";
  return `${Math.round(rate * 1000) / 10}%`;
}

function daysBetween(a, b) {
  const da = parseDateKey(a) || (a ? new Date(a) : null);
  const db = parseDateKey(b) || (b ? new Date(b) : null);
  if (!da || !db || Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return null;
  const ms = startOfDay(db) - startOfDay(da);
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

export function getApplicationActivityDate(app) {
  return app.appliedAt || (app.createdAt ? String(app.createdAt).slice(0, 10) : null);
}

export function filterApplicationsForAnalytics(
  applications,
  {
    range = "all",
    customFrom = null,
    customTo = null,
    country = "",
    company = "",
    industry = "",
    workMode = "",
    type = "",
    companiesById = {},
  } = {},
  now = new Date(),
) {
  let from = null;
  let to = startOfDay(now);

  if (range === "7") from = addDays(to, -6);
  else if (range === "30") from = addDays(to, -29);
  else if (range === "90") from = addDays(to, -89);
  else if (range === "custom") {
    from = customFrom ? parseDateKey(customFrom) : null;
    to = customTo ? parseDateKey(customTo) : to;
  }

  const countryQ = String(country || "").trim().toLowerCase();
  const companyQ = String(company || "").trim().toLowerCase();
  const industryQ = String(industry || "").trim().toLowerCase();
  const workModeQ = workMode || "";
  const typeQ = type || "";

  return applications.filter((app) => {
    if (from || range === "custom") {
      const activity = getApplicationActivityDate(app);
      const day = activity ? parseDateKey(activity) : null;
      if (!day) return false;
      if (from && day < from) return false;
      if (to && day > to) return false;
    }
    if (countryQ && !String(app.country || "").toLowerCase().includes(countryQ)) return false;
    if (companyQ && !companyDisplayName(app, companiesById).toLowerCase().includes(companyQ)) {
      return false;
    }
    if (industryQ) {
      const ind = app.companyId && companiesById[app.companyId]
        ? companiesById[app.companyId].industry || ""
        : "";
      if (!String(ind).toLowerCase().includes(industryQ)) return false;
    }
    if (workModeQ && app.workMode !== workModeQ) return false;
    if (typeQ && app.type !== typeQ) return false;
    return true;
  });
}

/**
 * Core KPI bundle used by Analytics and Dashboard.
 */
export function computeAnalyticsMetrics(applications, { events = [] } = {}) {
  const total = applications.length;
  const submittedApps = applications.filter(hasBeenSubmitted);
  const submitted = submittedApps.length;
  const responses = applications.filter(hasReceivedResponse).length;
  const interviews = applications.filter(hasReachedInterview).length;
  const offers = applications.filter(hasReceivedOffer).length;
  const rejections = applications.filter(hasBeenRejected).length;
  const pending = applications.filter((app) => PENDING_STATUSES.has(app.status)).length;
  const wishlist = applications.filter((app) => app.status === "wishlist").length;

  const responseTimes = [];
  for (const app of applications) {
    const submittedAt = app.milestones?.submittedAt || app.appliedAt;
    const responseAt = app.milestones?.responseAt;
    if (!submittedAt || !responseAt) continue;
    const days = daysBetween(submittedAt, responseAt);
    if (days == null || days < 0) continue;
    responseTimes.push(days);
  }
  const averageResponseDays = responseTimes.length
    ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
    : null;

  const followUpEvents = events.filter((e) => e.type === "follow_up");
  const completedFollowUps = followUpEvents.filter((e) => e.completed).length;
  const overdueFollowUps = followUpEvents.filter((e) => isEventOverdue(e)).length;
  const overdueAppFollowUps = applications.filter(
    (app) => app.followUpAt && isFollowUpOverdue(app.followUpAt),
  ).length;

  return {
    total,
    submitted,
    wishlist,
    responses,
    interviews,
    offers,
    rejections,
    pending,
    responseRate: safeRate(responses, submitted),
    interviewRate: safeRate(interviews, submitted),
    offerRate: safeRate(offers, submitted),
    rejectionRate: safeRate(rejections, submitted),
    averageResponseDays,
    responseTimeSampleSize: responseTimes.length,
    completedFollowUps,
    overdueFollowUps: Math.max(overdueFollowUps, overdueAppFollowUps),
  };
}

export function formatMetricValue(key, metrics) {
  const rateKeys = new Set(["responseRate", "interviewRate", "offerRate", "rejectionRate"]);
  if (rateKeys.has(key)) return formatPercent(metrics[key]);
  if (key === "averageResponseDays") {
    if (metrics.averageResponseDays == null) return "—";
    const n = Math.round(metrics.averageResponseDays * 10) / 10;
    return `${n} day${n === 1 ? "" : "s"}`;
  }
  return String(metrics[key] ?? 0);
}

export { formatPercent };

export function buildStatusDistribution(applications) {
  const order = ["wishlist", "applied", "in_review", "interview", "offer", "rejected", "withdrawn"];
  const counts = Object.fromEntries(order.map((s) => [s, 0]));
  applications.forEach((app) => {
    if (counts[app.status] != null) counts[app.status] += 1;
  });
  return {
    labels: order.map(statusLabel),
    values: order.map((s) => counts[s]),
    rows: order.map((s) => ({ label: statusLabel(s), value: counts[s] })),
  };
}

export function buildConversionFunnel(applications) {
  const total = applications.length;
  const submitted = applications.filter(hasBeenSubmitted).length;
  const responses = applications.filter(hasReceivedResponse).length;
  const interviews = applications.filter(hasReachedInterview).length;
  const offers = applications.filter(hasReceivedOffer).length;
  const labels = ["Total", "Submitted", "Responses", "Interviews", "Offers"];
  const values = [total, submitted, responses, interviews, offers];
  return {
    labels,
    values,
    rows: labels.map((label, i) => ({ label, value: values[i] })),
  };
}

export function buildActivitySeries(applications, { weeks = 12, now = new Date() } = {}) {
  const end = startOfDay(now);
  // Align to week starting Monday
  const day = (end.getDay() + 6) % 7;
  const endWeek = addDays(end, -day);
  const buckets = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = addDays(endWeek, -7 * i);
    buckets.push({ start, end: addDays(start, 6), created: 0, applied: 0 });
  }

  applications.forEach((app) => {
    const createdKey = app.createdAt ? String(app.createdAt).slice(0, 10) : null;
    const appliedKey = app.appliedAt || null;
    buckets.forEach((bucket) => {
      if (createdKey) {
        const d = parseDateKey(createdKey);
        if (d && d >= bucket.start && d <= bucket.end) bucket.created += 1;
      }
      if (appliedKey) {
        const d = parseDateKey(appliedKey);
        if (d && d >= bucket.start && d <= bucket.end) bucket.applied += 1;
      }
    });
  });

  return {
    labels: buckets.map(
      (b) =>
        `${b.start.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
    ),
    created: buckets.map((b) => b.created),
    applied: buckets.map((b) => b.applied),
    rows: buckets.map((b, i) => ({
      label: buckets[i] && `${toDateKey(b.start)} → ${toDateKey(b.end)}`,
      created: b.created,
      applied: b.applied,
    })),
  };
}

export function buildMonthlyTrends(applications, { months = 6, now = new Date() } = {}) {
  const buckets = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
      count: 0,
    });
  }
  applications.forEach((app) => {
    const key = getApplicationActivityDate(app);
    if (!key) return;
    const monthKey = key.slice(0, 7);
    const bucket = buckets.find((b) => b.key === monthKey);
    if (bucket) bucket.count += 1;
  });
  return {
    labels: buckets.map((b) => b.label),
    values: buckets.map((b) => b.count),
    rows: buckets.map((b) => ({ label: b.label, value: b.count })),
  };
}

function groupCount(applications, getKey) {
  const map = new Map();
  applications.forEach((app) => {
    const key = getKey(app) || "Unknown";
    map.set(key, (map.get(key) || 0) + 1);
  });
  const rows = [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  return {
    labels: rows.map((r) => r.label),
    values: rows.map((r) => r.value),
    rows,
  };
}

export function buildByCountry(applications) {
  return groupCount(applications, (app) => app.country?.trim() || "Unknown");
}

export function buildByWorkMode(applications) {
  return groupCount(applications, (app) => app.workMode || "unknown");
}

export function buildByType(applications) {
  return groupCount(applications, (app) => app.type || "other");
}

export function buildByIndustry(applications, companiesById = {}) {
  return groupCount(applications, (app) => {
    if (app.companyId && companiesById[app.companyId]?.industry) {
      return companiesById[app.companyId].industry;
    }
    return "Unknown";
  });
}

export function buildResponseRateByCountry(applications) {
  const map = new Map();
  applications.forEach((app) => {
    const country = app.country?.trim() || "Unknown";
    if (!map.has(country)) map.set(country, { submitted: 0, responses: 0 });
    const row = map.get(country);
    if (hasBeenSubmitted(app)) row.submitted += 1;
    if (hasReceivedResponse(app)) row.responses += 1;
  });
  const rows = [...map.entries()]
    .map(([label, { submitted, responses }]) => ({
      label,
      submitted,
      responses,
      rate: safeRate(responses, submitted),
    }))
    .filter((r) => r.submitted > 0)
    .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || a.label.localeCompare(b.label));
  return {
    labels: rows.map((r) => r.label),
    values: rows.map((r) => (r.rate == null ? 0 : Math.round(r.rate * 1000) / 10)),
    rows: rows.map((r) => ({
      label: r.label,
      value: formatPercent(r.rate),
      submitted: r.submitted,
      responses: r.responses,
    })),
  };
}

/** Dashboard-facing summary aligned with Analytics definitions. */
export function summarizeForDashboard(applications, events = []) {
  const metrics = computeAnalyticsMetrics(applications, { events });
  return {
    ...metrics,
    // Back-compat aliases used by older dashboard copy/tests
    interviews: applications.filter((a) => a.status === "interview").length,
    offers: applications.filter((a) => a.status === "offer").length,
    rejections: applications.filter((a) => a.status === "rejected").length,
    underReview: applications.filter((a) => a.status === "in_review").length,
  };
}
