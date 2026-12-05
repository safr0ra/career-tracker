import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { showToast } from "../../components/toast.js";
import { openModal } from "../../components/modal.js";
import { createApplicationForm } from "../../components/applicationForm.js";
import { createApplicationsRepo } from "../../data/repositories/applicationsRepo.js";
import { createCompaniesRepo } from "../../data/repositories/companiesRepo.js";
import { createContactsRepo } from "../../data/repositories/contactsRepo.js";
import { StorageError } from "../../data/storage/adapter.js";
import {
  APPLICATION_STATUSES,
  PRIORITIES,
  WORK_MODES,
  statusLabel,
  priorityLabel,
  workModeLabel,
  typeLabel,
} from "../../domain/statuses.js";
import { companyDisplayName, contactDisplayName } from "../../domain/entities.js";
import { filterAndSortApplications, formatDisplayDate } from "../../domain/selectors.js";
import { openQuickFollowUp } from "../calendar/index.js";
import { toDateKey } from "../../lib/dates.js";
import { getPreferences } from "../../app/preferencesStore.js";
import { parseSortPreset } from "../../domain/preferences.js";
import { downloadCsv } from "../../lib/csv.js";
import { exportApplicationsCsv } from "../../data/importExport.js";
import { safeExternalHref } from "../../lib/safeUrl.js";
import { debounce } from "../../lib/debounce.js";

function getRepo(adapter) {
  return createApplicationsRepo(adapter);
}

async function resolveCompanyOnSave(adapter, values) {
  const companiesRepo = createCompaniesRepo(adapter);
  let companyId = values.companyId || null;
  let companyNameSnapshot = String(values.companyNameSnapshot || "").trim();

  if (companyId) {
    const existing = await companiesRepo.getById(companyId);
    if (existing) {
      companyNameSnapshot = existing.name;
      return { ...values, companyId, companyNameSnapshot, _createCompany: undefined };
    }
    companyId = null;
  }

  if (values._createCompany || !companyId) {
    if (!companyNameSnapshot) {
      return { ...values, companyId: null, companyNameSnapshot, _createCompany: undefined };
    }
    const duplicate = await companiesRepo.findByName(companyNameSnapshot);
    if (duplicate) {
      return {
        ...values,
        companyId: duplicate.id,
        companyNameSnapshot: duplicate.name,
        _createCompany: undefined,
      };
    }
    try {
      const created = await companiesRepo.create({
        name: companyNameSnapshot,
        country: values.country || "",
        city: values.location || "",
      });
      return {
        ...values,
        companyId: created.id,
        companyNameSnapshot: created.name,
        _createCompany: undefined,
      };
    } catch (err) {
      if (err.name === "DuplicateError" && err.duplicateId) {
        const dup = await companiesRepo.getById(err.duplicateId);
        return {
          ...values,
          companyId: err.duplicateId,
          companyNameSnapshot: dup?.name || companyNameSnapshot,
          _createCompany: undefined,
        };
      }
      throw err;
    }
  }

  return { ...values, companyId, companyNameSnapshot, _createCompany: undefined };
}

function handleStorageError(err) {
  if (err instanceof StorageError) {
    if (err.code === "quota") {
      showToast(err.message, { type: "error", duration: 6000 });
      return;
    }
    if (err.code === "corrupt") {
      showToast("Stored application data looks corrupted. Export or reset from Settings when available.", {
        type: "error",
        duration: 6000,
      });
      return;
    }
  }
  showToast(err.message || "Something went wrong.", { type: "error" });
}

