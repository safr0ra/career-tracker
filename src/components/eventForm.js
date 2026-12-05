import { el, clear } from "../lib/dom.js";
import { createCalendarEvent, companyDisplayName, contactDisplayName } from "../domain/entities.js";
import { EVENT_TYPES } from "../domain/enums.js";
import { toDateKey, toLocalDateTimeInput, parseLocalDateTime } from "../lib/dates.js";

export function createEventForm(
  initial = {},
  { applications = [], companies = [], contacts = [], defaultDate = null } = {},
) {
  const seed = { ...initial };
  if (!seed.startsAt && defaultDate) {
    seed.startsAt = toDateKey(defaultDate);
    seed.endsAt = seed.startsAt;
    seed.allDay = seed.allDay ?? true;
  }
  const data = createCalendarEvent(seed, { existing: initial.id ? initial : undefined });
  const companiesById = Object.fromEntries(companies.map((c) => [c.id, c]));

  const errorBox = el("div", {
    className: "form-errors",
    attrs: { role: "alert", "aria-live": "assertive", hidden: "true" },
  });
  const fields = {};

  function field(id, labelText, control, hint) {
    const errorId = `${id}-error`;
    const hintId = hint ? `${id}-hint` : null;
    const describedBy = [hintId, errorId].filter(Boolean).join(" ");
    if (describedBy) control.setAttribute("aria-describedby", describedBy);
    const error = el("div", { className: "field__error", id: errorId, attrs: { hidden: "true" } });
    fields[id] = { control, error };
    return el("div", { className: "field", dataset: { field: id } }, [
      el("label", { className: "field__label", attrs: { for: id }, text: labelText }),
      control,
      hint ? el("div", { className: "field__hint", id: hintId, text: hint }) : null,
      error,
    ]);
  }

  const title = el("input", {
    className: "input",
    id: "title",
    attrs: {
      type: "text",
      name: "title",
      required: "true",
      maxlength: "160",
      value: data.title,
    },
  });
  const type = el(
    "select",
    { className: "select", id: "type", attrs: { name: "type" } },
    EVENT_TYPES.map((opt) =>
      el("option", {
        text: opt.label,
        attrs: { value: opt.id, selected: opt.id === data.type ? "true" : undefined },
      }),
    ),
  );

  const allDay = el("input", {
    id: "allDay",
    attrs: { type: "checkbox", name: "allDay", checked: data.allDay ? "true" : undefined },
  });

  const startDate = el("input", {
    className: "input",
    id: "startDate",
    attrs: {
      type: "date",
      name: "startDate",
      value: String(data.startsAt || "").slice(0, 10),
      required: "true",
    },
  });
  const startTime = el("input", {
    className: "input",
    id: "startTime",
    attrs: {
      type: "time",
      name: "startTime",
      value: data.allDay ? "" : timePart(data.startsAt),
    },
  });
  const endDate = el("input", {
    className: "input",
    id: "endDate",
    attrs: {
      type: "date",
      name: "endDate",
      value: String(data.endsAt || data.startsAt || "").slice(0, 10),
    },
  });
  const endTime = el("input", {
    className: "input",
    id: "endTime",
    attrs: {
      type: "time",
      name: "endTime",
      value: data.allDay ? "" : timePart(data.endsAt),
    },
  });

  const applicationId = el(
    "select",
    { className: "select", id: "applicationId", attrs: { name: "applicationId" } },
    [
      el("option", { text: "No application", attrs: { value: "" } }),
      ...applications
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((app) =>
          el("option", {
            text: `${app.title} · ${companyDisplayName(app, companiesById)}`,
            attrs: {
              value: app.id,
              selected: app.id === data.applicationId ? "true" : undefined,
            },
          }),
        ),
    ],
  );

  const companyId = el(
    "select",
    { className: "select", id: "companyId", attrs: { name: "companyId" } },
    [
      el("option", { text: "No company", attrs: { value: "" } }),
      ...companies
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) =>
          el("option", {
            text: c.name,
            attrs: { value: c.id, selected: c.id === data.companyId ? "true" : undefined },
          }),
        ),
    ],
  );

  const contactId = el(
    "select",
    { className: "select", id: "contactId", attrs: { name: "contactId" } },
    [
      el("option", { text: "No contact", attrs: { value: "" } }),
      ...contacts
        .slice()
        .sort((a, b) => contactDisplayName(a).localeCompare(contactDisplayName(b)))
        .map((c) =>
          el("option", {
            text: contactDisplayName(c),
            attrs: { value: c.id, selected: c.id === data.contactId ? "true" : undefined },
          }),
        ),
    ],
  );

  const location = el("input", {
    className: "input",
    id: "location",
    attrs: {
      type: "text",
      name: "location",
      maxlength: "500",
      value: data.location,
      placeholder: "Office, city, or https://meeting…",
    },
  });
  const notes = el("textarea", {
    className: "textarea",
    id: "notes",
    attrs: { name: "notes", maxlength: "5000", rows: "3" },
    text: data.notes || "",
  });
  const completed = el("input", {
    id: "completed",
    attrs: { type: "checkbox", name: "completed", checked: data.completed ? "true" : undefined },
  });

  const timedFields = el("div", { className: "form-grid" }, [
    field("startTime", "Start time", startTime),
    field("endTime", "End time", endTime),
  ]);

  function syncAllDay() {
    timedFields.hidden = allDay.checked;
    if (allDay.checked) {
      startTime.value = "";
      endTime.value = "";
    }
  }
  allDay.addEventListener("change", syncAllDay);
  syncAllDay();

  applicationId.addEventListener("change", () => {
    const app = applications.find((a) => a.id === applicationId.value);
    if (app?.companyId && !companyId.value) companyId.value = app.companyId;
  });

  const root = el(
    "form",
    {
      className: "app-form",
      attrs: { novalidate: "true" },
      events: { submit: (e) => e.preventDefault() },
    },
    [
      errorBox,
      el("div", { className: "form-grid" }, [
        field("title", "Event title *", title),
        field("type", "Event type *", type),
        field("startDate", "Start date *", startDate),
        field("endDate", "End date", endDate),
      ]),
      el("div", { className: "field" }, [
        el("label", { className: "field__label checkbox-label", attrs: { for: "allDay" } }, [
          allDay,
          el("span", { text: "All-day event" }),
        ]),
      ]),
      timedFields,
      el("div", { className: "form-grid" }, [
        field("applicationId", "Related application", applicationId),
        field("companyId", "Related company", companyId),
        field("contactId", "Related contact", contactId),
        field("location", "Location / meeting URL", location),
      ]),
      field("notes", "Description / notes", notes),
      el("div", { className: "field" }, [
        el("label", { className: "field__label checkbox-label", attrs: { for: "completed" } }, [
          completed,
          el("span", { text: "Mark as completed" }),
        ]),
      ]),
    ],
  );

  function clearErrors() {
    errorBox.hidden = true;
    clear(errorBox);
    Object.values(fields).forEach(({ control, error }) => {
      control.removeAttribute("aria-invalid");
      error.hidden = true;
      clear(error);
    });
  }

  function setErrors(errors = []) {
    clearErrors();
    if (!errors.length) return;
    const summary = el("ul", { className: "form-errors__list" });
    errors.forEach((err) => {
      summary.append(el("li", { text: err.message }));
      const path =
        err.path === "startsAt" ? "startDate" : err.path === "endsAt" ? "endDate" : err.path;
      const ref = fields[path] || fields[err.path];
      if (ref) {
        ref.control.setAttribute("aria-invalid", "true");
        ref.error.hidden = false;
        ref.error.textContent = err.message;
      }
    });
    errorBox.append(el("p", { className: "form-errors__title", text: "Please fix the following:" }), summary);
    errorBox.hidden = false;
  }

  function getValues() {
    const isAllDay = allDay.checked;
    const startsAt = isAllDay
      ? startDate.value || null
      : startDate.value && startTime.value
        ? `${startDate.value}T${startTime.value}`
        : startDate.value
          ? `${startDate.value}T09:00`
          : null;
    const endsAt = isAllDay
      ? endDate.value || startDate.value || null
      : endDate.value
        ? `${endDate.value}T${endTime.value || startTime.value || "10:00"}`
        : startsAt;

    return {
      title: title.value,
      type: type.value,
      startsAt,
      endsAt,
      allDay: isAllDay,
      applicationId: applicationId.value || null,
      companyId: companyId.value || null,
      contactId: contactId.value || null,
      location: location.value,
      notes: notes.value,
      completed: completed.checked,
      sourceKey: data.sourceKey,
      isAuto: data.isAuto,
    };
  }

  return { root, getValues, setErrors, clearErrors };
}

function timePart(value) {
  if (!value || /^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = parseLocalDateTime(value);
  if (!date) return "";
  return toLocalDateTimeInput(date).slice(11);
}
