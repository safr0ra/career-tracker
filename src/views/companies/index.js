import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { showToast } from "../../components/toast.js";
import { openModal } from "../../components/modal.js";
import { createCompanyForm } from "../../components/companyForm.js";
import { createCompaniesRepo } from "../../data/repositories/companiesRepo.js";
import { createContactsRepo } from "../../data/repositories/contactsRepo.js";
import { createApplicationsRepo } from "../../data/repositories/applicationsRepo.js";
import { StorageError } from "../../data/storage/adapter.js";
import { companySizeLabel } from "../../domain/enums.js";
import { statusLabel } from "../../domain/statuses.js";
import {
  summarizeApplications,
  formatDisplayDate,
  isFollowUpOverdue,
} from "../../domain/selectors.js";
import { contactDisplayName } from "../../domain/entities.js";
import { safeExternalHref } from "../../lib/safeUrl.js";

function handleError(err) {
  if (err.name === "DuplicateError") {
    showToast(err.message, { type: "error" });
    return;
  }
  if (err instanceof StorageError) {
    showToast(err.message, { type: "error", duration: 6000 });
    return;
  }
  showToast(err.message || "Something went wrong.", { type: "error" });
}

export function openCompanyEditor({ adapter, company = null, onSaved, navigate }) {
  const repo = createCompaniesRepo(adapter);
  const isEdit = Boolean(company?.id);
  const form = createCompanyForm(company || {});

  openModal({
    title: isEdit ? "Edit company" : "Add company",
    body: form.root,
    size: "lg",
    confirmLabel: isEdit ? "Save changes" : "Create company",
    onConfirm: async () => {
      form.clearErrors();
      try {
        const values = form.getValues();
        const saved = isEdit
          ? await repo.update(company.id, values)
          : await repo.create(values);
        showToast(isEdit ? "Company updated." : "Company created.", { type: "success" });
        onSaved?.(saved);
        if (!isEdit && navigate) navigate(`/companies/${saved.id}`);
        return true;
      } catch (err) {
        if (err.name === "ValidationError") {
          form.setErrors(err.errors || []);
          return false;
        }
        if (err.name === "DuplicateError") {
          form.setErrors([
            {
              path: "name",
              code: "duplicate",
              message: "A company with this name already exists. Open it or choose a different name.",
            },
          ]);
          return false;
        }
        handleError(err);
        return false;
      }
    },
  });
}

function confirmDeleteCompany({ adapter, company, onDeleted }) {
  openModal({
    title: "Delete company",
    body: `Delete “${company.name}”? Related applications and contacts will be unlinked, not deleted.`,
    confirmLabel: "Delete",
    danger: true,
    onConfirm: async () => {
      try {
        await createCompaniesRepo(adapter).remove(company.id, {
          applicationsRepo: createApplicationsRepo(adapter),
          contactsRepo: createContactsRepo(adapter),
        });
        showToast("Company deleted. Related records were unlinked.", { type: "success" });
        onDeleted?.();
        return true;
      } catch (err) {
        handleError(err);
        return false;
      }
    },
  });
}