export async function openApplicationEditor({
  adapter,
  navigate,
  application = null,
  onSaved,
  navigateOnCreate = true,
}) {
  const repo = getRepo(adapter);
  const isEdit = Boolean(application?.id);
  const [companies, contacts] = await Promise.all([
    createCompaniesRepo(adapter).list(),
    createContactsRepo(adapter).list(),
  ]);
  const prefs = getPreferences();
  const form = createApplicationForm(
    application || { status: prefs.defaultApplicationStatus },
    { companies, contacts },
  );

  openModal({
    title: isEdit ? "Edit application" : "Add application",
    body: form.root,
    size: "lg",
    confirmLabel: isEdit ? "Save changes" : "Create application",
    cancelLabel: "Cancel",
    onConfirm: async () => {
      form.clearErrors();
      try {
        const raw = form.getValues();
        const values = await resolveCompanyOnSave(adapter, raw);
        const saved = isEdit
          ? await repo.update(application.id, values)
          : await repo.create(values);
        showToast(isEdit ? "Application updated." : "Application created.", { type: "success" });
        onSaved?.(saved);
        if (!isEdit && navigateOnCreate && navigate) navigate(`/applications/${saved.id}`);
        return true;
      } catch (err) {
        if (err.name === "ValidationError") {
          form.setErrors(err.errors || []);
          return false;
        }
        handleStorageError(err);
        return false;
      }
    },
  });
}

export function confirmDelete({ application, adapter, onDeleted }) {
  openModal({
    title: "Delete application",
    body: `Delete “${application.title}” at ${companyDisplayName(application)} permanently? This cannot be undone.`,
    confirmLabel: "Delete",
    cancelLabel: "Cancel",
    danger: true,
    onConfirm: async () => {
      try {
        await getRepo(adapter).remove(application.id);
        showToast("Application deleted.", { type: "success" });
        onDeleted?.();
        return true;
      } catch (err) {
        handleStorageError(err);
        return false;
      }
    },
  });
}

async function duplicateApp({ application, adapter, navigate }) {
  try {
    const copy = await getRepo(adapter).duplicate(application.id);
    showToast("Application duplicated.", { type: "success" });
    navigate(`/applications/${copy.id}`);
  } catch (err) {
    handleStorageError(err);
  }
}

function statusBadge(status) {
  return el("span", { className: `badge badge--${status}`, text: statusLabel(status) });
}

/** @type {ReturnType<typeof createDefaultQuery>} */
let listQuery = createDefaultQuery();

function createDefaultQuery() {
  const { sort, direction } = parseSortPreset(getPreferences().defaultSort);
  return {
    search: "",
    status: "",
    priority: "",
    country: "",
    workMode: "",
    sort,
    direction,
  };
}

