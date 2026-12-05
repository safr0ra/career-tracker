export const APPLICATION_STATUSES = [
  { id: "wishlist", label: "Wishlist" },
  { id: "applied", label: "Applied" },
  { id: "in_review", label: "In Review" },
  { id: "interview", label: "Interview" },
  { id: "offer", label: "Offer" },
  { id: "rejected", label: "Rejected" },
  { id: "withdrawn", label: "Withdrawn" },
];

export const APPLICATION_TYPES = [
  { id: "job", label: "Job" },
  { id: "internship", label: "Internship" },
  { id: "freelance", label: "Freelance" },
  { id: "other", label: "Other" },
];

export const PRIORITIES = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
];

export const WORK_MODES = [
  { id: "onsite", label: "On-site" },
  { id: "hybrid", label: "Hybrid" },
  { id: "remote", label: "Remote" },
  { id: "unknown", label: "Unknown" },
];

export function statusLabel(id) {
  return APPLICATION_STATUSES.find((s) => s.id === id)?.label ?? id;
}

export function priorityLabel(id) {
  return PRIORITIES.find((s) => s.id === id)?.label ?? id;
}

export function workModeLabel(id) {
  return WORK_MODES.find((s) => s.id === id)?.label ?? id;
}

export function typeLabel(id) {
  return APPLICATION_TYPES.find((s) => s.id === id)?.label ?? id;
}

export const STATUS_IDS = new Set(APPLICATION_STATUSES.map((s) => s.id));
export const TYPE_IDS = new Set(APPLICATION_TYPES.map((s) => s.id));
export const PRIORITY_IDS = new Set(PRIORITIES.map((s) => s.id));
export const WORK_MODE_IDS = new Set(WORK_MODES.map((s) => s.id));
