import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { showToast } from "../../components/toast.js";
import { openModal } from "../../components/modal.js";
import { createApplicationsRepo } from "../../data/repositories/applicationsRepo.js";
import { StorageError } from "../../data/storage/adapter.js";
import {
  APPLICATION_STATUSES,
  PRIORITIES,
  WORK_MODES,
  statusLabel,
  priorityLabel,
  workModeLabel,
} from "../../domain/statuses.js";
import { companyDisplayName } from "../../domain/entities.js";
import {
  filterAndSortApplications,
  formatDisplayDate,
  isFollowUpOverdue,
  groupApplicationsByStatus,
} from "../../domain/selectors.js";
import {
  openApplicationEditor,
  confirmDelete,
} from "../applications/index.js";
import { enablePointerDrag, elementFromPointMatching } from "../../lib/pointerDrag.js";
import { on } from "../../app/events.js";

function handleStorageError(err) {
  if (err instanceof StorageError) {
    showToast(err.message, { type: "error", duration: 6000 });
    return;
  }
  showToast(err.message || "Something went wrong.", { type: "error" });
}

function announce(liveRegion, message) {
  if (!liveRegion) return;
  liveRegion.textContent = "";
  requestAnimationFrame(() => {
    liveRegion.textContent = message;
  });
}

function openMoveToStatus({ application, adapter, onMoved }) {
  const select = el(
    "select",
    {
      className: "select",
      attrs: { "aria-label": "New status", id: "kanban-move-status" },
    },
    APPLICATION_STATUSES.map((status) =>
      el("option", {
        text: status.label,
        attrs: {
          value: status.id,
          selected: status.id === application.status ? "true" : undefined,
        },
      }),
    ),
  );

  const body = el("div", { className: "u-flex-col u-gap-3" }, [
    el("p", {
      text: `Move “${application.title}” (${companyDisplayName(application)}) to another status.`,
    }),
    el("div", { className: "field" }, [
      el("label", {
        className: "field__label",
        attrs: { for: "kanban-move-status" },
        text: "Status",
      }),
      select,
    ]),
  ]);

  openModal({
    title: "Move to status",
    body,
    confirmLabel: "Move",
    cancelLabel: "Cancel",
    onConfirm: async () => {
      const next = select.value;
      if (next === application.status) {
        showToast("Status unchanged.", { type: "info" });
        return true;
      }
      try {
        const repo = createApplicationsRepo(adapter);
        const updated = await repo.update(application.id, { ...application, status: next });
        showToast(`Moved to ${statusLabel(next)}.`, { type: "success" });
        onMoved?.(updated);
        return true;
      } catch (err) {
        handleStorageError(err);
        return false;
      }
    },
  });
}