export async function renderApplications(ctx) {
  const { outlet, adapter, navigate, params, query = {} } = ctx;

  if (params?.id) {
    await renderApplicationDetail(ctx);
    return;
  }

  clear(outlet);
  const repo = getRepo(adapter);
  listQuery = { ...listQuery, ...parseSortPreset(getPreferences().defaultSort) };
  if (query.q) {
    listQuery.search = String(query.q);
  }

  let applications = [];
  let companiesById = {};
  try {
    applications = await repo.list();
    const companies = await createCompaniesRepo(adapter).list();
    companiesById = Object.fromEntries(companies.map((c) => [c.id, c]));
  } catch (err) {
    handleStorageError(err);
    outlet.append(
      el("div", { className: "panel" }, [
        el("div", { className: "panel__body" }, [
          emptyState({
            icon: "circle-alert",
            title: "Could not load applications",
            text: err.message || "Storage error",
          }),
        ]),
      ]),
    );
    return;
  }

  const resultCount = el("div", {
    className: "result-count u-text-sm u-text-muted",
    attrs: { "aria-live": "polite" },
  });
  const tableHost = el("div", { className: "panel" });

  const searchInput = el("input", {
    className: "search-field__input",
    attrs: {
      type: "search",
      placeholder: "Search by company or position…",
      "aria-label": "Search by company or position",
      value: listQuery.search,
    },
  });

  const statusFilter = filterSelect(
    "Filter by status",
    [{ id: "", label: "All statuses" }, ...APPLICATION_STATUSES],
    listQuery.status,
  );
  const priorityFilter = filterSelect(
    "Filter by priority",
    [{ id: "", label: "All priorities" }, ...PRIORITIES],
    listQuery.priority,
  );
  const workModeFilter = filterSelect(
    "Filter by work mode",
    [{ id: "", label: "All work modes" }, ...WORK_MODES],
    listQuery.workMode,
  );
  const countryFilter = el("input", {
    className: "input",
    attrs: {
      type: "text",
      placeholder: "Country",
      "aria-label": "Filter by country",
      value: listQuery.country,
      style: "width: auto; min-width: 8rem; min-height: 2.5rem;",
    },
  });
  const sortSelect = filterSelect(
    "Sort applications",
    [
      { id: "updatedAt:desc", label: "Last updated (newest)" },
      { id: "updatedAt:asc", label: "Last updated (oldest)" },
      { id: "appliedAt:desc", label: "Application date (newest)" },
      { id: "appliedAt:asc", label: "Application date (oldest)" },
      { id: "company:asc", label: "Company (A–Z)" },
      { id: "company:desc", label: "Company (Z–A)" },
    ],
    `${listQuery.sort}:${listQuery.direction}`,
  );

  function syncQueryFromControls() {
    listQuery.search = searchInput.value;
    listQuery.status = statusFilter.value;
    listQuery.priority = priorityFilter.value;
    listQuery.workMode = workModeFilter.value;
    listQuery.country = countryFilter.value;
    const [sort, direction] = sortSelect.value.split(":");
    listQuery.sort = sort;
    listQuery.direction = direction;
  }

  const PAGE_SIZE = 50;
  let page = 0;

  function paintTable() {
    syncQueryFromControls();
    const filtered = filterAndSortApplications(applications, listQuery);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (page >= totalPages) page = totalPages - 1;
    if (page < 0) page = 0;
    const start = page * PAGE_SIZE;
    const pageRows = filtered.slice(start, start + PAGE_SIZE);
    resultCount.textContent = `${filtered.length} of ${applications.length} application${applications.length === 1 ? "" : "s"}${
      filtered.length > PAGE_SIZE ? ` · showing ${start + 1}–${start + pageRows.length}` : ""
    }`;

    clear(tableHost);
    if (!applications.length) {
      tableHost.append(
        el("div", { className: "panel__body" }, [
          emptyState({
            icon: "briefcase",
            title: "Your application list is empty",
            text: "Create your first job or internship application. Data stays in this browser only.",
            actionLabel: "Add application",
            onAction: () =>
              openApplicationEditor({
                adapter,
                navigate,
                onSaved: async () => {
                  applications = await repo.list();
                  paintTable();
                },
              }),
          }),
        ]),
      );
      return;
    }

    if (!filtered.length) {
      tableHost.append(
        el("div", { className: "panel__body" }, [
          emptyState({
            icon: "search",
            title: "No matching applications",
            text: "Try adjusting search or filters.",
            secondaryLabel: "Reset filters",
            onSecondary: resetFilters,
          }),
        ]),
      );
      return;
    }

    const tbody = el("tbody");
    pageRows.forEach((app) => {
      tbody.append(
        el("tr", {}, [
          el("td", {}, [
            el("a", {
              className: "table-link",
              attrs: { href: `#/applications/${app.id}` },
              text: app.title,
            }),
          ]),
          el("td", {}, [
            app.companyId
              ? el("a", {
                  className: "table-link",
                  attrs: { href: `#/companies/${app.companyId}` },
                  text: companyDisplayName(app, companiesById),
                })
              : el("span", { text: companyDisplayName(app, companiesById) }),
          ]),
          el("td", {}, [statusBadge(app.status)]),
          el("td", { text: priorityLabel(app.priority) }),
          el("td", { text: app.country || "—" }),
          el("td", { text: workModeLabel(app.workMode) }),
          el("td", { text: formatDisplayDate(app.updatedAt) }),
          el("td", {}, [
            el("div", { className: "row-actions" }, [
              el(
                "button",
                {
                  className: "btn btn--ghost btn--sm",
                  attrs: { type: "button", "aria-label": `Edit ${app.title}` },
                  events: {
                    click: () =>
                      openApplicationEditor({
                        adapter,
                        navigate,
                        application: app,
                        onSaved: async () => {
                          applications = await repo.list();
                          paintTable();
                        },
                      }),
                  },
                  text: "Edit",
                },
              ),
              el(
                "button",
                {
                  className: "btn btn--ghost btn--sm",
                  attrs: { type: "button", "aria-label": `Delete ${app.title}` },
                  events: {
                    click: () =>
                      confirmDelete({
                        application: app,
                        adapter,
                        onDeleted: async () => {
                          applications = await repo.list();
                          paintTable();
                        },
                      }),
                  },
                  text: "Delete",
                },
              ),
            ]),
          ]),
        ]),
      );
    });

    const pager =
      filtered.length > PAGE_SIZE
        ? el("div", { className: "pager u-mt-4", attrs: { role: "navigation", "aria-label": "Applications pages" } }, [
            el("button", {
              className: "btn btn--secondary btn--sm",
              attrs: { type: "button", disabled: page === 0 ? "true" : undefined },
              events: {
                click: () => {
                  page -= 1;
                  paintTable();
                },
              },
              text: "Previous",
            }),
            el("span", {
              className: "u-text-sm u-text-muted",
              text: `Page ${page + 1} of ${totalPages}`,
            }),
            el("button", {
              className: "btn btn--secondary btn--sm",
              attrs: { type: "button", disabled: page >= totalPages - 1 ? "true" : undefined },
              events: {
                click: () => {
                  page += 1;
                  paintTable();
                },
              },
              text: "Next",
            }),
          ])
        : null;

    tableHost.append(
      el("div", { className: "table-wrap" }, [
        el("table", { className: "table", attrs: { "aria-label": "Applications" } }, [
          el("thead", {}, [
            el("tr", {}, [
              el("th", { text: "Position" }),
              el("th", { text: "Company" }),
              el("th", { text: "Status" }),
              el("th", { text: "Priority" }),
              el("th", { text: "Country" }),
              el("th", { text: "Work mode" }),
              el("th", { text: "Updated" }),
              el("th", { text: "Actions" }),
            ]),
          ]),
          tbody,
        ]),
      ]),
      pager,
    );
  }

  function resetFilters() {
    listQuery = createDefaultQuery();
    page = 0;
    searchInput.value = "";
    statusFilter.value = "";
    priorityFilter.value = "";
    workModeFilter.value = "";
    countryFilter.value = "";
    sortSelect.value = `${listQuery.sort}:${listQuery.direction}`;
    paintTable();
  }

  const onFilterChange = () => {
    page = 0;
    paintTable();
  };
  const onFilterInput = debounce(onFilterChange, 200);
  searchInput.addEventListener("input", onFilterInput);
  statusFilter.addEventListener("change", onFilterChange);
  priorityFilter.addEventListener("change", onFilterChange);
  workModeFilter.addEventListener("change", onFilterChange);
  countryFilter.addEventListener("input", onFilterInput);
  sortSelect.addEventListener("change", onFilterChange);

  const toolbar = el("div", { className: "toolbar toolbar--stack" }, [
    el("div", { className: "search-field toolbar__search" }, [icon("search"), searchInput]),
    el("div", { className: "toolbar__filters" }, [
      statusFilter,
      priorityFilter,
      workModeFilter,
      countryFilter,
      sortSelect,
      el(
        "button",
        {
          className: "btn btn--secondary",
          attrs: { type: "button" },
          events: { click: resetFilters },
          text: "Reset",
        },
      ),
    ]),
  ]);

  outlet.append(toolbar, resultCount, el("div", { className: "u-mt-4" }, [tableHost]));
  paintTable();
}

