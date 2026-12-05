import { el, clear } from "../lib/dom.js";
import {
  APPLICATION_STATUSES,
  APPLICATION_TYPES,
  PRIORITIES,
  WORK_MODES,
} from "../domain/statuses.js";
import { createApplication, contactDisplayName } from "../domain/entities.js";

/**
 * Build an accessible application form with company/contact linking.
 * @param {object} [initial]
 * @param {{ companies?: object[], contacts?: object[] }} [options]
 */
export function createApplicationForm(initial = {}, { companies = [], contacts = [] } = {}) {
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
      hint ? el("div", { className: "field__hint", id: hintId, text: hint }) : null,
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

  const initialCompanyMode =
    data.companyId && companies.some((c) => c.id === data.companyId) ? data.companyId : "";

  const companySelect = el(
    "select",
    { className: "select", id: "companyId", attrs: { name: "companyId", "aria-label": "Link to company" } },
    [
      el("option", {
        text: "Create new company…",
        attrs: { value: "", selected: !initialCompanyMode ? "true" : undefined },
      }),
      ...companies
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) =>
          el("option", {
            text: c.name,
            attrs: { value: c.id, selected: c.id === initialCompanyMode ? "true" : undefined },
          }),
        ),
    ],
  );

  const companyName = input("companyNameSnapshot", "text", data.companyNameSnapshot, {
    required: "true",
    maxlength: "120",
    autocomplete: "organization",
  });
  const companyNameField = field("companyNameSnapshot", "Company *", companyName);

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

  const contactChecksHost = el("div", {
    className: "contact-picker",
    attrs: { role: "group", "aria-label": "Linked contacts" },
  });
  const selectedContactIds = new Set(data.contactIds || []);

  function paintContactPicker() {
    clear(contactChecksHost);
    const companyId = companySelect.value || null;
    const available = contacts.filter((c) => {
      if (!companyId) return !c.companyId || selectedContactIds.has(c.id);
      return c.companyId === companyId || selectedContactIds.has(c.id);
    });
    if (!available.length) {
      contactChecksHost.append(
        el("p", {
          className: "field__hint",
          text: companyId
            ? "No contacts for this company yet. Add them under Contacts."
            : "Select or create a company to link contacts, or keep free-text contact fields below.",
        }),
      );
      return;
    }
    available.forEach((contact) => {
      const id = `contact-${contact.id}`;
      const checkbox = el("input", {
        attrs: {
          type: "checkbox",
          id,
          value: contact.id,
          checked: selectedContactIds.has(contact.id) ? "true" : undefined,
        },
      });
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) selectedContactIds.add(contact.id);
        else selectedContactIds.delete(contact.id);
      });
      contactChecksHost.append(
        el("label", { className: "contact-picker__item", attrs: { for: id } }, [
          checkbox,
          el("span", { text: contactDisplayName(contact) }),
          contact.jobTitle
            ? el("span", { className: "u-text-muted u-text-xs", text: ` · ${contact.jobTitle}` })
            : null,
        ]),
      );
    });
  }

  function syncCompanyMode() {
    const linked = Boolean(companySelect.value);
    companyNameField.hidden = linked;
    if (linked) {
      const company = companies.find((c) => c.id === companySelect.value);
      if (company) {
        companyName.value = company.name;
        if (!country.value && company.country) country.value = company.country;
        if (!location.value && company.city) location.value = company.city;
      }
    }
    paintContactPicker();
  }

  companySelect.addEventListener("change", syncCompanyMode);

  const root = el(
    "form",
    {
      className: "app-form",
      attrs: { novalidate: "true" },
      events: { submit: (event) => event.preventDefault() },
    },
    [
      errorBox,
      el("div", { className: "form-grid" }, [
        field("title", "Position *", title),
        field(
          "companyId",
          "Link to company",
          companySelect,
          "Choose an existing company or create a new one from the name field.",
        ),
        companyNameField,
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
      el("div", { className: "field" }, [
        el("div", { className: "field__label", text: "Linked contacts" }),
        contactChecksHost,
      ]),
      field("notes", "Notes", notes),
    ],
  );

  syncCompanyMode();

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
    const companyId = companySelect.value || null;
    const linked = companies.find((c) => c.id === companyId);
    const name = linked ? linked.name : companyName.value;
    const contactIds = [...selectedContactIds];
    const primaryContact = contacts.find((c) => contactIds.includes(c.id));

    return {
      title: title.value,
      companyId,
      companyNameSnapshot: name,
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
      contactIds,
      contactNameSnapshot: contactName.value || (primaryContact ? contactDisplayName(primaryContact) : ""),
      contactEmail: contactEmail.value || primaryContact?.email || "",
      notes: notes.value,
      _createCompany: !companyId,
    };
  }

  return { root, getValues, setErrors, clearErrors, companySelect };
}
