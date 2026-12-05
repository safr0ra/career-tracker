import { el, clear } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { emptyState } from "../../components/emptyState.js";
import { showToast } from "../../components/toast.js";
import { openModal, closeModal } from "../../components/modal.js";
import { createEventForm } from "../../components/eventForm.js";
import { createEventsRepo } from "../../data/repositories/eventsRepo.js";
import { createApplicationsRepo } from "../../data/repositories/applicationsRepo.js";
import { createCompaniesRepo } from "../../data/repositories/companiesRepo.js";
import { createContactsRepo } from "../../data/repositories/contactsRepo.js";
import { syncFollowUpEvents } from "../../data/sync/followUpSync.js";
import { StorageError } from "../../data/storage/adapter.js";
import { EVENT_TYPES, eventTypeLabel } from "../../domain/enums.js";
import {
  eventsForDay,
  eventsInRange,
  filterEvents,
  isEventOverdue,
  groupEventsByDateKey,
  compareEvents,
} from "../../domain/eventSelectors.js";
import {
  toDateKey,
  formatMonthYear,
  formatWeekRange,
  formatDisplayDate,
  formatDisplayTime,
  startOfWeek,
  addDays,
  sameDay,
  parseLocalDateTime,
} from "../../lib/dates.js";
import { downloadEventIcs } from "../../lib/ics.js";
import { on } from "../../app/events.js";
import { getPreferences } from "../../app/preferencesStore.js";
import { weekStartNumber } from "../../domain/preferences.js";
import { safeExternalHref } from "../../lib/safeUrl.js";

function weekdayLabels(weekStartsOn) {
  const monFirst = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const sunFirst = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return weekStartsOn === 0 ? sunFirst : monFirst;
}

function handleError(err) {
  if (err instanceof StorageError) {
    showToast(err.message, { type: "error", duration: 6000 });
    return;
  }
  showToast(err.message || "Something went wrong.", { type: "error" });
}

function startOfMonthGrid(year, month, weekStartsOn = 1) {
  const first = new Date(year, month, 1);
  const start = startOfWeek(first, weekStartsOn);
  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    cells.push(addDays(start, i));
  }
  return cells;
}

async function loadRelated(adapter) {
  const [applications, companies, contacts] = await Promise.all([
    createApplicationsRepo(adapter).list(),
    createCompaniesRepo(adapter).list(),
    createContactsRepo(adapter).list(),
  ]);
  return { applications, companies, contacts };
}