async function renderApplicationDetail(ctx) {
  const { outlet, adapter, navigate, params } = ctx;
  clear(outlet);
  const repo = getRepo(adapter);
  let app;
  let companiesById = {};
  let linkedContacts = [];
  try {
    app = await repo.getById(params.id);
    const [companies, contacts] = await Promise.all([
      createCompaniesRepo(adapter).list(),
      createContactsRepo(adapter).list(),
    ]);
    companiesById = Object.fromEntries(companies.map((c) => [c.id, c]));
    if (app) {
      linkedContacts = contacts.filter((c) => (app.contactIds || []).includes(c.id));
    }
  } catch (err) {
    handleStorageError(err);
    return;
  }

  if (!app) {
    outlet.append(
      el("div", { className: "panel" }, [
        el("div", { className: "panel__body" }, [
          emptyState({
            icon: "search",
            title: "Application not found",
            text: "It may have been deleted.",
            actionLabel: "Back to list",
            onAction: () => navigate("/applications"),
          }),
        ]),
      ]),
    );
    return;
  }

  const companyName = companyDisplayName(app, companiesById);
  const companyLink = app.companyId
    ? el("a", {
        className: "table-link",
        attrs: { href: `#/companies/${app.companyId}` },
        text: companyName,
      })
    : companyName;

  const headerActions = el("div", { className: "page-header__actions detail-actions" }, [
    el(
      "button",
      {
        className: "btn btn--secondary",
        attrs: { type: "button" },
        events: { click: () => navigate("/applications") },
        text: "Back",
      },
    ),
    el(
      "button",
      {
        className: "btn btn--secondary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openQuickFollowUp({
              adapter,
              title: `Follow-up: ${app.title}`,
              date: app.followUpAt || toDateKey(new Date()),
              applicationId: app.id,
              companyId: app.companyId || null,
              onSaved: async () => {
                await renderApplicationDetail({ ...ctx, params: { id: app.id } });
              },
            }),
        },
        text: "Schedule follow-up",
      },
    ),
    el(
      "button",
      {
        className: "btn btn--secondary",
        attrs: { type: "button" },
        events: {
          click: () => duplicateApp({ application: app, adapter, navigate }),
        },
        text: "Duplicate",
      },
    ),
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openApplicationEditor({
              adapter,
              navigate,
              application: app,
              onSaved: async (saved) => {
                app = saved;
                await renderApplicationDetail({ ...ctx, params: { id: saved.id } });
              },
            }),
        },
        text: "Edit",
      },
    ),
    el(
      "button",
      {
        className: "btn btn--danger",
        attrs: { type: "button" },
        events: {
          click: () =>
            confirmDelete({
              application: app,
              adapter,
              onDeleted: () => navigate("/applications"),
            }),
        },
        text: "Delete",
      },
    ),
  ]);

  const statusSelect = filterSelect("Change status", APPLICATION_STATUSES, app.status);
  statusSelect.addEventListener("change", async () => {
    try {
      app = await repo.update(app.id, { ...app, status: statusSelect.value });
      showToast(`Status set to ${statusLabel(app.status)}.`, { type: "success" });
      await renderApplicationDetail({ ...ctx, params: { id: app.id } });
    } catch (err) {
      if (err.name === "ValidationError") {
        showToast(err.errors?.[0]?.message || "Invalid status.", { type: "error" });
      } else {
        handleStorageError(err);
      }
      statusSelect.value = app.status;
    }
  });

  outlet.append(
    headerActions,
    el("section", { className: "panel u-mt-4" }, [
      el("div", { className: "panel__header" }, [
        el("div", {}, [
          el("h2", { text: app.title }),
          el("p", { className: "u-text-sm u-text-muted" }, [
            companyLink instanceof Node ? companyLink : el("span", { text: companyLink }),
          ]),
        ]),
        statusBadge(app.status),
      ]),
      el("div", { className: "panel__body detail-grid" }, [
        detailItem("Company", companyLink),
        detailItem("Employment type", typeLabel(app.type)),
        detailItem("Priority", priorityLabel(app.priority)),
        detailItem("Work mode", workModeLabel(app.workMode)),
        detailItem("Country", app.country || "—"),
        detailItem("Location", app.location || "—"),
        detailItem("Application date", formatDisplayDate(app.appliedAt)),
        detailItem("Follow-up", formatDisplayDate(app.followUpAt)),
        detailItem("Deadline", formatDisplayDate(app.deadlineAt)),
        detailItem("Contact person", app.contactNameSnapshot || "—"),
        detailItem("Contact email", app.contactEmail || "—"),
        detailItem(
          "Job listing",
          (() => {
            const href = safeExternalHref(app.sourceUrl);
            return href
              ? el("a", {
                  attrs: { href, target: "_blank", rel: "noopener noreferrer" },
                  text: app.sourceUrl,
                })
              : app.sourceUrl || "—";
          })(),
        ),
        detailItem("Created", formatDisplayDate(app.createdAt)),
        detailItem("Updated", formatDisplayDate(app.updatedAt)),
        el("div", { className: "field" }, [
          el("div", { className: "field__label", text: "Change status" }),
          statusSelect,
        ]),
      ]),
      el("div", { className: "panel__body" }, [
        el("h3", { className: "u-mb-4", text: "Linked contacts" }),
        linkedContacts.length
          ? el(
              "ul",
              { className: "related-list" },
              linkedContacts.map((contact) =>
                el("li", {}, [
                  el("a", {
                    className: "table-link",
                    attrs: { href: `#/contacts/${contact.id}` },
                    text: contactDisplayName(contact),
                  }),
                  contact.jobTitle
                    ? el("span", { className: "u-text-muted", text: ` · ${contact.jobTitle}` })
                    : null,
                ]),
              ),
            )
          : el("p", {
              className: "u-text-muted",
              text: "No linked contacts. Edit this application to attach contacts from the selected company.",
            }),
      ]),
      el("div", { className: "panel__body" }, [
        el("h3", { className: "u-mb-4", text: "Notes" }),
        el("p", {
          className: "notes-block",
          text: app.notes?.trim() ? app.notes : "No notes yet.",
        }),
      ]),
    ]),
  );
}

