export const COMPANY_SIZES = [
  { id: "unknown", label: "Unknown" },
  { id: "1-10", label: "1–10" },
  { id: "11-50", label: "11–50" },
  { id: "51-200", label: "51–200" },
  { id: "201-1000", label: "201–1000" },
  { id: "1000+", label: "1000+" },
];

export const COMMUNICATION_METHODS = [
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "other", label: "Other" },
];

export const COMPANY_SIZE_IDS = new Set(COMPANY_SIZES.map((s) => s.id));
export const COMMUNICATION_METHOD_IDS = new Set(COMMUNICATION_METHODS.map((s) => s.id));

export function companySizeLabel(id) {
  return COMPANY_SIZES.find((s) => s.id === id)?.label ?? id;
}

export function communicationMethodLabel(id) {
  return COMMUNICATION_METHODS.find((s) => s.id === id)?.label ?? id;
}

export function normalizeCompanyName(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}
