import { el, clear } from "../lib/dom.js";
import {
  APPLICATION_STATUSES,
  APPLICATION_TYPES,
  PRIORITIES,
  WORK_MODES,
} from "../domain/statuses.js";
import { createApplication } from "../domain/entities.js";

/**
 * Build an accessible application form.
 * @param {object} [initial]
 * @returns {{ root: HTMLElement, getValues: () => object, setErrors: (errors: Array<{path:string,message:string}>) => void, clearErrors: () => void }}
 */
export function createApplicationForm(initial = {}) {
  const data = createApplication(initial, { existing: initial.id ? initial : undefined });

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

    const error = el("div", {
      className: "field__error",
      id: errorId,
      attrs: { hidden: "true" },
    });

    fields[id] = { control, error };

    return el("div", { className: "field", dataset: { field: id } }, [
      el("label", { className: "field__label", attrs: { for: id }, text: labelText }),
      control,
      hint
        ? el("div", { className: "field__hint", id: hintId, text: hint })
        : null,
      error,
    ]);
  }

  function input(id, type, value, attrs = {}) {
    return el("input", {
      className: "input",
      id,
      attrs: { type, name: id, value: value ?? "", ...attrs },
    });
  }

  function select(id, options, value) {
    return el(
      "select",
      { className: "select", id, attrs: { name: id } },
      options.map((opt) =>
        el("option", {
          text: opt.label,
          attrs: {
            value: opt.id,
            selected: opt.id === value ? "true" : undefined,
          },
        }),
      ),
    );
  }

  const title = input("title", "text", data.title, {
    required: "true",
    maxlength: "160",
    autocomplete: "organization-title",
  });
  const company = input("companyNameSnapshot", "text", data.companyNameSnapshot, {
    required: "true",
    maxlength: "120",
    autocomplete: "organization",
  });
  const status = select("status", APPLICATION_STATUSES, data.status);
  const type = select("type", APPLICATION_TYPES, data.type);
  const priority = select("priority", PRIORITIES, data.priority);
  const workMode = select("workMode", WORK_MODES, data.workMode || "unknown");
  const country = input("country", "text", data.country, { maxlength: "80" });
  const location = input("location", "text", data.location, { maxlength: "120" });
  const appliedAt = input("appliedAt", "date", data.appliedAt || "");
  const followUpAt = input("followUpAt", "date", data.followUpAt || "");
  const deadlineAt = input("deadlineAt", "date", data.deadlineAt || "");
  const sourceUrl = input("sourceUrl", "url", data.sourceUrl, {
    placeholder: "https://",
    maxlength: "500",
  });
  const contactName = input("contactNameSnapshot", "text", data.contactNameSnapshot, {
    maxlength: "120",
  });
  const contactEmail = input("contactEmail", "email", data.contactEmail, {
    maxlength: "254",
    autocomplete: "email",
  });
  const notes = el("textarea", {
    className: "textarea",
    id: "notes",
    attrs: { name: "notes", maxlength: "5000", rows: "4" },
    text: data.notes || "",
  });

  const root = el("form", {
    className: "app-form",
    attrs: { novalidate: "true" },
    events: {
      submit: (event) => event.preventDefault(),
    },
  }, [
    errorBox,
    el("div", { className: "form-grid" }, [
      field("title", "Position *", title),
      field("companyNameSnapshot", "Company *", company),
      field("status", "Status *", status),
      field("type", "Employment type *", type),
      field("priority", "Priority *", priority),
      field("workMode", "Work mode", workMode),
      field("country", "Country", country),
      field("location", "Location / city", location),
      field("appliedAt", "Application date", appliedAt),
      field("followUpAt", "Follow-up date", followUpAt),
      field("deadlineAt", "Deadline", deadlineAt),
      field("sourceUrl", "Job listing URL", sourceUrl, "Must use http:// or https://"),
      field("contactNameSnapshot", "Contact person", contactName),
      field("contactEmail", "Contact email", contactEmail),
    ]),
    field("notes", "Notes", notes),
  ]);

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
      const fieldRef = fields[err.path];
      if (fieldRef) {
        fieldRef.control.setAttribute("aria-invalid", "true");
        fieldRef.error.hidden = false;
        fieldRef.error.textContent = err.message;
      }
    });
    errorBox.append(
      el("p", {
        className: "form-errors__title",
        text: "Please fix the following:",
      }),
      summary,
    );
    errorBox.hidden = false;

    const firstPath = errors[0]?.path;
    if (firstPath && fields[firstPath]) fields[firstPath].control.focus();
  }

  function getValues() {
    return {
      title: title.value,
      companyNameSnapshot: company.value,
      status: status.value,
      type: type.value,
      priority: priority.value,
      workMode: workMode.value,
      country: country.value,
      location: location.value,
      appliedAt: appliedAt.value || null,
      followUpAt: followUpAt.value || null,
      deadlineAt: deadlineAt.value || null,
      sourceUrl: sourceUrl.value,
      contactNameSnapshot: contactName.value,
      contactEmail: contactEmail.value,
      notes: notes.value,
      companyId: data.companyId ?? null,
      contactIds: data.contactIds || [],
    };
  }

  return { root, getValues, setErrors, clearErrors };
}