function detailItem(label, value) {
  return el("div", { className: "detail-item" }, [
    el("div", { className: "detail-item__label", text: label }),
    value instanceof Node
      ? el("div", { className: "detail-item__value" }, [value])
      : el("div", { className: "detail-item__value", text: value }),
  ]);
}

function filterSelect(ariaLabel, options, value) {
  return el(
    "select",
    {
      className: "select",
      attrs: {
        "aria-label": ariaLabel,
        style: "width: auto; min-width: 10rem; min-height: 2.5rem;",
      },
    },
    options.map((opt) =>
      el("option", {
        text: opt.label,
        attrs: { value: opt.id, selected: opt.id === value ? "true" : undefined },
      }),
    ),
  );
}

export function renderApplicationsActions(container, { adapter, navigate }) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--secondary",
        attrs: { type: "button", title: "Export the currently filtered applications as CSV" },
        events: {
          click: async () => {
            try {
              const apps = await getRepo(adapter).list();
              const companies = await createCompaniesRepo(adapter).list();
              const companiesById = Object.fromEntries(companies.map((c) => [c.id, c]));
              const filtered = filterAndSortApplications(apps, listQuery);
              downloadCsv(
                `career-tracker-applications-${toDateKey(new Date())}.csv`,
                exportApplicationsCsv(filtered, companiesById),
              );
              showToast(
                `Exported ${filtered.length} application${filtered.length === 1 ? "" : "s"} (current filters).`,
                { type: "success" },
              );
            } catch (err) {
              handleStorageError(err);
            }
          },
        },
      },
      [icon("download", { className: "icon icon--sm" }), "Export CSV"],
    ),
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () => openApplicationEditor({ adapter, navigate }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add application"],
    ),
  );
}