function createCard(app, ctx) {
  const { adapter, navigate, reload, liveRegion } = ctx;
  const overdue = isFollowUpOverdue(app.followUpAt);

  const card = el("article", {
    className: `kanban-card${overdue ? " kanban-card--overdue" : ""}`,
    attrs: {
      tabindex: "0",
      "data-app-id": app.id,
      "data-status": app.status,
      "aria-grabbed": "false",
      "aria-label": `${app.title} at ${companyDisplayName(app)}, ${statusLabel(app.status)}`,
    },
  });

  const actions = el("div", { className: "kanban-card__actions" }, [
    el(
      "button",
      {
        className: "btn btn--icon btn--ghost btn--sm",
        attrs: { type: "button", "aria-label": `View ${app.title}` },
        events: { click: () => navigate(`/applications/${app.id}`) },
      },
      [icon("eye", { className: "icon icon--sm" })],
    ),
    el(
      "button",
      {
        className: "btn btn--icon btn--ghost btn--sm",
        attrs: { type: "button", "aria-label": `Edit ${app.title}` },
        events: {
          click: () =>
            openApplicationEditor({
              adapter,
              navigate,
              application: app,
              navigateOnCreate: false,
              onSaved: () => reload(),
            }),
        },
      },
      [icon("pencil", { className: "icon icon--sm" })],
    ),
    el(
      "button",
      {
        className: "btn btn--icon btn--ghost btn--sm",
        attrs: { type: "button", "aria-label": `Move ${app.title} to another status` },
        events: {
          click: () =>
            openMoveToStatus({
              application: app,
              adapter,
              onMoved: () => reload(),
            }),
        },
      },
      [icon("arrow-right-left", { className: "icon icon--sm" })],
    ),
    el(
      "button",
      {
        className: "btn btn--icon btn--ghost btn--sm",
        attrs: { type: "button", "aria-label": `Delete ${app.title}` },
        events: {
          click: () =>
            confirmDelete({
              application: app,
              adapter,
              onDeleted: () => reload(),
            }),
        },
      },
      [icon("trash-2", { className: "icon icon--sm" })],
    ),
  ]);

  card.append(
    el("div", { className: "kanban-card__top" }, [
      el("div", { className: "kanban-card__grip", attrs: { "aria-hidden": "true" } }, [
        icon("grip-vertical", { className: "icon icon--sm" }),
      ]),
      el("div", { className: "kanban-card__heading u-min-w-0" }, [
        el("div", { className: "kanban-card__company u-truncate", text: companyDisplayName(app) }),
        el("div", { className: "kanban-card__title u-truncate", text: app.title }),
      ]),
      actions,
    ]),
    el("div", { className: "kanban-card__meta" }, [
      el("div", { text: `Applied: ${formatDisplayDate(app.appliedAt)}` }),
      el("div", {
        className: "kanban-card__chips",
      }, [
        el("span", { className: `badge badge--${app.status}`, text: statusLabel(app.status) }),
        el("span", { className: "badge badge--neutral", text: priorityLabel(app.priority) }),
        el("span", { className: "badge badge--neutral", text: workModeLabel(app.workMode) }),
      ]),
      app.followUpAt
        ? el("div", {
            className: overdue ? "kanban-card__followup is-overdue" : "kanban-card__followup",
            text: overdue
              ? `Overdue follow-up: ${formatDisplayDate(app.followUpAt)}`
              : `Follow-up: ${formatDisplayDate(app.followUpAt)}`,
          })
        : null,
    ]),
  );

  // Keyboard: Enter opens detail; M opens move dialog
  card.addEventListener("keydown", (event) => {
    if (event.target !== card) return;
    if (event.key === "Enter") {
      event.preventDefault();
      navigate(`/applications/${app.id}`);
    }
    if (event.key.toLowerCase() === "m") {
      event.preventDefault();
      openMoveToStatus({ application: app, adapter, onMoved: () => reload() });
    }
  });

  let ghost = null;
  enablePointerDrag(card, {
    onStart: (event) => {
      if (event.target.closest("button, a, select, input, textarea, label")) return false;
      return true;
    },
    onMove: (event, _dx, _dy) => {
      if (!ghost) {
        card.classList.add("is-dragging");
        card.setAttribute("aria-grabbed", "true");
        ghost = card.cloneNode(true);
        ghost.classList.add("kanban-card--ghost");
        ghost.setAttribute("aria-hidden", "true");
        document.body.append(ghost);
        document.body.classList.add("is-kanban-dragging");
      }
      const rect = card.getBoundingClientRect();
      ghost.style.width = `${rect.width}px`;
      ghost.style.transform = `translate(${event.clientX - rect.width / 2}px, ${event.clientY - 24}px)`;

      document.querySelectorAll(".kanban__column.is-drop-target").forEach((col) => {
        col.classList.remove("is-drop-target");
      });
      const column = elementFromPointMatching(
        event.clientX,
        event.clientY,
        "[data-kanban-status]",
        ghost,
      );
      column?.classList.add("is-drop-target");
    },
    onEnd: async (event, meta) => {
      document.querySelectorAll(".kanban__column.is-drop-target").forEach((col) => {
        col.classList.remove("is-drop-target");
      });
      card.classList.remove("is-dragging");
      card.setAttribute("aria-grabbed", "false");
      document.body.classList.remove("is-kanban-dragging");
      ghost?.remove();
      ghost = null;

      if (!meta.moved) return;

      const column = elementFromPointMatching(
        meta.clientX,
        meta.clientY,
        "[data-kanban-status]",
        null,
      );
      if (!column) {
        showToast("Drop cancelled — return cards to a status column.", { type: "info" });
        return;
      }
      const nextStatus = column.getAttribute("data-kanban-status");
      if (!nextStatus || nextStatus === app.status) {
        if (nextStatus === app.status) {
          showToast("Already in this column.", { type: "info" });
        }
        return;
      }

      try {
        const repo = createApplicationsRepo(adapter);
        await repo.update(app.id, { ...app, status: nextStatus });
        announce(
          liveRegion,
          `${app.title} moved to ${statusLabel(nextStatus)}.`,
        );
        showToast(`Moved to ${statusLabel(nextStatus)}.`, { type: "success" });
        await reload();
      } catch (err) {
        handleStorageError(err);
      }
    },
  });

  return card;
}

