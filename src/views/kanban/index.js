import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { APPLICATION_STATUSES } from "../../domain/statuses.js";
import { openModal } from "../../components/modal.js";

export function renderKanban(ctx) {
  const { outlet } = ctx;
  clear(outlet);

  const board = el("div", {
    className: "kanban",
    attrs: { role: "list", "aria-label": "Application status board" },
  });

  for (const status of APPLICATION_STATUSES) {
    const column = el("section", {
      className: "kanban__column",
      attrs: { role: "listitem", "aria-label": status.label },
    }, [
      el("div", { className: "kanban__column-header" }, [
        el("h3", { className: "kanban__column-title", text: status.label }),
        el("span", { className: "kanban__count", text: "0" }),
      ]),
      el("div", { className: "kanban__cards" }, [
        el("div", {
          className: "kanban__empty",
          text: "No cards",
        }),
      ]),
    ]);
    board.append(column);
  }

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Seven status columns match the data model. Drag-and-drop and keyboard moves ship with Phase 3.",
      }),
    ]),
    board,
  );
}

export function renderKanbanActions(container) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openModal({
              title: "Kanban moves",
              body: "Status changes via drag-and-drop and accessible move actions will be wired when applications exist.",
              confirmLabel: "Got it",
              cancelLabel: "Close",
            }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add card"],
    ),
  );
}
