import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { showToast } from "../../components/toast.js";
import { openModal } from "../../components/modal.js";
import { createContactForm } from "../../components/contactForm.js";
import { createContactsRepo } from "../../data/repositories/contactsRepo.js";
import { createCompaniesRepo } from "../../data/repositories/companiesRepo.js";
import { createApplicationsRepo } from "../../data/repositories/applicationsRepo.js";
import { StorageError } from "../../data/storage/adapter.js";
import {
  communicationMethodLabel,
  COMMUNICATION_METHODS,
} from "../../domain/enums.js";
import { contactDisplayName } from "../../domain/entities.js";
import { formatDisplayDate, isFollowUpOverdue } from "../../domain/selectors.js";
import { statusLabel } from "../../domain/statuses.js";
import { openQuickFollowUp } from "../calendar/index.js";
import { toDateKey } from "../../lib/dates.js";
import { safeExternalHref } from "../../lib/safeUrl.js";

function handleError(err) {
  if (err instanceof StorageError) {
    showToast(err.message, { type: "error", duration: 6000 });
    return;
  }
  showToast(err.message || "Something went wrong.", { type: "error" });
}

export async function openContactEditor({ adapter, contact = null, onSaved, navigate, defaultCompanyId }) {
  const contactsRepo = createContactsRepo(adapter);
  const companies = await createCompaniesRepo(adapter).list();
  const isEdit = Boolean(contact?.id);
  const form = createContactForm(
    contact || { companyId: defaultCompanyId || null },
    { companies },
  );

  openModal({
    title: isEdit ? "Edit contact" : "Add contact",
    body: form.root,
    size: "lg",
    confirmLabel: isEdit ? "Save changes" : "Create contact",
    onConfirm: async () => {
      form.clearErrors();
      try {
        const values = form.getValues();
        const saved = isEdit
          ? await contactsRepo.update(contact.id, values)
          : await contactsRepo.create(values);
        showToast(isEdit ? "Contact updated." : "Contact created.", { type: "success" });
        onSaved?.(saved);
        if (!isEdit && navigate) navigate(`/contacts/${saved.id}`);
        return true;
      } catch (err) {
        if (err.name === "ValidationError") {
          form.setErrors(err.errors || []);
          return false;
        }
        handleError(err);
        return false;
      }
    },
  });
}

function confirmDeleteContact({ adapter, contact, onDeleted }) {
  openModal({
    title: "Delete contact",
    body: `Delete “${contactDisplayName(contact)}”? Linked applications will be unlinked, not deleted.`,
    confirmLabel: "Delete",
    danger: true,
    onConfirm: async () => {
      try {
        await createContactsRepo(adapter).remove(contact.id, {
          applicationsRepo: createApplicationsRepo(adapter),
        });
        showToast("Contact deleted. Related applications were unlinked.", { type: "success" });
        onDeleted?.();
        return true;
      } catch (err) {
        handleError(err);
        return false;
      }
    },
  });
}

function openHistoryForm({ adapter, contact, onSaved }) {
  const date = el("input", {
    className: "input",
    id: "history-date",
    attrs: {
      type: "date",
      name: "date",
      value: new Date().toISOString().slice(0, 10),
      required: "true",
    },
  });
  const method = el(
    "select",
    { className: "select", id: "history-method", attrs: { name: "method" } },
    COMMUNICATION_METHODS.map((opt) =>
      el("option", { text: opt.label, attrs: { value: opt.id } }),
    ),
  );
  const summary = el("textarea", {
    className: "textarea",
    id: "history-summary",
    attrs: { name: "summary", maxlength: "1000", rows: "3", required: "true" },
  });
  const errorBox = el("div", {
    className: "form-errors",
    attrs: { role: "alert", hidden: "true" },
  });

  const body = el("form", { className: "app-form", attrs: { novalidate: "true" } }, [
    errorBox,
    el("div", { className: "form-grid" }, [
      el("div", { className: "field" }, [
        el("label", { className: "field__label", attrs: { for: "history-date" }, text: "Date *" }),
        date,
      ]),
      el("div", { className: "field" }, [
        el("label", { className: "field__label", attrs: { for: "history-method" }, text: "Method *" }),
        method,
      ]),
    ]),
    el("div", { className: "field" }, [
      el("label", { className: "field__label", attrs: { for: "history-summary" }, text: "Summary *" }),
      summary,
    ]),
  ]);

  openModal({
    title: "Add communication",
    body,
    confirmLabel: "Add entry",
    onConfirm: async () => {
      errorBox.hidden = true;
      clear(errorBox);
      try {
        const saved = await createContactsRepo(adapter).addHistory(contact.id, {
          date: date.value,
          method: method.value,
          summary: summary.value,
        });
        showToast("Communication logged.", { type: "success" });
        onSaved?.(saved);
        return true;
      } catch (err) {
        if (err.name === "ValidationError") {
          errorBox.append(
            el("p", { className: "form-errors__title", text: "Please fix the following:" }),
            el("ul", { className: "form-errors__list" }, [
              ...(err.errors || []).map((e) => el("li", { text: e.message })),
            ]),
          );
          errorBox.hidden = false;
          return false;
        }
        handleError(err);
        return false;
      }
    },
  });
}

