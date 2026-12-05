import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { openModal } from "../../components/modal.js";

export function renderCompanies(ctx) {
  const { outlet } = ctx;
  clear(outlet);

  const grid = el("div", { className: "directory-grid panel", attrs: { style: "padding: 0; display:block;" } }, [
    el("div", { className: "panel__body" }, [
      emptyState({
        icon: "building2",
        title: "No companies yet",
        text: "Build a directory of target employers and link them to applications and contacts. Company CRUD arrives in Phase 4.",
        actionLabel: "Preview company form",
        onAction: () =>
          openModal({
            title: "Add company",
            body: "Fields planned: name, website, industry, location, notes, and rating — stored locally only.",
            confirmLabel: "Got it",
            cancelLabel: "Close",
          }),
      }),
    ]),
  ]);

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Company profiles stay on-device. The repository never includes real employer contact data.",
      }),
    ]),
    grid,
  );
}

export function renderCompaniesActions(container) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openModal({
              title: "Add company",
              body: "Company management is scheduled for Phase 4.",
              confirmLabel: "Got it",
              cancelLabel: "Close",
            }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add company"],
    ),
  );
}
