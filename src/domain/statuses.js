export const APPLICATION_STATUSES = [
  { id: "wishlist", label: "Wishlist" },
  { id: "applied", label: "Applied" },
  { id: "in_review", label: "In Review" },
  { id: "interview", label: "Interview" },
  { id: "offer", label: "Offer" },
  { id: "rejected", label: "Rejected" },
  { id: "withdrawn", label: "Withdrawn" },
];

export function statusLabel(id) {
  return APPLICATION_STATUSES.find((s) => s.id === id)?.label ?? id;
}
