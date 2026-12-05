import { el, clear } from "../lib/dom.js";
import { createCompany } from "../domain/entities.js";
import { COMPANY_SIZES } from "../domain/enums.js";

export function createCompanyForm(initial = {}) {
  const data = createCompany(initial, { existing: initial.id ? initial : undefined });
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

  const name = el("input", {
    className: "input",
    id: "name",
    attrs: { type: "text", name: "name", required: "true", maxlength: "120", value: data.name },
  });
  const country = el("input", {
    className: "input",
    id: "country",
    attrs: { type: "text", name: "country", maxlength: "80", value: data.country },
  });
  const city = el("input", {
    className: "input",
    id: "city",
    attrs: { type: "text", name: "city", maxlength: "120", value: data.city },
  });
  const website = el("input", {
    className: "input",
    id: "website",
    attrs: { type: "url", name: "website", maxlength: "500", value: data.website, placeholder: "https://" },
  });
  const industry = el("input", {
    className: "input",
    id: "industry",
    attrs: { type: "text", name: "industry", maxlength: "80", value: data.industry },
  });
  const size = el(
    "select",
    { className: "select", id: "size", attrs: { name: "size" } },
    COMPANY_SIZES.map((opt) =>
      el("option", {
        text: opt.label,
        attrs: { value: opt.id, selected: opt.id === data.size ? "true" : undefined },
      }),
    ),
  );
  const linkedin = el("input", {
    className: "input",
    id: "linkedin",
    attrs: { type: "url", name: "linkedin", maxlength: "500", value: data.linkedin, placeholder: "https://" },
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
      field("name", "Company name *", name),
      field("industry", "Industry", industry),
      field("country", "Country", country),
      field("city", "City", city),
      field("size", "Company size", size),
      field("website", "Website", website),
      field("linkedin", "LinkedIn URL", linkedin),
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
      name: name.value,
      country: country.value,
      city: city.value,
      website: website.value,
      industry: industry.value,
      size: size.value,
      linkedin: linkedin.value,
      notes: notes.value,
    };
  }

  return { root, getValues, setErrors, clearErrors };
}