export async function renderContacts(ctx) {
  const { outlet, adapter, navigate, params } = ctx;
  if (params?.id) {
    await renderContactDetail(ctx);
    return;
  }

  clear(outlet);
  const contactsRepo = createContactsRepo(adapter);
  const companiesRepo = createCompaniesRepo(adapter);
  let contacts = [];
  let companies = [];
  try {
    [contacts, companies] = await Promise.all([contactsRepo.list(), companiesRepo.list()]);
  } catch (err) {
    handleError(err);
    return;
  }

  const companiesById = Object.fromEntries(companies.map((c) => [c.id, c]));
  const resultCount = el("div", {
    className: "result-count u-text-sm u-text-muted",
    attrs: { "aria-live": "polite" },
  });
  const host = el("div");

  const searchInput = el("input", {
    className: "search-field__input",
    attrs: { type: "search", placeholder: "Search contacts…", "aria-label": "Search contacts" },
  });
  const companyFilter = el(
    "select",
    {
      className: "select",
      attrs: { "aria-label": "Filter by company", style: "width:auto;min-width:10rem;min-height:2.5rem;" },
    },
    [
      el("option", { text: "All companies", attrs: { value: "" } }),
      ...companies
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => el("option", { text: c.name, attrs: { value: c.id } })),
    ],
  );
  const followUpFilter = el(
    "select",
    {
      className: "select",
      attrs: { "aria-label": "Filter by follow-up", style: "width:auto;min-width:10rem;min-height:2.5rem;" },
    },
    [
      el("option", { text: "All follow-ups", attrs: { value: "" } }),
      el("option", { text: "Upcoming / overdue", attrs: { value: "due" } }),
      el("option", { text: "Overdue only", attrs: { value: "overdue" } }),
    ],
  );

  function paint() {
    const search = searchInput.value.trim().toLowerCase();
    const companyId = companyFilter.value;
    const follow = followUpFilter.value;
    let list = contacts.filter((c) => {
      if (companyId && c.companyId !== companyId) return false;
      if (follow === "due" && !c.nextFollowUpAt) return false;
      if (follow === "overdue" && !isFollowUpOverdue(c.nextFollowUpAt)) return false;
      if (search) {
        const hay = `${contactDisplayName(c)} ${c.email} ${c.jobTitle} ${c.phone} ${c.notes}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => contactDisplayName(a).localeCompare(contactDisplayName(b)));
    resultCount.textContent = `${list.length} of ${contacts.length} contact${contacts.length === 1 ? "" : "s"}`;

    clear(host);
    if (!contacts.length) {
      host.append(
        el("div", { className: "panel" }, [
          el("div", { className: "panel__body" }, [
            emptyState({
              icon: "users",
              title: "No contacts yet",
              text: "Store recruiters and hiring managers locally. Existing application contact details are migrated automatically.",
              actionLabel: "Add contact",
              onAction: () =>
                openContactEditor({
                  adapter,
                  navigate,
                  onSaved: async () => {
                    contacts = await contactsRepo.list();
                    paint();
                  },
                }),
            }),
          ]),
        ]),
      );
      return;
    }
    if (!list.length) {
      host.append(
        el("div", { className: "panel" }, [
          el("div", { className: "panel__body" }, [
            emptyState({
              icon: "search",
              title: "No matching contacts",
              text: "Try adjusting search or filters.",
            }),
          ]),
        ]),
      );
      return;
    }

    const grid = el("div", { className: "directory-grid" });
    list.forEach((contact) => {
      const company = companiesById[contact.companyId];
      const overdue = isFollowUpOverdue(contact.nextFollowUpAt);
      const dueSoon = Boolean(contact.nextFollowUpAt);
      grid.append(
        el("article", { className: "directory-card" }, [
          el("div", { className: "directory-card__top" }, [
            el("a", {
              className: "directory-card__title table-link",
              attrs: { href: `#/contacts/${contact.id}` },
              text: contactDisplayName(contact),
            }),
            overdue
              ? el("span", { className: "badge badge--rejected", text: "Overdue" })
              : dueSoon
                ? el("span", { className: "badge badge--interview", text: "Follow-up" })
                : null,
          ]),
          el("div", {
            className: "directory-card__meta",
            text: [contact.jobTitle, company?.name].filter(Boolean).join(" · ") || "No company linked",
          }),
          el("div", {
            className: "u-text-xs u-text-muted u-mt-4",
            text: contact.email || contact.phone || "No contact details",
          }),
        ]),
      );
    });
    host.append(grid);
  }

  searchInput.addEventListener("input", paint);
  companyFilter.addEventListener("change", paint);
  followUpFilter.addEventListener("change", paint);

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Privacy first: contacts live in LocalStorage on your device only. Never commit real recruiter details to git.",
      }),
    ]),
    el("div", { className: "toolbar toolbar--stack" }, [
      el("div", { className: "search-field toolbar__search" }, [icon("search"), searchInput]),
      el("div", { className: "toolbar__filters" }, [companyFilter, followUpFilter]),
    ]),
    resultCount,
    el("div", { className: "u-mt-4" }, [host]),
  );
  paint();
}

