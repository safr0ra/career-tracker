import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { showToast } from "../../components/toast.js";
import { openModal } from "../../components/modal.js";
import { APPLICATION_STATUSES } from "../../domain/statuses.js";

export function renderApplications(ctx) {
  const { outlet } = ctx;
  clear(outlet);

  const search = el("div", { className: "search-field" }, [
    icon("search"),
    el("input", {
      className: "search-field__input",
      attrs: {
        type: "search",
        placeholder: "Search applications…",
        "aria-label": "Search applications",
        disabled: "true",
      },
    }),
  ]);

  const statusFilter = el(
    "select",
    {
      className: "select",
      attrs: { "aria-label": "Filter by status", disabled: "true", style: "width: auto; min-width: 10rem;" },
    },
    [
      el("option", { text: "All statuses", attrs: { value: "" } }),
      ...APPLICATION_STATUSES.map((s) => el("option", { text: s.label, attrs: { value: s.id } })),
    ],
  );

  const toolbar = el("div", { className: "toolbar" }, [
    search,
    el("div", { className: "toolbar__filters" }, [
      statusFilter,
      el(
        "button",
        {
          className: "btn btn--secondary",
          attrs: { type: "button" },
          events: {
            click: () =>
              showToast("Filters and sorting will be available with Applications CRUD in Phase 3.", {
                type: "info",
              }),
          },
        },
        [icon("filter", { className: "icon icon--sm" }), "Filters"],
      ),
    ]),
  ]);

  const table = el("div", { className: "panel" }, [
    el("div", { className: "table-wrap" }, [
      el("table", { className: "table", attrs: { "aria-label": "Applications" } }, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Role" }),
            el("th", { text: "Company" }),
            el("th", { text: "Status" }),
            el("th", { text: "Priority" }),
            el("th", { text: "Updated" }),
          ]),
        ]),
        el("tbody", {}, [
          el("tr", {}, [
            el("td", { attrs: { colspan: "5" } }, [
              emptyState({
                icon: "briefcase",
                title: "Your application list is empty",
                text: "Create applications to track jobs and internships. Full CRUD arrives in Phase 3 — this table layout is ready.",
                actionLabel: "Preview add dialog",
                onAction: () =>
                  openModal({
                    title: "Add application",
                    body: "Application forms and LocalStorage persistence will be implemented in Phase 3. Nothing is saved yet.",
                    confirmLabel: "Got it",
                    cancelLabel: "Close",
                  }),
              }),
            ]),
          ]),
        ]),
      ]),
    ]),
  ]);

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Search and filters are present for layout and accessibility; they unlock with real data in Phase 3.",
      }),
    ]),
    toolbar,
    table,
  );
}

export function renderApplicationsActions(container) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openModal({
              title: "Add application",
              body: "Coming in Phase 3: role, company, status, dates, notes, and validation.",
              confirmLabel: "Got it",
              cancelLabel: "Close",
            }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add application"],
    ),
  );
}
