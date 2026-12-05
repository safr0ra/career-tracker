import { companyDisplayName } from "./entities.js";

/**
 * @typedef {{
 *   search?: string,
 *   status?: string,
 *   priority?: string,
 *   country?: string,
 *   company?: string,
 *   workMode?: string,
 *   sort?: 'appliedAt' | 'company' | 'updatedAt' | 'title',
 *   direction?: 'asc' | 'desc'
 * }} ApplicationQuery
 */

/**
 * @param {import('./entities.js').createApplication extends Function ? any : never[]} applications
 * @param {ApplicationQuery} query
 */
export function filterAndSortApplications(applications, query = {}) {
  const search = String(query.search || "")
    .trim()
    .toLowerCase();
  const status = query.status || "";
  const priority = query.priority || "";
  const country = String(query.country || "")
    .trim()
    .toLowerCase();
  const company = String(query.company || "")
    .trim()
    .toLowerCase();
  const workMode = query.workMode || "";
  const sort = query.sort || "updatedAt";
  const direction = query.direction === "asc" ? 1 : -1;

  let list = applications.filter((app) => {
    if (status && app.status !== status) return false;
    if (priority && app.priority !== priority) return false;
    if (workMode && app.workMode !== workMode) return false;
    if (country && !String(app.country || "").toLowerCase().includes(country)) return false;
    if (company && !companyDisplayName(app).toLowerCase().includes(company)) return false;
    if (search) {
      const haystack = [
        app.title,
        companyDisplayName(app),
        app.location,
        app.country,
        app.notes,
        app.contactNameSnapshot,
        ...(app.tags || []),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  list = [...list].sort((a, b) => {
    let av;
    let bv;
    if (sort === "company") {
      av = companyDisplayName(a).toLowerCase();
      bv = companyDisplayName(b).toLowerCase();
    } else if (sort === "appliedAt") {
      av = a.appliedAt || "";
      bv = b.appliedAt || "";
    } else if (sort === "title") {
      av = (a.title || "").toLowerCase();
      bv = (b.title || "").toLowerCase();
    } else {
      av = a.updatedAt || "";
      bv = b.updatedAt || "";
    }
    if (av < bv) return -1 * direction;
    if (av > bv) return 1 * direction;
    return 0;
  });

  return list;
}

export function summarizeApplications(applications) {
  const counts = {
    total: applications.length,
    wishlist: 0,
    applied: 0,
    in_review: 0,
    interview: 0,
    offer: 0,
    rejected: 0,
    withdrawn: 0,
  };

  for (const app of applications) {
    if (counts[app.status] != null) counts[app.status] += 1;
  }

  const submitted = counts.applied + counts.in_review + counts.interview + counts.offer + counts.rejected + counts.withdrawn;
  const underReview = counts.in_review;
  const upcomingFollowUps = getUpcomingFollowUps(applications, 14).length;

  return {
    ...counts,
    submitted,
    underReview,
    interviews: counts.interview,
    offers: counts.offer,
    rejections: counts.rejected,
    upcomingFollowUps,
  };
}

/**
 * Follow-ups due today through the next `withinDays` days (inclusive), sorted ascending.
 */
export function getUpcomingFollowUps(applications, withinDays = 14) {
  const today = startOfDay(new Date());
  const end = new Date(today);
  end.setDate(end.getDate() + withinDays);

  return applications
    .filter((app) => app.followUpAt)
    .map((app) => ({ app, date: parseDateOnly(app.followUpAt) }))
    .filter(({ date }) => date && date >= today && date <= end)
    .sort((a, b) => a.date - b.date)
    .map(({ app }) => app);
}

export function getRecentApplications(applications, limit = 5) {
  return [...applications]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, limit);
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseDateOnly(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDisplayDate(value) {
  if (!value) return "—";
  const date = parseDateOnly(value) || new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/** True when followUpAt is a valid date strictly before today. */
export function isFollowUpOverdue(followUpAt, now = new Date()) {
  const date = parseDateOnly(followUpAt);
  if (!date) return false;
  return date < startOfDay(now);
}

export function groupApplicationsByStatus(applications) {
  const groups = Object.fromEntries(
    ["wishlist", "applied", "in_review", "interview", "offer", "rejected", "withdrawn"].map(
      (id) => [id, []],
    ),
  );
  for (const app of applications) {
    if (groups[app.status]) groups[app.status].push(app);
    else groups.wishlist.push(app);
  }
  return groups;
}
