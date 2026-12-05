import { el, clear } from "../lib/dom.js";
import { createContact } from "../domain/entities.js";
import { COMMUNICATION_METHODS } from "../domain/enums.js";

export function createContactForm(initial = {}, { companies = [] } = {}) {
  const data = createContact(initial, { existing: initial.id ? initial : undefined });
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

  const firstName = el("input", {
    className: "input",
    id: "firstName",
    attrs: { type: "text", name: "firstName", maxlength: "80", value: data.firstName },
  });
  const lastName = el("input", {
    className: "input",
    id: "lastName",
    attrs: { type: "text", name: "lastName", maxlength: "80", value: data.lastName },
  });
  const companyId = el(
    "select",
    { className: "select", id: "companyId", attrs: { name: "companyId" } },
    [
      el("option", { text: "No company", attrs: { value: "" } }),
      ...companies.map((c) =>
        el("option", {
          text: c.name,
          attrs: { value: c.id, selected: c.id === data.companyId ? "true" : undefined },
        }),
      ),
    ],
  );
  const jobTitle = el("input", {
    className: "input",
    id: "jobTitle",
    attrs: { type: "text", name: "jobTitle", maxlength: "120", value: data.jobTitle },
  });
  const email = el("input", {
    className: "input",
    id: "email",
    attrs: { type: "email", name: "email", maxlength: "254", value: data.email },
  });
  const phone = el("input", {
    className: "input",
    id: "phone",
    attrs: { type: "tel", name: "phone", maxlength: "40", value: data.phone },
  });
  const linkedin = el("input", {
    className: "input",
    id: "linkedin",
    attrs: { type: "url", name: "linkedin", maxlength: "500", value: data.linkedin, placeholder: "https://" },
  });
  const preferredMethod = el(
    "select",
    { className: "select", id: "preferredMethod", attrs: { name: "preferredMethod" } },
    COMMUNICATION_METHODS.map((opt) =>
      el("option", {
        text: opt.label,
        attrs: { value: opt.id, selected: opt.id === data.preferredMethod ? "true" : undefined },
      }),
    ),
  );
  const lastContactAt = el("input", {
    className: "input",
    id: "lastContactAt",
    attrs: { type: "date", name: "lastContactAt", value: data.lastContactAt || "" },
  });
  const nextFollowUpAt = el("input", {
    className: "input",
    id: "nextFollowUpAt",
    attrs: { type: "date", name: "nextFollowUpAt", value: data.nextFollowUpAt || "" },
  });
  const notes = el("textarea", {
    className: "textarea",
    id: "notes",
    attrs: { name: "notes", maxlength: "5000", rows: "4" },
    text: data.notes || "",
  });

  const root = el("form", { className: "app-form", attrs: { novalidate: "true" }, events: { submit: (e) => e.preventDefault() } }, [
    errorBox,
    el("div", { className: "form-grid" }, [
      field("firstName", "First name *", firstName),
      field("lastName", "Last name", lastName),
      field("companyId", "Company", companyId),
      field("jobTitle", "Job title", jobTitle),
      field("email", "Email", email),
      field("phone", "Phone", phone),
      field("linkedin", "LinkedIn URL", linkedin),
      field("preferredMethod", "Preferred communication", preferredMethod),
      field("lastContactAt", "Last contact date", lastContactAt),
      field("nextFollowUpAt", "Next follow-up date", nextFollowUpAt),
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
      const ref = fields[err.path];
      if (ref) {
        ref.control.setAttribute("aria-invalid", "true");
        ref.error.hidden = false;
        ref.error.textContent = err.message;
      }
    });
    errorBox.append(el("p", { className: "form-errors__title", text: "Please fix the following:" }), summary);
    errorBox.hidden = false;
    const first = errors[0]?.path;
    if (first && fields[first]) fields[first].control.focus();
  }

  function getValues() {
    return {
      firstName: firstName.value,
      lastName: lastName.value,
      companyId: companyId.value || null,
      jobTitle: jobTitle.value,
      email: email.value,
      phone: phone.value,
      linkedin: linkedin.value,
      preferredMethod: preferredMethod.value,
      lastContactAt: lastContactAt.value || null,
      nextFollowUpAt: nextFollowUpAt.value || null,
      notes: notes.value,
      communicationHistory: data.communicationHistory || [],
    };
  }

  return { root, getValues, setErrors, clearErrors };
}
