/**
 * Status history & milestone helpers.
 *
 * Rules:
 * - Never invent dates that did not happen.
 * - On forward transitions, stamp the milestone with "now" (or appliedAt when submitting).
 * - Migration may copy appliedAt → submittedAt only when appliedAt already exists.
 */

export const SUBMITTED_STATUSES = new Set([
  "applied",
  "in_review",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
]);

export const RESPONSE_STATUSES = new Set(["in_review", "interview", "offer", "rejected"]);
export const INTERVIEW_STATUSES = new Set(["interview", "offer"]);
export const PENDING_STATUSES = new Set(["applied", "in_review", "interview"]);
export const TERMINAL_STATUSES = new Set(["offer", "rejected", "withdrawn"]);

export function emptyMilestones() {
  return {
    submittedAt: null,
    responseAt: null,
    interviewAt: null,
    offerAt: null,
    rejectedAt: null,
  };
}

export function normalizeMilestones(raw = {}) {
  const base = emptyMilestones();
  return {
    submittedAt: raw.submittedAt || null,
    responseAt: raw.responseAt || null,
    interviewAt: raw.interviewAt || null,
    offerAt: raw.offerAt || null,
    rejectedAt: raw.rejectedAt || null,
    ...Object.fromEntries(
      Object.keys(base).map((key) => [key, raw[key] ? String(raw[key]) : null]),
    ),
  };
}

export function normalizeStatusHistory(list = []) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((entry) => entry && entry.status)
    .map((entry) => ({
      status: entry.status,
      at: entry.at || null,
      note: entry.note ? String(entry.note) : undefined,
    }))
    .filter((entry) => entry.at);
}

/**
 * Apply a status change onto milestones + history without fabricating past dates.
 */
export function applyStatusTransition(app, nextStatus, { at = new Date().toISOString() } = {}) {
  const prev = app.status;
  const milestones = normalizeMilestones(app.milestones);
  const history = normalizeStatusHistory(app.statusHistory);
  const stamp = String(at);

  if (nextStatus !== prev) {
    history.push({ status: nextStatus, at: stamp });
  }

  if (nextStatus === "applied" || (SUBMITTED_STATUSES.has(nextStatus) && !milestones.submittedAt)) {
    if (!milestones.submittedAt) {
      milestones.submittedAt = app.appliedAt || (nextStatus === "applied" ? stamp.slice(0, 10) : null);
      // Only stamp submittedAt with "now" when explicitly moving into a submitted status.
      if (!milestones.submittedAt && SUBMITTED_STATUSES.has(nextStatus) && nextStatus !== prev) {
        milestones.submittedAt = stamp.slice(0, 10);
      }
    }
  }

  if (nextStatus === "in_review" && !milestones.responseAt && nextStatus !== prev) {
    milestones.responseAt = stamp.slice(0, 10);
  }
  if (nextStatus === "interview" && nextStatus !== prev) {
    if (!milestones.interviewAt) milestones.interviewAt = stamp.slice(0, 10);
    if (!milestones.responseAt) milestones.responseAt = stamp.slice(0, 10);
  }
  if (nextStatus === "offer" && nextStatus !== prev) {
    if (!milestones.offerAt) milestones.offerAt = stamp.slice(0, 10);
  }
  if (nextStatus === "rejected" && nextStatus !== prev) {
    if (!milestones.rejectedAt) milestones.rejectedAt = stamp.slice(0, 10);
    if (!milestones.responseAt) milestones.responseAt = stamp.slice(0, 10);
  }

  return { milestones, statusHistory: history };
}

/**
 * Backfill from existing fields only — never invent response/interview/offer dates.
 */
export function migrateApplicationAnalyticsFields(app) {
  const milestones = normalizeMilestones(app.milestones);
  let history = normalizeStatusHistory(app.statusHistory);

  if (!history.length) {
    const at = app.appliedAt || (app.createdAt ? String(app.createdAt).slice(0, 10) : null);
    if (at && app.status) {
      history = [{ status: app.status, at }];
    }
  }

  if (!milestones.submittedAt && app.appliedAt && app.status !== "wishlist") {
    milestones.submittedAt = String(app.appliedAt).slice(0, 10);
  }

  return { milestones, statusHistory: history };
}

export function hasBeenSubmitted(app) {
  if (app?.milestones?.submittedAt) return true;
  if (app?.appliedAt && app.status !== "wishlist") return true;
  return SUBMITTED_STATUSES.has(app?.status);
}

export function hasReceivedResponse(app) {
  if (app?.milestones?.responseAt) return true;
  return RESPONSE_STATUSES.has(app?.status);
}

export function hasReachedInterview(app) {
  if (app?.milestones?.interviewAt) return true;
  return INTERVIEW_STATUSES.has(app?.status);
}

export function hasReceivedOffer(app) {
  if (app?.milestones?.offerAt) return true;
  return app?.status === "offer";
}

export function hasBeenRejected(app) {
  if (app?.milestones?.rejectedAt) return true;
  return app?.status === "rejected";
}