export async function openEventEditor({
  adapter,
  event = null,
  defaultDate = null,
  defaults = {},
  onSaved,
}) {
  const repo = createEventsRepo(adapter);
  const related = await loadRelated(adapter);
  const isEdit = Boolean(event?.id);
  const form = createEventForm(
    event ? { ...event, ...defaults } : { ...defaults },
    { ...related, defaultDate },
  );

  openModal({
    title: isEdit ? "Edit event" : "Add event",
    body: form.root,
    size: "lg",
    confirmLabel: isEdit ? "Save changes" : "Create event",
    onConfirm: async () => {
      form.clearErrors();
      try {
        const values = form.getValues();
        const saved = isEdit ? await repo.update(event.id, values) : await repo.create(values);
        showToast(isEdit ? "Event updated." : "Event created.", { type: "success" });
        onSaved?.(saved);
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

function confirmDeleteEvent({ adapter, event, onDeleted }) {
  openModal({
    title: "Delete event",
    body: `Delete “${event.title}”? This cannot be undone.`,
    confirmLabel: "Delete",
    danger: true,
    onConfirm: async () => {
      try {
        await createEventsRepo(adapter).remove(event.id);
        showToast("Event deleted.", { type: "success" });
        onDeleted?.();
        return true;
      } catch (err) {
        handleError(err);
        return false;
      }
    },
  });
}

function openEventDetail({ adapter, event, onChanged }) {
  const overdue = isEventOverdue(event);
  const body = el("div", { className: "event-detail" }, [
    el("div", { className: "event-detail__row" }, [
      el("span", {
        className: `event-chip event-chip--${event.type}`,
        text: eventTypeLabel(event.type),
      }),
      event.completed
        ? el("span", { className: "badge badge--offer", text: "Completed" })
        : overdue
          ? el("span", { className: "badge badge--rejected", text: "Overdue" })
          : null,
    ]),
    el("p", {
      className: "u-text-sm u-text-muted",
      text: [
        formatDisplayDate(event.startsAt),
        event.allDay ? "All day" : formatDisplayTime(event.startsAt),
        event.endsAt && event.endsAt !== event.startsAt
          ? `→ ${formatDisplayDate(event.endsAt)}${event.allDay ? "" : ` ${formatDisplayTime(event.endsAt)}`}`
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
    }),
    event.location
      ? el("p", { className: "u-text-sm" }, [
          safeExternalHref(event.location)
            ? el("a", {
                attrs: {
                  href: safeExternalHref(event.location),
                  target: "_blank",
                  rel: "noopener noreferrer",
                },
                text: event.location,
              })
            : el("span", { text: event.location }),
        ])
      : null,
    event.notes
      ? el("p", { className: "notes-block u-mt-4", text: event.notes })
      : el("p", { className: "u-text-muted u-text-sm", text: "No notes." }),
    el("div", { className: "event-detail__actions u-mt-4" }, [
      el("button", {
        className: "btn btn--secondary btn--sm",
        attrs: { type: "button" },
        events: {
          click: () => {
            try {
              downloadEventIcs(event);
              showToast("Downloaded .ics file for manual calendar import.", { type: "success" });
            } catch (err) {
              handleError(err);
            }
          },
        },
        text: "Export .ics",
      }),
      el("button", {
        className: "btn btn--secondary btn--sm",
        attrs: { type: "button" },
        events: {
          click: async () => {
            try {
              await createEventsRepo(adapter).complete(event.id, !event.completed);
              showToast(event.completed ? "Event reopened." : "Event marked completed.", {
                type: "success",
              });
              closeAndRefresh();
            } catch (err) {
              handleError(err);
            }
          },
        },
        text: event.completed ? "Reopen" : "Complete",
      }),
      el("button", {
        className: "btn btn--primary btn--sm",
        attrs: { type: "button" },
        events: {
          click: () => {
            closeModal();
            openEventEditor({
              adapter,
              event,
              onSaved: () => onChanged?.(),
            });
          },
        },
        text: "Edit",
      }),
      el("button", {
        className: "btn btn--danger btn--sm",
        attrs: { type: "button" },
        events: {
          click: () => {
            closeModal();
            confirmDeleteEvent({
              adapter,
              event,
              onDeleted: () => onChanged?.(),
            });
          },
        },
        text: "Delete",
      }),
    ]),
  ]);

  function closeAndRefresh() {
    closeModal();
    onChanged?.();
  }

  openModal({
    title: event.title,
    body,
    confirmLabel: "Close",
    cancelLabel: "Close",
    onConfirm: () => true,
  });
}

export async function renderCalendar(ctx) {
  const { outlet, adapter, navigate: _navigate } = ctx;
  clear(outlet);

  const repo = createEventsRepo(adapter);
  let events = [];
  try {
    await syncFollowUpEvents(adapter);
    events = await repo.list();
  } catch (err) {
    handleError(err);
    return;
  }

  const prefs = getPreferences();
  const weekStartsOn = weekStartNumber(prefs.firstDayOfWeek);
  let view = ["month", "week", "agenda"].includes(prefs.defaultCalendarView)
    ? prefs.defaultCalendarView
    : "month";
  let cursor = new Date();
  cursor = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  let weekStart = startOfWeek(new Date(), weekStartsOn);
  let selected = new Date();
  let typeFilter = "";

  const periodLabel = el("div", { className: "calendar__month" });
  const viewHost = el("div");
  const sideHost = el("div", { className: "panel__body" });
  const resultCount = el("div", {
    className: "result-count u-text-sm u-text-muted",
    attrs: { "aria-live": "polite" },
  });

  const typeSelect = el(
    "select",
    {
      className: "select",
      attrs: { "aria-label": "Filter by event type", style: "width:auto;min-width:10rem;min-height:2.5rem;" },
    },
    [
      el("option", { text: "All types", attrs: { value: "" } }),
      ...EVENT_TYPES.map((t) => el("option", { text: t.label, attrs: { value: t.id } })),
    ],
  );

  const viewTabs = el("div", { className: "segmented", attrs: { role: "tablist", "aria-label": "Calendar view" } });

  function setView(next) {
    view = next;
    [...viewTabs.children].forEach((btn) => {
      const active = btn.dataset.view === view;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    paint();
  }

  ["month", "week", "agenda"].forEach((id) => {
    const label = id[0].toUpperCase() + id.slice(1);
    viewTabs.append(
      el("button", {
        className: `segmented__btn${id === view ? " is-active" : ""}`,
        dataset: { view: id },
        attrs: { type: "button", role: "tab", "aria-selected": id === view ? "true" : "false" },
        events: { click: () => setView(id) },
        text: label,
      }),
    );
  });

  async function reload() {
    try {
      await syncFollowUpEvents(adapter);
      events = await repo.list();
      paint();
    } catch (err) {
      handleError(err);
    }
  }

  function filtered() {
    return filterEvents(events, { type: typeFilter, includeCompleted: true });
  }

  function renderEventButton(event) {
    const overdue = isEventOverdue(event);
    return el(
      "button",
      {
        className: [
          "event-pill",
          `event-pill--${event.type}`,
          event.completed ? "is-completed" : "",
          overdue ? "is-overdue" : "",
        ]
          .filter(Boolean)
          .join(" "),
        attrs: {
          type: "button",
          title: `${event.title} (${eventTypeLabel(event.type)})`,
        },
        events: {
          click: (e) => {
            e.stopPropagation();
            openEventDetail({ adapter, event, onChanged: reload });
          },
        },
        text: event.title,
      },
    );
  }

  function paintSide() {
    clear(sideHost);
    const dayEvents = eventsForDay(filtered(), selected, { type: typeFilter });
    sideHost.append(
      el("h3", {
        className: "u-font-display",
        text: selected.toLocaleDateString("en-US", {
          weekday: "long",
          month: "short",
          day: "numeric",
        }),
      }),
      dayEvents.length
        ? el(
            "div",
            { className: "u-mt-4" },
            dayEvents.map((event) =>
              el("div", { className: "list-row" }, [
                el("div", { className: "u-min-w-0" }, [
                  el("button", {
                    className: "list-row__title table-link btn-link",
                    attrs: { type: "button" },
                    events: {
                      click: () => openEventDetail({ adapter, event, onChanged: reload }),
                    },
                    text: event.title,
                  }),
                  el("div", {
                    className: "list-row__meta",
                    text: [
                      eventTypeLabel(event.type),
                      event.allDay ? "All day" : formatDisplayTime(event.startsAt),
                      event.completed ? "Completed" : isEventOverdue(event) ? "Overdue" : "",
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  }),
                ]),
              ]),
            ),
          )
        : emptyState({
            icon: "calendar",
            title: "No events this day",
            text: "Add an interview, deadline, or follow-up for this date.",
            actionLabel: "Add event",
            onAction: () =>
              openEventEditor({
                adapter,
                defaultDate: selected,
                onSaved: reload,
              }),
          }),
    );
  }

  function paintMonth() {
    periodLabel.textContent = formatMonthYear(cursor);
    const grid = el("div", {
      className: "calendar__grid",
      attrs: { role: "grid", "aria-label": "Month calendar" },
    });
    weekdayLabels(weekStartsOn).forEach((d) =>
      grid.append(el("div", { className: "calendar__dow", text: d })),
    );
    const cells = startOfMonthGrid(cursor.getFullYear(), cursor.getMonth(), weekStartsOn);
    const today = new Date();
    const byDay = groupEventsByDateKey(filtered());

    cells.forEach((date) => {
      const inMonth = date.getMonth() === cursor.getMonth();
      const key = toDateKey(date);
      const dayEvents = byDay.get(key) || [];
      const btn = el(
        "button",
        {
          className: [
            "calendar__day",
            inMonth ? "" : "is-outside",
            sameDay(date, today) ? "is-today" : "",
            sameDay(date, selected) ? "is-selected" : "",
          ]
            .filter(Boolean)
            .join(" "),
          attrs: {
            type: "button",
            role: "gridcell",
            "aria-label": `${date.toDateString()}, ${dayEvents.length} event${dayEvents.length === 1 ? "" : "s"}`,
            "aria-selected": sameDay(date, selected) ? "true" : "false",
          },
          events: {
            click: () => {
              selected = new Date(date);
              if (date.getMonth() !== cursor.getMonth()) {
                cursor = new Date(date.getFullYear(), date.getMonth(), 1);
              }
              paint();
            },
          },
        },
        [
          el("span", { className: "calendar__day-num", text: String(date.getDate()) }),
          el(
            "div",
            { className: "calendar__day-events" },
            dayEvents.slice(0, 3).map((event) => renderEventButton(event)),
          ),
          dayEvents.length > 3
            ? el("div", {
                className: "calendar__more",
                text: `+${dayEvents.length - 3} more`,
              })
            : null,
        ],
      );
      grid.append(btn);
    });
    clear(viewHost);
    viewHost.append(grid);
    resultCount.textContent = `${filtered().length} event${filtered().length === 1 ? "" : "s"} in view filters`;
  }

  function paintWeek() {
    periodLabel.textContent = formatWeekRange(weekStart);
    const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    const list = eventsInRange(filtered(), weekStart, addDays(weekStart, 6), {
      type: typeFilter,
    });
    const grid = el("div", { className: "week-grid" });
    days.forEach((date) => {
      const dayEvents = eventsForDay(list, date);
      grid.append(
        el("section", {
          className: [
            "week-day",
            sameDay(date, new Date()) ? "is-today" : "",
            sameDay(date, selected) ? "is-selected" : "",
          ]
            .filter(Boolean)
            .join(" "),
        }, [
          el("button", {
            className: "week-day__header",
            attrs: { type: "button" },
            events: {
              click: () => {
                selected = new Date(date);
                paint();
              },
            },
            text: date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
          }),
          el(
            "div",
            { className: "week-day__body" },
            dayEvents.length
              ? dayEvents.map((event) => renderEventButton(event))
              : [el("div", { className: "u-text-xs u-text-muted", text: "—" })],
          ),
        ]),
      );
    });
    clear(viewHost);
    viewHost.append(grid);
    resultCount.textContent = `${list.length} event${list.length === 1 ? "" : "s"} this week`;
  }

  function paintAgenda() {
    periodLabel.textContent = "Agenda";
    // Include overdue history and far-future dates so synced follow-ups always appear.
    const list = [...filtered()].sort(compareEvents);
    clear(viewHost);
    if (!list.length) {
      viewHost.append(
        emptyState({
          icon: "calendar",
          title: "No events in agenda",
          text: "Create events or set follow-up dates on applications and contacts.",
          actionLabel: "Add event",
          onAction: () => openEventEditor({ adapter, defaultDate: selected, onSaved: reload }),
        }),
      );
      resultCount.textContent = "0 events";
      return;
    }
    const grouped = groupEventsByDateKey(list);
    const wrap = el("div", { className: "agenda-list" });
    [...grouped.keys()]
      .sort()
      .forEach((key) => {
        const dayEvents = grouped.get(key);
        wrap.append(
          el("section", { className: "agenda-group" }, [
            el("h3", {
              className: "agenda-group__title",
              text: formatDisplayDate(key),
            }),
            ...dayEvents.map((event) =>
              el("div", { className: "list-row" }, [
                el("div", { className: "u-min-w-0" }, [
                  el("button", {
                    className: "list-row__title table-link btn-link",
                    attrs: { type: "button" },
                    events: {
                      click: () => openEventDetail({ adapter, event, onChanged: reload }),
                    },
                    text: event.title,
                  }),
                  el("div", {
                    className: "list-row__meta",
                    text: [
                      eventTypeLabel(event.type),
                      event.allDay ? "All day" : formatDisplayTime(event.startsAt),
                      event.completed ? "Completed" : isEventOverdue(event) ? "Overdue" : "",
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  }),
                ]),
                el("span", {
                  className: `event-chip event-chip--${event.type}`,
                  text: eventTypeLabel(event.type),
                }),
              ]),
            ),
          ]),
        );
      });
    viewHost.append(wrap);
    resultCount.textContent = `${list.length} event${list.length === 1 ? "" : "s"} in agenda window`;
  }

  function paint() {
    typeFilter = typeSelect.value;
    if (view === "week") paintWeek();
    else if (view === "agenda") paintAgenda();
    else paintMonth();
    paintSide();
  }

  function goToday() {
    const now = new Date();
    selected = now;
    cursor = new Date(now.getFullYear(), now.getMonth(), 1);
    weekStart = startOfWeek(now, weekStartsOn);
    paint();
  }

  function goPrev() {
    if (view === "week") weekStart = addDays(weekStart, -7);
    else if (view === "agenda") selected = addDays(selected, -7);
    else cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
    paint();
  }

  function goNext() {
    if (view === "week") weekStart = addDays(weekStart, 7);
    else if (view === "agenda") selected = addDays(selected, 7);
    else cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    paint();
  }

  typeSelect.addEventListener("change", paint);

  const nav = el("div", { className: "calendar__nav" }, [
    el(
      "button",
      {
        className: "btn btn--icon btn--secondary",
        attrs: { type: "button", "aria-label": "Previous period" },
        events: { click: goPrev },
      },
      [icon("chevron-left")],
    ),
    periodLabel,
    el("div", { className: "u-flex u-gap-2 u-flex-wrap" }, [
      el("button", {
        className: "btn btn--secondary btn--sm",
        attrs: { type: "button" },
        events: { click: goToday },
        text: "Today",
      }),
      el(
        "button",
        {
          className: "btn btn--icon btn--secondary",
          attrs: { type: "button", "aria-label": "Next period" },
          events: { click: goNext },
        },
        [icon("chevron-right")],
      ),
    ]),
  ]);

  outlet.append(
    el("div", { className: "demo-banner" }, [
      icon("info"),
      el("p", {
        text: "Browser reminders only work while Career Tracker is open. Export .ics files to add events manually to Apple Calendar, Google Calendar, or Outlook — there is no automatic sync.",
      }),
    ]),
    el("div", { className: "toolbar toolbar--stack" }, [
      viewTabs,
      el("div", { className: "toolbar__filters" }, [typeSelect]),
    ]),
    resultCount,
    el("div", { className: "calendar u-mt-4" }, [
      el("section", { className: "panel" }, [
        el("div", { className: "panel__body" }, [nav, viewHost]),
      ]),
      el("aside", { className: "panel" }, [
        el("div", { className: "panel__header" }, [
          el("h2", { text: "Day details" }),
          el("button", {
            className: "btn btn--ghost btn--sm",
            attrs: { type: "button" },
            events: {
              click: () =>
                openEventEditor({
                  adapter,
                  defaultDate: selected,
                  onSaved: reload,
                }),
            },
            text: "Add",
          }),
        ]),
        sideHost,
      ]),
    ]),
  );

  paint();

  let reloadQueued = false;
  on("app:data-changed", (detail) => {
    if (!outlet.isConnected) return;
    if (
      detail?.entity === "events" ||
      detail?.entity === "applications" ||
      detail?.entity === "contacts"
    ) {
      if (reloadQueued) return;
      reloadQueued = true;
      queueMicrotask(async () => {
        reloadQueued = false;
        if (outlet.isConnected) await reload();
      });
    }
  });
}

export function renderCalendarActions(container, { adapter }) {
  container.append(
    el(
      "button",
      {
        className: "btn btn--primary",
        attrs: { type: "button" },
        events: {
          click: () =>
            openEventEditor({
              adapter,
              defaultDate: new Date(),
              onSaved: () => {
                /* calendar view reloads via app:data-changed */
              },
            }),
        },
      },
      [icon("plus", { className: "icon icon--sm" }), "Add event"],
    ),
  );
}

/** Quick follow-up helper for application/contact detail views. */
export async function openQuickFollowUp({
  adapter,
  title,
  date,
  applicationId = null,
  companyId = null,
  contactId = null,
  onSaved,
}) {
  await openEventEditor({
    adapter,
    defaults: {
      title,
      type: "follow_up",
      startsAt: date || toDateKey(new Date()),
      endsAt: date || toDateKey(new Date()),
      allDay: true,
      applicationId,
      companyId,
      contactId,
    },
    defaultDate: date ? parseLocalDateTime(date) : new Date(),
    onSaved: async (saved) => {
      await syncFollowUpEvents(adapter);
      onSaved?.(saved);
    },
  });
}