async function renderContactDetail(ctx) {
  const { outlet, adapter, navigate, params } = ctx;
  clear(outlet);
  const contactsRepo = createContactsRepo(adapter);
  const companiesRepo = createCompaniesRepo(adapter);
  const appsRepo = createApplicationsRepo(adapter);

  let contact;
  let companies = [];
  let applications = [];
  try {
    contact = await contactsRepo.getById(params.id);
    [companies, applications] = await Promise.all([companiesRepo.list(), appsRepo.list()]);
  } catch (err) {
    handleError(err);
    return;
  }

  if (!contact) {
    outlet.append(
      el("div", { className: "panel" }, [
        el("div", { className: "panel__body" }, [
          emptyState({
            icon: "search",
            title: "Contact not found",
            text: "It may have been deleted.",
            actionLabel: "Back to contacts",
            onAction: () => navigate("/contacts"),
          }),
        ]),
      ]),
    );
    return;
  }

  const company = companies.find((c) => c.id === contact.companyId);
  const relatedApps = applications.filter((a) => (a.contactIds || []).includes(contact.id));
  const overdue = isFollowUpOverdue(contact.nextFollowUpAt);
  const history = contact.communicationHistory || [];

  outlet.append(
    el("div", { className: "page-header__actions detail-actions" }, [
      el("button", {
        className: "btn btn--secondary",
        attrs: { type: "button" },
        events: { click: () => navigate("/contacts") },
        text: "Back",
      }),
      el("button", {
        className: "btn btn--secondary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openQuickFollowUp({
              adapter,
              title: `Follow-up: ${contactDisplayName(contact)}`,
              date: contact.nextFollowUpAt || toDateKey(new Date()),
              contactId: contact.id,
              companyId: contact.companyId || null,
              onSaved: async () => {
                await renderContactDetail({ ...ctx, params: { id: contact.id } });
              },
            }),
        },
        text: "Schedule follow-up",
      }),
      el("button", {
        className: "btn btn--secondary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openHistoryForm({
              adapter,
              contact,
              onSaved: async (saved) => {
                await renderContactDetail({ ...ctx, params: { id: saved.id } });
              },
            }),
        },
        text: "Log communication",
      }),
      el("button", {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openContactEditor({
              adapter,
              contact,
              navigate,
              onSaved: async (saved) => {
                await renderContactDetail({ ...ctx, params: { id: saved.id } });
              },
            }),
        },
        text: "Edit",
      }),
      el("button", {
        className: "btn btn--danger",
        attrs: { type: "button" },
        events: {
          click: () =>
            confirmDeleteContact({
              adapter,
              contact,
              onDeleted: () => navigate("/contacts"),
            }),
        },
        text: "Delete",
      }),
    ]),
    el("section", { className: "panel u-mt-4" }, [
      el("div", { className: "panel__header" }, [
        el("div", {}, [
          el("h2", { text: contactDisplayName(contact) }),
          el("p", {
            className: "u-text-sm u-text-muted",
            text: [contact.jobTitle, company?.name].filter(Boolean).join(" · ") || "No company linked",
          }),
        ]),
        overdue
          ? el("span", { className: "badge badge--rejected", text: "Follow-up overdue" })
          : contact.nextFollowUpAt
            ? el("span", { className: "badge badge--interview", text: "Follow-up scheduled" })
            : null,
      ]),
      el("div", { className: "panel__body detail-grid" }, [
        detail("Email", contact.email || "—"),
        detail("Phone", contact.phone || "—"),
        detail(
          "LinkedIn",
          (() => {
            const href = safeExternalHref(contact.linkedin);
            return href
              ? el("a", {
                  attrs: { href, target: "_blank", rel: "noopener noreferrer" },
                  text: contact.linkedin,
                })
              : contact.linkedin || "—";
          })(),
        ),
        detail("Preferred method", communicationMethodLabel(contact.preferredMethod)),
        detail(
          "Company",
          company
            ? el("a", {
                className: "table-link",
                attrs: { href: `#/companies/${company.id}` },
                text: company.name,
              })
            : "—",
        ),
        detail("Last contact", formatDisplayDate(contact.lastContactAt)),
        detail("Next follow-up", formatDisplayDate(contact.nextFollowUpAt)),
        detail("Updated", formatDisplayDate(contact.updatedAt)),
      ]),
      contact.notes
        ? el("div", { className: "panel__body" }, [
            el("h3", { className: "u-mb-4", text: "Notes" }),
            el("p", { className: "notes-block", text: contact.notes }),
          ])
        : null,
    ]),
    el("div", { className: "dashboard-grid u-mt-4" }, [
      el("section", { className: "panel" }, [
        el("div", { className: "panel__header" }, [el("h2", { text: "Communication history" })]),
        el("div", { className: "panel__body" }, [
          ...(history.length
            ? history.map((entry) =>
                el("div", { className: "list-row" }, [
                  el("div", {}, [
                    el("div", {
                      className: "list-row__title",
                      text: entry.summary,
                    }),
                    el("div", {
                      className: "list-row__meta",
                      text: `${formatDisplayDate(entry.date)} · ${communicationMethodLabel(entry.method)}`,
                    }),
                  ]),
                ]),
              )
            : [
                emptyState({
                  icon: "users",
                  title: "No communications logged",
                  text: "Record emails, calls, and LinkedIn messages here.",
                  actionLabel: "Log communication",
                  onAction: () =>
                    openHistoryForm({
                      adapter,
                      contact,
                      onSaved: async (saved) => {
                        await renderContactDetail({ ...ctx, params: { id: saved.id } });
                      },
                    }),
                }),
              ]),
        ]),
      ]),
      el("section", { className: "panel" }, [
        el("div", { className: "panel__header" }, [el("h2", { text: "Related applications" })]),
        el("div", { className: "panel__body" }, [
          ...(relatedApps.length
            ? relatedApps.map((app) =>
                el("div", { className: "list-row" }, [
                  el("div", {}, [
                    el("a", {
                      className: "list-row__title table-link",
                      attrs: { href: `#/applications/${app.id}` },
                      text: app.title,
                    }),
                    el("div", { className: "list-row__meta", text: statusLabel(app.status) }),
                  ]),
                ]),
              )
            : [
                emptyState({
                  icon: "briefcase",
                  title: "No linked applications",
                  text: "Link this contact from an application form.",
                }),
              ]),
        ]),
      ]),
    ]),
  );
}

function detail(label, value) {
  return el("div", { className: "detail-item" }, [
    el("div", { className: "detail-item__label", text: label }),
    value instanceof Node
      ? el("div", { className: "detail-item__value" }, [value])
      : el("div", { className: "detail-item__value", text: value }),
  ]);
}

export function renderContactsActions(container, { adapter, navigate }) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () => openContactEditor({ adapter, navigate }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add contact"],
    ),
  );
}