export async function renderKanban(ctx) {
  const { outlet, adapter, navigate } = ctx;
  clear(outlet);

  const repo = createApplicationsRepo(adapter);
  let applications = [];
  try {
    applications = await repo.list();
  } catch (err) {
    handleStorageError(err);
    outlet.append(
      el("div", { className: "panel" }, [
        el("div", { className: "panel__body" }, [
          emptyState({
            icon: "circle-alert",
            title: "Could not load board",
            text: err.message || "Storage error",
          }),
        ]),
      ]),
    );
    return;
  }

  const query = {
    search: "",
    priority: "",
    company: "",
    workMode: "",
  };

  const liveRegion = el("div", {
    className: "sr-only",
    attrs: { "aria-live": "polite", "aria-atomic": "true" },
  });
  const resultCount = el("div", {
    className: "result-count u-text-sm u-text-muted",
    attrs: { "aria-live": "polite" },
  });
  const board = el("div", {
    className: "kanban",
    attrs: { role: "region", "aria-label": "Application status board" },
  });

  const searchInput = el("input", {
    className: "search-field__input",
    attrs: {
      type: "search",
      placeholder: "Search board by company or position…",
      "aria-label": "Search Kanban board",
    },
  });
  const priorityFilter = el(
    "select",
    {
      className: "select",
      attrs: { "aria-label": "Filter by priority", style: "width:auto;min-width:9rem;min-height:2.5rem;" },
    },
    [
      el("option", { text: "All priorities", attrs: { value: "" } }),
      ...PRIORITIES.map((p) => el("option", { text: p.label, attrs: { value: p.id } })),
    ],
  );
  const workModeFilter = el(
    "select",
    {
      className: "select",
      attrs: { "aria-label": "Filter by work mode", style: "width:auto;min-width:9rem;min-height:2.5rem;" },
    },
    [
      el("option", { text: "All work modes", attrs: { value: "" } }),
      ...WORK_MODES.map((m) => el("option", { text: m.label, attrs: { value: m.id } })),
    ],
  );
  const companyFilter = el("input", {
    className: "input",
    attrs: {
      type: "text",
      placeholder: "Company",
      "aria-label": "Filter by company",
      style: "width:auto;min-width:8rem;min-height:2.5rem;",
    },
  });

  const emptyHost = el("div", { className: "kanban-empty-host" });

  async function reload() {
    try {
      applications = await repo.list();
      paint();
    } catch (err) {
      handleStorageError(err);
    }
  }

  function paint() {
    query.search = searchInput.value;
    query.priority = priorityFilter.value;
    query.workMode = workModeFilter.value;
    query.company = companyFilter.value;

    const filtered = filterAndSortApplications(applications, {
      ...query,
      sort: "updatedAt",
      direction: "desc",
    });
    const grouped = groupApplicationsByStatus(filtered);
    resultCount.textContent = `${filtered.length} of ${applications.length} application${applications.length === 1 ? "" : "s"} on board`;

    clear(emptyHost);
    if (!applications.length) {
      emptyHost.append(
        el("div", { className: "panel u-mb-4" }, [
          el("div", { className: "panel__body" }, [
            emptyState({
              icon: "columns3",
              title: "Your board is empty",
              text: "Add an application to any column. Status changes here update the same LocalStorage records used by Applications and Dashboard.",
              actionLabel: "Add application",
              onAction: () =>
                openApplicationEditor({
                  adapter,
                  navigate,
                  navigateOnCreate: false,
                  onSaved: () => reload(),
                }),
            }),
          ]),
        ]),
      );
    }

    clear(board);

    for (const status of APPLICATION_STATUSES) {
      const cards = grouped[status.id] || [];
      const cardsHost = el("div", {
        className: "kanban__cards",
        attrs: { role: "list", "aria-label": `${status.label} applications` },
      });

      if (!cards.length) {
        cardsHost.append(
          el("div", {
            className: "kanban__empty",
            text: applications.length
              ? "No matching cards"
              : "No applications yet",
          }),
        );
      } else {
        cards.forEach((app) => {
          const card = createCard(app, {
            adapter,
            navigate,
            reload,
            liveRegion,
          });
          card.setAttribute("role", "listitem");
          cardsHost.append(card);
        });
      }

      const column = el(
        "section",
        {
          className: "kanban__column",
          attrs: {
            "data-kanban-status": status.id,
            "aria-label": `${status.label} column`,
          },
        },
        [
          el("div", { className: "kanban__column-header" }, [
            el("div", { className: "kanban__column-heading" }, [
              el("h3", { className: "kanban__column-title", text: status.label }),
              el("span", { className: "kanban__count", text: String(cards.length) }),
            ]),
            el(
              "button",
              {
                className: "btn btn--icon btn--ghost btn--sm",
                attrs: {
                  type: "button",
                  "aria-label": `Add application to ${status.label}`,
                  title: `Add to ${status.label}`,
                },
                events: {
                  click: () =>
                    openApplicationEditor({
                      adapter,
                      navigate,
                      application: { status: status.id },
                      navigateOnCreate: false,
                      onSaved: () => reload(),
                    }),
                },
              },
              [icon("plus", { className: "icon icon--sm" })],
            ),
          ]),
          cardsHost,
        ],
      );
      board.append(column);
    }
  }

  function resetFilters() {
    searchInput.value = "";
    priorityFilter.value = "";
    workModeFilter.value = "";
    companyFilter.value = "";
    paint();
  }

  searchInput.addEventListener("input", paint);
  priorityFilter.addEventListener("change", paint);
  workModeFilter.addEventListener("change", paint);
  companyFilter.addEventListener("input", paint);

  const unsub = on("app:data-changed", (detail) => {
    if (detail?.entity === "applications") reload();
  });

  const toolbar = el("div", { className: "toolbar toolbar--stack" }, [
    el("div", { className: "search-field toolbar__search" }, [icon("search"), searchInput]),
    el("div", { className: "toolbar__filters" }, [
      priorityFilter,
      workModeFilter,
      companyFilter,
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

  const hint = el("p", {
    className: "u-text-xs u-text-muted u-mt-4",
    text: "Drag cards between columns (mouse or touch), or use Move / press M on a focused card for an accessible status change.",
  });

  outlet.append(
    emptyHost,
    toolbar,
    resultCount,
    el("div", { className: "u-mt-4 kanban-board-wrap" }, [board]),
    hint,
    liveRegion,
  );

  paint();

  // Cleanup subscription when navigating away: MutationObserver on outlet detachment
  const observer = new MutationObserver(() => {
    if (!document.body.contains(outlet) || !outlet.contains(board)) {
      unsub();
      observer.disconnect();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

export function renderKanbanActions(container, { adapter, navigate }) {
  container.append(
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
              navigateOnCreate: false,
              // Board listens to app:data-changed from the repository.
            }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add application"],
    ),
  );
}