export async function renderCompanies(ctx) {
  const { outlet, adapter, navigate, params } = ctx;
  if (params?.id) {
    await renderCompanyDetail(ctx);
    return;
  }

  clear(outlet);
  const repo = createCompaniesRepo(adapter);
  const appsRepo = createApplicationsRepo(adapter);
  let companies = [];
  let applications = [];
  try {
    [companies, applications] = await Promise.all([repo.list(), appsRepo.list()]);
  } catch (err) {
    handleError(err);
    return;
  }

  const query = { search: "", industry: "", country: "", sort: "name:asc" };
  const resultCount = el("div", { className: "result-count u-text-sm u-text-muted", attrs: { "aria-live": "polite" } });
  const host = el("div");

  const searchInput = el("input", {
    className: "search-field__input",
    attrs: { type: "search", placeholder: "Search companies…", "aria-label": "Search companies" },
  });
  const industryFilter = el("input", {
    className: "input",
    attrs: { type: "text", placeholder: "Industry", "aria-label": "Filter by industry", style: "width:auto;min-width:8rem;min-height:2.5rem;" },
  });
  const countryFilter = el("input", {
    className: "input",
    attrs: { type: "text", placeholder: "Country", "aria-label": "Filter by country", style: "width:auto;min-width:8rem;min-height:2.5rem;" },
  });
  const sortSelect = el(
    "select",
    { className: "select", attrs: { "aria-label": "Sort companies", style: "width:auto;min-width:10rem;min-height:2.5rem;" } },
    [
      el("option", { text: "Name (A–Z)", attrs: { value: "name:asc" } }),
      el("option", { text: "Name (Z–A)", attrs: { value: "name:desc" } }),
      el("option", { text: "Recently updated", attrs: { value: "updatedAt:desc" } }),
    ],
  );

  function paint() {
    query.search = searchInput.value.trim().toLowerCase();
    query.industry = industryFilter.value.trim().toLowerCase();
    query.country = countryFilter.value.trim().toLowerCase();
    query.sort = sortSelect.value;
    const [sort, direction] = query.sort.split(":");
    let list = companies.filter((c) => {
      if (query.industry && !String(c.industry || "").toLowerCase().includes(query.industry)) return false;
      if (query.country && !String(c.country || "").toLowerCase().includes(query.country)) return false;
      if (query.search) {
        const hay = `${c.name} ${c.industry} ${c.city} ${c.country} ${c.notes}`.toLowerCase();
        if (!hay.includes(query.search)) return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      const av = sort === "name" ? a.name.toLowerCase() : a.updatedAt || "";
      const bv = sort === "name" ? b.name.toLowerCase() : b.updatedAt || "";
      if (av < bv) return direction === "asc" ? -1 : 1;
      if (av > bv) return direction === "asc" ? 1 : -1;
      return 0;
    });
    resultCount.textContent = `${list.length} of ${companies.length} compan${companies.length === 1 ? "y" : "ies"}`;

    clear(host);
    if (!companies.length) {
      host.append(
        el("div", { className: "panel" }, [
          el("div", { className: "panel__body" }, [
            emptyState({
              icon: "building2",
              title: "No companies yet",
              text: "Create company records to link applications and contacts. Existing application company names are migrated automatically.",
              actionLabel: "Add company",
              onAction: () =>
                openCompanyEditor({
                  adapter,
                  navigate,
                  onSaved: async () => {
                    companies = await repo.list();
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
              title: "No matching companies",
              text: "Try adjusting search or filters.",
            }),
          ]),
        ]),
      );
      return;
    }

    const grid = el("div", { className: "directory-grid" });
    list.forEach((company) => {
      const relatedApps = applications.filter((a) => a.companyId === company.id).length;
      grid.append(
        el("article", { className: "directory-card" }, [
          el("a", {
            className: "directory-card__title table-link",
            attrs: { href: `#/companies/${company.id}` },
            text: company.name,
          }),
          el("div", {
            className: "directory-card__meta",
            text: [company.industry, company.city, company.country].filter(Boolean).join(" · ") || "No location set",
          }),
          el("div", {
            className: "u-text-xs u-text-muted u-mt-4",
            text: `${relatedApps} linked application${relatedApps === 1 ? "" : "s"} · ${companySizeLabel(company.size)}`,
          }),
        ]),
      );
    });
    host.append(grid);
  }

  searchInput.addEventListener("input", paint);
  industryFilter.addEventListener("input", paint);
  countryFilter.addEventListener("input", paint);
  sortSelect.addEventListener("change", paint);

  outlet.append(
    el("div", { className: "toolbar toolbar--stack" }, [
      el("div", { className: "search-field toolbar__search" }, [icon("search"), searchInput]),
      el("div", { className: "toolbar__filters" }, [industryFilter, countryFilter, sortSelect]),
    ]),
    resultCount,
    el("div", { className: "u-mt-4" }, [host]),
  );
  paint();
}

async function renderCompanyDetail(ctx) {
  const { outlet, adapter, navigate, params } = ctx;
  clear(outlet);
  const companiesRepo = createCompaniesRepo(adapter);
  const contactsRepo = createContactsRepo(adapter);
  const appsRepo = createApplicationsRepo(adapter);

  let company;
  let contacts = [];
  let applications = [];
  try {
    company = await companiesRepo.getById(params.id);
    [contacts, applications] = await Promise.all([contactsRepo.list(), appsRepo.list()]);
  } catch (err) {
    handleError(err);
    return;
  }

  if (!company) {
    outlet.append(
      el("div", { className: "panel" }, [
        el("div", { className: "panel__body" }, [
          emptyState({
            icon: "search",
            title: "Company not found",
            text: "It may have been deleted.",
            actionLabel: "Back to companies",
            onAction: () => navigate("/companies"),
          }),
        ]),
      ]),
    );
    return;
  }

  const relatedApps = applications.filter((a) => a.companyId === company.id);
  const relatedContacts = contacts.filter((c) => c.companyId === company.id);
  const summary = summarizeApplications(relatedApps);

  outlet.append(
    el("div", { className: "page-header__actions detail-actions" }, [
      el("button", { className: "btn btn--secondary", attrs: { type: "button" }, events: { click: () => navigate("/companies") }, text: "Back" }),
      el("button", {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openCompanyEditor({
              adapter,
              company,
              navigate,
              onSaved: async (saved) => {
                await renderCompanyDetail({ ...ctx, params: { id: saved.id } });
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
            confirmDeleteCompany({
              adapter,
              company,
              onDeleted: () => navigate("/companies"),
            }),
        },
        text: "Delete",
      }),
    ]),
    el("section", { className: "panel u-mt-4" }, [
      el("div", { className: "panel__header" }, [
        el("div", {}, [
          el("h2", { text: company.name }),
          el("p", {
            className: "u-text-sm u-text-muted",
            text: [company.industry, company.city, company.country].filter(Boolean).join(" · ") || "No location set",
          }),
        ]),
      ]),
      el("div", { className: "panel__body detail-grid" }, [
        detail("Website", company.website ? link(company.website) : "—"),
        detail("LinkedIn", company.linkedin ? link(company.linkedin) : "—"),
        detail("Size", companySizeLabel(company.size)),
        detail("Updated", formatDisplayDate(company.updatedAt)),
      ]),
      company.notes
        ? el("div", { className: "panel__body" }, [
            el("h3", { className: "u-mb-4", text: "Notes" }),
            el("p", { className: "notes-block", text: company.notes }),
          ])
        : null,
    ]),
    el("section", { className: "panel u-mt-4" }, [
      el("div", { className: "panel__header" }, [el("h2", { text: "Application status" })]),
      el("div", { className: "panel__body" }, [
        el("div", { className: "stat-grid stat-grid--metrics" }, [
          miniStat("Total", summary.total),
          miniStat("Interview", summary.interview),
          miniStat("Offer", summary.offer),
          miniStat("Rejected", summary.rejected),
        ]),
      ]),
    ]),
    el("div", { className: "dashboard-grid u-mt-4" }, [
      el("section", { className: "panel" }, [
        el("div", { className: "panel__header" }, [el("h2", { text: "Related applications" })]),
        el("div", { className: "panel__body" }, [
          ...(relatedApps.length
            ? relatedApps.map((app) =>
                el("div", { className: "list-row" }, [
                  el("div", {}, [
                    el("a", { className: "list-row__title table-link", attrs: { href: `#/applications/${app.id}` }, text: app.title }),
                    el("div", { className: "list-row__meta", text: statusLabel(app.status) }),
                  ]),
                ]),
              )
            : [
                emptyState({
                  icon: "briefcase",
                  title: "No linked applications",
                  text: "Link applications by selecting this company on the application form.",
                }),
              ]),
        ]),
      ]),
      el("section", { className: "panel" }, [
        el("div", { className: "panel__header" }, [el("h2", { text: "Related contacts" })]),
        el("div", { className: "panel__body" }, [
          ...(relatedContacts.length
            ? relatedContacts.map((contact) =>
                el("div", { className: "list-row" }, [
                  el("div", {}, [
                    el("a", {
                      className: "list-row__title table-link",
                      attrs: { href: `#/contacts/${contact.id}` },
                      text: contactDisplayName(contact),
                    }),
                    el("div", {
                      className: "list-row__meta",
                      text: contact.jobTitle || contact.email || "—",
                    }),
                  ]),
                  contact.nextFollowUpAt && isFollowUpOverdue(contact.nextFollowUpAt)
                    ? el("span", { className: "badge badge--rejected", text: "Overdue" })
                    : null,
                ]),
              )
            : [
                emptyState({
                  icon: "users",
                  title: "No linked contacts",
                  text: "Assign this company when creating contacts.",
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

function link(url) {
  const href = safeExternalHref(url);
  if (!href) return el("span", { text: url || "—" });
  return el("a", { attrs: { href, target: "_blank", rel: "noopener noreferrer" }, text: url });
}

function miniStat(label, value) {
  return el("article", { className: "stat-card" }, [
    el("div", { className: "stat-card__label", text: label }),
    el("div", { className: "stat-card__value", text: String(value) }),
  ]);
}

export function renderCompaniesActions(container, { adapter, navigate }) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () => openCompanyEditor({ adapter, navigate }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add company"],
    ),
  );
}
